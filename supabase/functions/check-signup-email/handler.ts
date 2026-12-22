// handler.ts — проверка на имейла (AUTH-5), преди Supabase Auth да създаде профил: приема ли домейнът поща и не е ли
// временна поща (10minutemail и подобни).
//
// Приема ли поща (RFC 5321 и RFC 7505):
//   има MX запис                         → приема поща
//   MX е само „.“ (null MX)              → домейнът изрично не приема поща → отказ
//   домейнът не съществува (NXDOMAIN)    → отказ
//   няма MX, но има A или AAAA           → по стандарта пощата отива на този адрес → приема се
//   няма нито едно от трите              → отказ
//
// Временна поща → отказ:
//   домейнът (или по-горният му) е в списъка disposable.ts или в EXTRA
//   пощенският му сървър (MX) е на домейн от списъка: така се хващат и новите домейни на същите услуги
// Услуга с чисто нов домейн и собствен сървър може да мине, затова остават и лимитите за нов акаунт (SUB-15).
//
// Проверката помага при сгрешен адрес, не е ключалка: имейлът така или иначе се потвърждава с код (AUTH-3).
// Затова при всяко съмнение (DNS не отговаря, няма тайна, грешен подпис) регистрацията продължава.
//
// DNS се пита през HTTPS (Cloudflare 1.1.1.1, на два адреса). Навън отива само домейнът след @, не целият имейл.
//
// Отказът е отговор 200 с { error: { http_code, message } }. При HTTP 400 Supabase Auth не чете съобщението
// и връща на човека обща грешка 500 (supabase/auth, internal/hooks/hookshttp).

import { DISPOSABLE } from "./disposable.ts";

export interface Deps {
  env: (k: string) => string | undefined;
  fetch: typeof fetch;
  now: () => number;                    // милисекунди
  warn: (message: string) => void;      // без имейл и домейн в текста
}

// по тези кодове auth.js показва съобщението на български и английски
export const NO_MAIL = "email_domain_no_mail";
export const TEMP_MAIL = "email_disposable";
// домейни за временна поща, които ги няма в disposable.ts (той се презаписва при обновяване)
const EXTRA: ReadonlySet<string> = new Set(["tempmail.com"]);
const TOLERANCE_SECONDS = 5 * 60;
const TOTAL_MS = 3000;                  // Supabase Auth чака най-много 5 секунди заедно с пускането на функцията
const ONE_MS = 1200;                    // за един въпрос към един DNS сървър
const BODY_MAX = 30_000;                // Auth праща до 20 KB

/* ───── Подпис (Standard Webhooks: webhook-id, webhook-timestamp, webhook-signature) ───── */

