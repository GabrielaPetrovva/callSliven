// handler.ts — търсене по адрес във формата за сигнал (MVP SUB-3, SUB-4).
// Първо се търси в собствения списък в базата (037): населени места, квартали, улици, блокове, адреси, известни места.
// Geoapify се пита само ако там няма точно съвпадение, затова текстът рядко излиза навън (ключът е само тук).
// Показват се само места в границата на община Сливен. Текстът на търсенето не се записва никъде.
// Зависимостите се подават отвън, за да се тества без мрежа.

// deno-lint-ignore no-explicit-any
type Rpc = (name: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: { message: string } | null }>;
export interface Admin {
  auth: { getUser: (jwt: string) => PromiseLike<{ data: { user: { id: string } | null }; error: unknown }> };
  rpc: Rpc;
}
export interface Deps {
  env: (key: string) => string | undefined;
  fetch: typeof fetch;
  admin: Admin;
}

export interface Result {
  kind: "place" | "quarter" | "area" | "street" | "landmark" | "address";
  label: string;           // първият ред: улица и номер, квартал, обект или име на населено място
  sub: string | null;      // вторият ред: населено място (без пощенски код и „България“)
  lat: number;
  lng: number;
}
interface LocalRow { out_kind: Result["kind"]; out_name: string; out_sub: string | null; out_lat: number; out_lng: number; out_exact: boolean }

export const MAX_RESULTS = 6;
const BODY_MAX = 1024;
// правоъгълник малко по-широк от общината (lon1,lat1,lon2,lat2); точната граница проверява базата
const BBOX = "25.95,42.40,26.75,42.98";
const CENTER = { lat: 42.6824, lng: 26.3229 };
const SKIP_TYPES = new Set(["country", "state", "county", "postcode"]);
const DEFAULT_ORIGINS = ["http://localhost:5500", "http://127.0.0.1:5500", "http://localhost:3000", "http://localhost:8080"];

function allowedOrigins(deps: Deps): string[] {
  const v = deps.env("ALLOWED_ORIGINS");
  return v ? v.split(",").map((s) => s.trim()).filter(Boolean) : DEFAULT_ORIGINS;
}

