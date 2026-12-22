// Обновява списъка с домейни за временна поща, който ползва Edge Function check-signup-email.
// Пуска се от главната папка на проекта, когато решиш (напр. веднъж на месец):
//   node tools/update-disposable.mjs
//   npx supabase functions deploy check-signup-email --no-verify-jwt
// Източник: github.com/disposable-email-domains/disposable-email-domains (CC0, свободно ползване).
// Собствени домейни се добавят в EXTRA в handler.ts, защото този файл се презаписва.
import { writeFileSync } from 'node:fs';

const SRC = 'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf';
const OUT = 'supabase/functions/check-signup-email/disposable.ts';
// ако истински доставчик попадне в списъка, спираме: иначе хората с тази поща няма да могат да се регистрират
const REAL = ['abv.bg', 'mail.bg', 'dir.bg', 'gmail.com', 'outlook.com', 'hotmail.com', 'live.com', 'yahoo.com', 'icloud.com', 'proton.me', 'protonmail.com', 'gmx.de', 'gmx.com', 'web.de', 'mail.ru', 'yandex.ru', 'zoho.com', 'aol.com', 'sliven.bg', 'google.com', 'registrar-servers.com', 'cloudflare.net', 'zoho.eu', 'privateemail.com'];

const res = await fetch(SRC);
if (!res.ok) throw new Error(`Списъкът не се изтегли: HTTP ${res.status}`);
const list = [...new Set((await res.text()).split(/\r?\n/).map(x => x.trim().toLowerCase()))].filter(x => /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(x)).sort();
if (list.length < 5000) throw new Error(`Само ${list.length} домейна: изглежда непълен, нищо не е променено.`);
const wrong = REAL.filter(x => list.includes(x));
if (wrong.length) throw new Error(`В списъка има истински пощи (${wrong.join(', ')}), нищо не е променено.`);

writeFileSync(OUT, `// disposable.ts — домейни за временна поща (10minutemail и подобни). Не се редактира на ръка: node tools/update-disposable.mjs
// Източник: github.com/disposable-email-domains/disposable-email-domains (CC0). Обновен на ${new Date().toISOString().slice(0, 10)}, ${list.length} домейна.
export const DISPOSABLE: ReadonlySet<string> = new Set(\`
${list.join('\n')}
\`.trim().split("\\n"));
`);
console.log(`Готово: ${list.length} домейна. Сега качи функцията: npx supabase functions deploy check-signup-email --no-verify-jwt`);