function safeEqual(a: string, b: string): boolean {
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// secret е във вида, в който го дава Dashboard: "v1,whsec_<base64>"
export async function verifySignature(secret: string, headers: Headers, body: string, nowMs: number): Promise<boolean> {
  const id = headers.get("webhook-id") ?? "";
  const timestamp = headers.get("webhook-timestamp") ?? "";
  const ts = Number(timestamp);
  if (!id || !timestamp || !Number.isFinite(ts) || Math.abs(nowMs / 1000 - ts) > TOLERANCE_SECONDS) return false;
  let raw: string;
  try { raw = atob(secret.trim().replace(/^v1,/, "").replace(/^whsec_/, "")); } catch { return false; }
  if (!raw) return false;
  const key = await crypto.subtle.importKey("raw", Uint8Array.from(raw, (c) => c.charCodeAt(0)), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${id}.${timestamp}.${body}`)));
  const expected = btoa(String.fromCharCode(...sig));
  // при смяна на тайната подписите са няколко: "v1,<sig>, v1,<sig>"
  return (headers.get("webhook-signature") ?? "").split(/\s+/).some((part) => {
    const [ver, value] = part.split(",");
    return ver === "v1" && !!value && safeEqual(value, expected);
  });
}

/* ───── DNS ───── */

// "Ivan@Mail.BG" → "mail.bg"; кирилски домейн → "xn--…"; null, ако не може да е домейн за поща
export function mailDomain(email: string): string | null {
  const at = email.lastIndexOf("@");
  if (at < 1) return null;
  let host: string;
  try { host = new URL(`http://${email.slice(at + 1).trim()}`).hostname.toLowerCase().replace(/\.$/, ""); } catch { return null; }
  const label = "[a-z0-9_](?:[a-z0-9_-]{0,61}[a-z0-9])?";
  return host.length <= 253 && new RegExp(`^(?:${label}\\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$`).test(host) ? host : null;
}

type Answer = { nx: boolean; data: string[] };
const TYPE = { A: 1, MX: 15, AAAA: 28 } as const;
const RESOLVERS = ["https://cloudflare-dns.com/dns-query", "https://1.1.1.1/dns-query"];

// null = няма сигурен отговор от нито един от двата адреса
async function ask(deps: Deps, domain: string, type: keyof typeof TYPE, stop: AbortSignal): Promise<Answer | null> {
  for (const base of RESOLVERS) {
    if (stop.aborted) return null;
    try {
      const res = await deps.fetch(`${base}?name=${encodeURIComponent(domain)}&type=${type}`, {
        headers: { accept: "application/dns-json" },
        signal: AbortSignal.any([stop, AbortSignal.timeout(ONE_MS)]),
      });
      if (!res.ok) { await res.body?.cancel(); continue; }
      const d = await res.json();
      if (d?.Status === 3) return { nx: true, data: [] };
      if (d?.Status !== 0) continue;                       // напр. 2 = SERVFAIL: питаме другия адрес
      const list = Array.isArray(d.Answer) ? d.Answer : [];
      return { nx: false, data: list.filter((a: { type?: unknown }) => a?.type === TYPE[type]).map((a: { data?: unknown }) => String(a.data ?? "").trim()) };
    } catch { /* следващият адрес */ }
  }
  return null;
}

// домейнът или някой от по-горните му: "mx1.mail.10minutemail.com" → 10minutemail.com
export function isDisposable(host: string): boolean {
  const parts = host.toLowerCase().replace(/\.$/, "").split(".");
  for (let i = 0; i < parts.length - 1; i++) {
    const d = parts.slice(i).join(".");
    if (DISPOSABLE.has(d) || EXTRA.has(d)) return true;
  }
  return false;
}

export async function checkDomain(deps: Deps, domain: string): Promise<"ok" | "no_mail" | "temp" | "unknown"> {
  if (isDisposable(domain)) return "temp";                  // без въпрос към DNS
  const stop = AbortSignal.timeout(TOTAL_MS);
  const mx = await ask(deps, domain, "MX", stop);
  if (!mx) return "unknown";
  if (mx.nx) return "no_mail";
  if (mx.data.length) {
    const hosts = mx.data.map((x) => x.replace(/^\d+\s+/, "")).filter((h) => h && h !== ".");
    if (!hosts.length) return "no_mail";
    return hosts.some(isDisposable) ? "temp" : "ok";
  }
  const [a, aaaa] = await Promise.all([ask(deps, domain, "A", stop), ask(deps, domain, "AAAA", stop)]);
  if (a?.data.length || aaaa?.data.length) return "ok";
  return a && aaaa ? "no_mail" : "unknown";
}

/* ───── Заявката от Supabase Auth ───── */

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const out = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });
  const allow = () => out(200, {});

  if (req.method !== "POST") return out(405, { code: "method_not_allowed" });
  try {
    const secret = deps.env("BEFORE_USER_CREATED_HOOK_SECRET");
    if (!secret) { deps.warn("липсва тайната BEFORE_USER_CREATED_HOOK_SECRET, проверката е пропусната"); return allow(); }
    const raw = await req.text();
    if (raw.length > BODY_MAX) return allow();
    // чужда заявка също получава {}: не научава нищо и не пуска въпрос към DNS
    if (!(await verifySignature(secret, req.headers, raw, deps.now()))) { deps.warn("невалиден подпис, проверката е пропусната"); return allow(); }

    const email = (JSON.parse(raw) as { user?: { email?: unknown } } | null)?.user?.email;
    if (typeof email !== "string" || !email) return allow();
    const domain = mailDomain(email);
    const answer = domain ? await checkDomain(deps, domain) : "no_mail";
    if (answer === "unknown") deps.warn("DNS не отговори, проверката е пропусната");
    const refuse = answer === "no_mail" ? NO_MAIL : answer === "temp" ? TEMP_MAIL : null;
    return refuse ? out(200, { error: { http_code: 422, message: refuse } }) : allow();
  } catch (e) {
    deps.warn(`неочаквана грешка (${e instanceof Error ? e.name : "?"}), проверката е пропусната`);
    return allow();
  }
}
