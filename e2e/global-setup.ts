// Преди теста: намира локалния Supabase, проверява, че всичко е пуснато, подготвя базата и пуска фалшивия Resend.
import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { DEMO_EMAIL, MOCK_RESEND_PORT, REPO_DIR, parseEnv, runSendEmails, sql, type SentMail } from './helpers';

function fail(msg: string): never {
  throw new Error(`\n\n✖ ${msg}\n  Виж e2e/README.md → „Пускане“.\n`);
}

export default async function globalSetup() {
  // 1) Адресите и ключовете на локалния Supabase
  let status = '';
  try {
    status = execSync('npx supabase status -o env', { cwd: REPO_DIR, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    fail('Локалният Supabase не е пуснат. Пусни Docker Desktop и после `npx supabase start` от корена на проекта.');
  }
  const s = parseEnv(status);
  if (!s.API_URL || !s.ANON_KEY || !s.SERVICE_ROLE_KEY || !s.DB_URL) fail('`npx supabase status -o env` не върна API_URL, ANON_KEY, SERVICE_ROLE_KEY и DB_URL.');
  process.env.E2E_API_URL = s.API_URL;
  process.env.E2E_ANON_KEY = s.ANON_KEY;
  process.env.E2E_SERVICE_KEY = s.SERVICE_ROLE_KEY;
  process.env.E2E_DB_URL = s.DB_URL;
  process.env.E2E_MAIL_URL = s.MAILPIT_URL || s.INBUCKET_URL || 'http://127.0.0.1:54324';

  // 2) Миграциите са в базата
  try {
    const [row] = await sql<{ n: string }>('select count(*)::text as n from public.subcategories');
    if (Number(row.n) < 30) fail(`В базата има ${row.n} подкатегории вместо 32. Пусни \`npx supabase db reset\`.`);
  } catch (e) {
    if (e instanceof Error && e.message.includes('✖')) throw e;
    fail(`Базата не отговаря или миграциите не са минали: ${e instanceof Error ? e.message : e}`);
  }

  // 3) Писмата към институциите отиват на демо имейла (real_send е изключен за всички), изпращането е пуснато
  await sql(`update public.app_settings set demo_email = $1, sending_enabled = true, updated_at = now()`, [DEMO_EMAIL]);
  await sql(`update public.institutions set real_send = false where real_send`);

  // 4) Фалшив Resend: приема писмата от send-emails и ги пази, за да ги провери тестът
  const sent: SentMail[] = [];
  const server = createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/_sent') {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(sent));
      return;
    }
    if (req.method === 'POST' && req.url === '/emails') {
      let raw = '';
      req.on('data', c => { raw += c; });
      req.on('end', () => {
        try {
          const b = JSON.parse(raw);
          sent.push({ to: b.to, from: b.from, subject: b.subject, text: b.text, html: b.html });
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ id: `mock_${Date.now()}_${sent.length}` }));
        } catch {
          res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ name: 'validation_error', message: 'bad json' }));
        }
      });
      return;
    }
    res.writeHead(404).end();
  });
  // 0.0.0.0: функциите вървят в Docker и идват през host.docker.internal
  await new Promise<void>((ok, bad) => { server.once('error', bad); server.listen(MOCK_RESEND_PORT, '0.0.0.0', () => ok()); })
    .catch(e => fail(`Портът ${MOCK_RESEND_PORT} за фалшивия Resend е зает (${e.message}).`));

  // 5) Edge Functions са пуснати с тайните от e2e/functions.env
  const r = await runSendEmails().catch(() => null);
  if (!r || r.status === 404 || r.status === 503 || r.status === 502) {
    server.close();
    fail('Edge Functions не отговарят. В отделен терминал: `npx supabase functions serve --env-file e2e/functions.env`.');
  }
  if (r.status === 401 || r.status === 500) {
    server.close();
    fail(`send-emails върна ${r.status} (${JSON.stringify(r.body)}). Функциите са пуснати без e2e/functions.env: спри ги и ги пусни с \`--env-file e2e/functions.env\`.`);
  }

  return async () => { server.close(); };
}