function corsHeaders(origin: string | null, deps: Deps): Record<string, string> {
  const h: Record<string, string> = {
    "Access-Control-Allow-Headers": "authorization, content-type, apikey, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Max-Age": "600",
    "Vary": "Origin",
  };
  if (origin && allowedOrigins(deps).includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

// Текстът: без невидими и управляващи знаци, с единични интервали, от 2 до 100 знака
export function normalizeQuery(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.normalize("NFC")
    // deno-lint-ignore no-control-regex
    .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return t.length >= 2 && t.length <= 100 ? t : null;
}

// Вторият ред от Geoapify: „8800 Сливен, България“ → „Сливен“
export function cleanSub(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const parts = s.split(",").map((p) => p.trim().replace(/^\d{4}\s+/, "")).filter((p) =>
    p && !/^(България|Bulgaria)$/i.test(p) && !/^\d{4}$/.test(p)
  );
  return parts.length ? parts.join(", ") : null;
}

// deno-lint-ignore no-explicit-any
export function fromGeoapify(r: any): Result | null {
  if (!r || typeof r !== "object") return null;
  if (SKIP_TYPES.has(r.result_type)) return null;
  const lat = Number(r.lat), lng = Number(r.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const label = String(r.address_line1 ?? r.name ?? r.formatted ?? "").trim();
  if (!label) return null;
  return { kind: "address", label: label.slice(0, 120), sub: cleanSub(r.address_line2)?.slice(0, 120) ?? null, lat, lng };
}

async function logSystem(deps: Deps, level: "warning" | "error", message: string) {
  try {
    await deps.admin.rpc("log_system_event", { p_source: "geocode-search", p_level: level, p_message: message, p_details: {} });
  } catch { /* журналът не бива да чупи заявката */ }
}

// Geoapify: до 8 предложения в правоъгълника на общината, по-близките до центъра на Сливен са първи.
// null = услугата не отговори (тогава остава само собственият списък).
async function geoapify(deps: Deps, key: string, q: string): Promise<Result[] | null> {
  try {
    const url = "https://api.geoapify.com/v1/geocode/autocomplete" +
      `?text=${encodeURIComponent(q)}&lang=bg&limit=8&format=json` +
      `&filter=rect:${BBOX}&bias=proximity:${CENTER.lng},${CENTER.lat}&apiKey=${encodeURIComponent(key)}`;
    const res = await deps.fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) {
      await logSystem(deps, "warning", `Geoapify autocomplete: HTTP ${res.status}`);
      return null;
    }
    const data = await res.json();
    const list = Array.isArray(data?.results) ? data.results : [];
    return list.map(fromGeoapify).filter((r: Result | null): r is Result => r !== null);
  } catch (e) {
    await logSystem(deps, "warning", `Geoapify autocomplete: ${e instanceof Error ? e.name : "грешка"}`);
    return null;
  }
}

export async function handle(req: Request, deps: Deps): Promise<Response> {
  const origin = req.headers.get("origin");
  const cors = corsHeaders(origin, deps);

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (req.method !== "POST") return json(405, { code: "method_not_allowed" }, cors);
  if (origin && !cors["Access-Control-Allow-Origin"]) return json(403, { code: "origin_not_allowed" }, cors);

  // Само за влезли потребители (формата за сигнал е зад вход). Идентичността е от токена.
  const auth = req.headers.get("authorization") ?? "";
  const jwt = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!jwt) return json(401, { code: "unauthorized" }, cors);
  const { data: u, error: uerr } = await deps.admin.auth.getUser(jwt);
  const userId = u?.user?.id;
  if (uerr || !userId) return json(401, { code: "unauthorized" }, cors);

  try {
    const raw = await req.text();
    if (new TextEncoder().encode(raw).length > BODY_MAX) return json(413, { code: "too_large" }, cors);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return json(400, { code: "invalid_request" }, cors); }
    const q = normalizeQuery((body as { q?: unknown } | null)?.q);
    if (!q) return json(400, { code: "invalid_query" }, cors);

    // Лимит (миграция 033): на човек 30 в минута и 200 на час; за всички 2500 на денонощие
    const allow = await deps.admin.rpc("geocode_allow", { p_user_id: userId });
    if (allow.error) {
      await logSystem(deps, "error", `geocode_allow: ${allow.error.message}`);
      return json(503, { code: "unavailable" }, cors);
    }
    if (allow.data === "user_limit") return json(429, { code: "rate_limited" }, cors);

    // 1) Собственият списък
    const loc = await deps.admin.rpc("geocode_local", { p_query: q, p_limit: MAX_RESULTS });
    if (loc.error) await logSystem(deps, "warning", `geocode_local: ${loc.error.message}`);
    const rows = (loc.data ?? []) as LocalRow[];
    const local: Result[] = rows.map((r) => ({ kind: r.out_kind, label: r.out_name, sub: r.out_sub, lat: Number(r.out_lat), lng: Number(r.out_lng) }));
    if (rows.some((r) => r.out_exact)) return json(200, { results: local.slice(0, MAX_RESULTS), degraded: false }, cors);

    // 2) Geoapify: само без точно съвпадение, ако има ключ и не е минат дневният лимит
    const key = deps.env("GEOAPIFY_API_KEY");
    let degraded = !key || allow.data === "daily_limit";
    let addresses: Result[] = [];
    if (!degraded) {
      const found = await geoapify(deps, key!, q);
      if (found === null) degraded = true;
      else if (found.length) {
        const inside = await deps.admin.rpc("geocode_inside", { p_lats: found.map((r) => r.lat), p_lngs: found.map((r) => r.lng) });
        if (inside.error || !Array.isArray(inside.data) || inside.data.length !== found.length) {
          await logSystem(deps, "warning", `geocode_inside: ${inside.error?.message ?? "непълен отговор"}`);
          degraded = true;
        } else {
          addresses = found.filter((_, i) => inside.data[i] === true);
        }
      }
    }

    // Близките от списъка първи, после тези от Geoapify; без повторения
    const seen = new Set<string>();
    const results: Result[] = [];
    for (const r of [...local, ...addresses]) {
      const k = `${r.label}|${r.sub ?? ""}`.toLocaleLowerCase("bg");
      const sameAsPlace = r.kind === "address" && !r.sub && local.some((p) => p.kind === "place" && p.label.toLocaleLowerCase("bg") === r.label.toLocaleLowerCase("bg"));
      if (seen.has(k) || sameAsPlace) continue;
      seen.add(k);
      results.push(r);
      if (results.length >= MAX_RESULTS) break;
    }
    return json(200, { results, degraded }, cors);
  } catch (e) {
    await logSystem(deps, "error", `непредвидена грешка: ${e instanceof Error ? e.message : String(e)}`);
    return json(500, { code: "internal" }, cors);
  }
}
