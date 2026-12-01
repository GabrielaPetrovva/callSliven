// Помощни функции за e2e теста: локалният Supabase, пощата с кодовете, TOTP, базата и фалшивият Resend.
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { resolve } from 'node:path';
import type { BrowserContext } from '@playwright/test';
import pg from 'pg';

export const E2E_DIR = __dirname;
export const REPO_DIR = resolve(E2E_DIR, '..');
export const MOCK_RESEND_PORT = 54399;
export const DEMO_EMAIL = 'demo@callsliven.test';
// Публичният тестов ключ на Cloudflare Turnstile: проверката винаги минава (тайният е в config.toml и functions.env)
export const TURNSTILE_TEST_SITE_KEY = '1x00000000000000000000AA';

/* ───── Настройки ───── */

// Ред от вида KEY=value или KEY="value" (supabase status -o env, functions.env)
export function parseEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line);
    if (!m) continue;
    out[m[1]] = m[2].replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
  }
  return out;
}

export const functionsEnv = () => parseEnv(readFileSync(resolve(E2E_DIR, 'functions.env'), 'utf8'));

// Попълва се от global-setup.ts (от `npx supabase status -o env`)
export function local() {
  const need = (k: string) => {
    const v = process.env[k];
    if (!v) throw new Error(`Липсва ${k}: global-setup.ts не е минал.`);
    return v;
  };
  return {
    api: need('E2E_API_URL'),
    anonKey: need('E2E_ANON_KEY'),
    serviceKey: need('E2E_SERVICE_KEY'),
    dbUrl: need('E2E_DB_URL'),
    mailUrl: need('E2E_MAIL_URL')
  };
}

// Версията на политиката е тази от сайта, за да няма прозорец за ново съгласие
export function policyVersion(): string {
  const src = readFileSync(resolve(REPO_DIR, 'web', 'js', 'config.js'), 'utf8');
  const m = /POLICY_VERSION\s*:\s*['"]([^'"]+)['"]/.exec(src);
  return m ? m[1] : 'v3';
}

/* ───── Сайтът говори с локалния Supabase ─────
   web/js/config.js не се пипа: в теста браузърът получава същия файл, но с локалния адрес и ключ
   и с тестовия ключ на Turnstile. */
export async function useLocalSupabase(context: BrowserContext) {
  const { api, anonKey } = local();
  const original = readFileSync(resolve(REPO_DIR, 'web', 'js', 'config.js'), 'utf8');
  const body = original + `\n;Object.assign(window.CS_CONFIG, ${JSON.stringify({
    SUPABASE_URL: api, SUPABASE_ANON_KEY: anonKey, TURNSTILE_SITE_KEY: TURNSTILE_TEST_SITE_KEY
  })});\n`;
  await context.route('**/js/config.js', route => route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body }));
  // езикът на публичните страници: български
  await context.addInitScript(() => { try { localStorage.setItem('language', 'bg'); } catch (e) { /* */ } });
}

/* ───── База ───── */

export async function sql<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  const client = new pg.Client({ connectionString: local().dbUrl });
  await client.connect();
  try {
    return (await client.query(text, params)).rows as T[];
  } finally {
    await client.end();
  }
}

/* ───── Акаунт на администратор ─────
   Както в README: акаунтът се създава ръчно (тук с Admin API на локалния Supabase), после ролята се сменя в базата.
   Вторият фактор тестът настройва през сайта (mfa-setup.html). */
export async function createAdmin(email: string, password: string) {
  const { api, serviceKey } = local();
  const res = await fetch(`${api}/auth/v1/admin/users`, {
    method: 'POST',
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email, password, email_confirm: true,
      user_metadata: { first_name: 'Мария', last_name: 'Администраторова', consent_version: policyVersion() }
    })
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.id) throw new Error(`Администраторът не беше създаден: ${res.status} ${JSON.stringify(body)}`);
  await sql(`update public.profiles set role = 'admin' where id = $1`, [body.id]);
  return body.id as string;
}

/* ───── Пощата на локалния Supabase (Mailpit; по-старите версии на CLI имат Inbucket) ───── */

async function getJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) return { status: res.status, data: null };
  return { status: res.status, data: await res.json() };
}

async function latestMailText(email: string): Promise<string | null> {
  const { mailUrl } = local();
  // Mailpit
  const s = await getJson(`${mailUrl}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}&limit=1`);
  if (s.status !== 404) {
    const id = s.data?.messages?.[0]?.ID;
    if (!id) return null;
    const m = await getJson(`${mailUrl}/api/v1/message/${id}`);
    return m.data ? `${m.data.Text ?? ''}\n${m.data.HTML ?? ''}` : null;
  }
  // Inbucket
  const box = email.split('@')[0];
  const list = await getJson(`${mailUrl}/api/v1/mailbox/${encodeURIComponent(box)}`);
  const last = Array.isArray(list.data) ? list.data[list.data.length - 1] : null;
  if (!last) return null;
  const m = await getJson(`${mailUrl}/api/v1/mailbox/${encodeURIComponent(box)}/${last.id}`);
  return m.data ? `${m.data.body?.text ?? ''}\n${m.data.body?.html ?? ''}` : null;
}

// 6-цифреният код от последното писмо до адреса (чака до 30 секунди)
export async function emailCode(email: string): Promise<string> {
  for (let i = 0; i < 60; i++) {
    const text = await latestMailText(email);
    const m = text && /\b(\d{6})\b/.exec(text);
    if (m) return m[1];
    await new Promise(r => setTimeout(r, 500));
  }
  throw new Error(`Няма писмо с код до ${email} в пощата на локалния Supabase (${local().mailUrl}).`);
}

/* ───── TOTP (RFC 6238), както го смята приложението на телефона ───── */

function base32(secret: string): Buffer {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const ch of secret.replace(/[\s=]/g, '').toUpperCase()) {
    const v = abc.indexOf(ch);
    if (v < 0) throw new Error('Ключът за TOTP не е base32');
    bits += v.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) bytes.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(bytes);
}

export function totp(secret: string, at = Date.now()): string {
  const counter = Math.floor(at / 1000 / 30);
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', base32(secret)).update(msg).digest();
  const o = h[h.length - 1] & 0x0f;
  const n = (h.readUInt32BE(o) & 0x7fffffff) % 1_000_000;
  return String(n).padStart(6, '0');
}

// Ако до смяната на кода остават секунди, изчаква следващия (иначе кодът изтича по пътя)
export async function freshTotp(secret: string): Promise<string> {
  const left = 30 - (Math.floor(Date.now() / 1000) % 30);
  if (left < 4) await new Promise(r => setTimeout(r, (left + 1) * 1000));
  return totp(secret);
}

/* ───── Фалшивият Resend (пуска го global-setup.ts) ───── */

export interface SentMail { to: string[]; from: string; subject: string; text: string; html: string }

export async function sentMails(): Promise<SentMail[]> {
  const res = await fetch(`http://127.0.0.1:${MOCK_RESEND_PORT}/_sent`);
  return res.json();
}

// Пуска send-emails така, както го прави pg_cron всяка минута
export async function runSendEmails() {
  const { api } = local();
  const res = await fetch(`${api}/functions/v1/send-emails`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-cron-secret': functionsEnv().CRON_SECRET },
    body: '{}'
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}
