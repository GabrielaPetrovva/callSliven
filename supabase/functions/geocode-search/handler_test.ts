import nodeAssert from "node:assert/strict";

const assert = (v: unknown, msg?: string) => nodeAssert.ok(v, msg);
const assertEquals = (a: unknown, b: unknown, msg?: string) => nodeAssert.deepStrictEqual(a, b, msg);
import { cleanSub, fromGeoapify, handle, MAX_RESULTS, normalizeQuery } from "./handler.ts";

const USER = "a1000000-0000-4000-8000-000000000001";

// Отговор на Geoapify autocomplete (format=json), съкратен до полетата, които ползваме
const GEO = [
  { result_type: "building", address_line1: "ул. Хаджи Димитър 15", address_line2: "8800 Сливен, България", lat: 42.6801, lon: 26.3211 },
  { result_type: "street", address_line1: "ул. Хаджи Димитър", address_line2: "Кермен, България", lat: 42.5051, lon: 26.2551 },
  { result_type: "street", address_line1: "ул. Хаджи Димитър", address_line2: "8000 Бургас, България", lat: 42.49, lon: 27.47 },  // извън общината
  { result_type: "county", address_line1: "Сливен", address_line2: "България", lat: 42.68, lon: 26.32 },                      // твърде общо
];

interface Local { out_kind: string; out_name: string; out_sub: string | null; out_lat: number; out_lng: number; out_exact: boolean }
interface Calls { rpc: { name: string; args: Record<string, unknown> }[]; fetchUrls: string[] }

function setup(opts: {
  user?: string | null;
  allow?: string;
  allowError?: boolean;
  local?: Local[] | "error";
  geo?: unknown[] | "down" | "http500";
  inside?: boolean[] | "error";
  env?: Record<string, string | undefined>;
} = {}) {
  const calls: Calls = { rpc: [], fetchUrls: [] };
  const env: Record<string, string | undefined> = { GEOAPIFY_API_KEY: "gk", ...opts.env };
  const user = opts.user === undefined ? USER : opts.user;
  const geo = opts.geo ?? GEO;
  const deps = {
    env: (k: string) => env[k],
    fetch: ((url: string | URL | Request) => {
      calls.fetchUrls.push(String(url));
      if (geo === "down") return Promise.reject(new Error("net"));
      if (geo === "http500") return Promise.resolve(new Response("{}", { status: 500 }));
      return Promise.resolve(new Response(JSON.stringify({ results: geo })));
    }) as typeof fetch,
    admin: {
      auth: { getUser: () => Promise.resolve({ data: { user: user ? { id: user } : null }, error: user ? null : "bad" }) },
      rpc: (name: string, args: Record<string, unknown>) => {
        calls.rpc.push({ name, args });
        if (name === "geocode_allow") {
          if (opts.allowError) return Promise.resolve({ data: null, error: { message: "db down" } });
          return Promise.resolve({ data: opts.allow ?? "ok", error: null });
        }
        if (name === "geocode_local") {
          if (opts.local === "error") return Promise.resolve({ data: null, error: { message: "no function" } });
          return Promise.resolve({ data: opts.local ?? [], error: null });
        }
        if (name === "geocode_inside") {
          if (opts.inside === "error") return Promise.resolve({ data: null, error: { message: "boom" } });
          const lats = args.p_lats as number[];
          // по подразбиране: всичко на юг от 42.495 (Бургас) е извън общината
          return Promise.resolve({ data: opts.inside ?? lats.map((l, i) => l > 42.495 && (args.p_lngs as number[])[i] < 26.8), error: null });
        }
        return Promise.resolve({ data: null, error: null });
      },
    },
  };
  return { deps, calls };
}

function req(body: unknown, headers: Record<string, string> = {}, method = "POST") {
  return new Request("https://x.test/geocode-search", {
    method,
    headers: { authorization: "Bearer tok", "content-type": "application/json", ...headers },
    body: method === "POST" ? (typeof body === "string" ? body : JSON.stringify(body)) : undefined,
  });
}

const QUARTER: Local = { out_kind: "quarter", out_name: "Сини камъни", out_sub: "Сливен", out_lat: 42.6873, out_lng: 26.3448, out_exact: true };
const KERMEN: Local = { out_kind: "place", out_name: "Кермен", out_sub: null, out_lat: 42.5056, out_lng: 26.2561, out_exact: false };

Deno.test("точно съвпадение в списъка: само то, без заявка навън", async () => {
  const { deps, calls } = setup({ local: [QUARTER] });
  const res = await handle(req({ q: " Сини  камъни " }), deps);
  assertEquals(res.status, 200);
  assertEquals(await res.json(), { results: [{ kind: "quarter", label: "Сини камъни", sub: "Сливен", lat: 42.6873, lng: 26.3448 }], degraded: false });
  assertEquals(calls.rpc.find((c) => c.name === "geocode_local")!.args, { p_query: "Сини камъни", p_limit: MAX_RESULTS });
  assertEquals(calls.fetchUrls.length, 0);
});

Deno.test("точно съвпадение работи и без ключ, и след дневния лимит", async () => {
  for (const o of [{ env: { GEOAPIFY_API_KEY: undefined } }, { allow: "daily_limit" }]) {
    const { deps } = setup({ local: [QUARTER], ...o });
    const body = await (await handle(req({ q: "Сини камъни" }), deps)).json();
    assertEquals([body.results.length, body.degraded], [1, false]);
  }
});

Deno.test("няма го в списъка: адреси от Geoapify, само в общината, без пощенски код и твърде общите", async () => {
  const { deps, calls } = setup();
  const res = await handle(req({ q: "Хаджи Димитър 15" }), deps);
  assertEquals(res.status, 200);
  const body = await res.json();
  assertEquals(body.degraded, false);
  assertEquals(body.results, [
    { kind: "address", label: "ул. Хаджи Димитър 15", sub: "Сливен", lat: 42.6801, lng: 26.3211 },
    { kind: "address", label: "ул. Хаджи Димитър", sub: "Кермен", lat: 42.5051, lng: 26.2551 },
  ]);
  const url = calls.fetchUrls[0];
  assert(url.startsWith("https://api.geoapify.com/v1/geocode/autocomplete?"), url);
  assert(url.includes("filter=rect:25.95,42.40,26.75,42.98") && url.includes("lang=bg") && url.includes("apiKey=gk"));
  assert(url.includes(`text=${encodeURIComponent("Хаджи Димитър 15")}`));
  assertEquals(calls.rpc.find((c) => c.name === "geocode_allow")!.args, { p_user_id: USER });
});

Deno.test("близко съвпадение: първо е то, после Geoapify, без повторения", async () => {
  const { deps } = setup({
    local: [KERMEN],
    geo: [{ result_type: "city", address_line1: "Кермен", address_line2: "България", lat: 42.5057, lon: 26.2562 }, GEO[1]],
  });
  const body = await (await handle(req({ q: "Кремен" }), deps)).json();
  assertEquals(body.results.map((r: { kind: string; label: string }) => `${r.kind}:${r.label}`), ["place:Кермен", "address:ул. Хаджи Димитър"]);
});

Deno.test("Geoapify не работи или върна грешка: остава близкото от списъка, degraded", async () => {
  for (const geo of ["down", "http500"] as const) {
    const { deps, calls } = setup({ local: [KERMEN], geo });
    const res = await handle(req({ q: "Кремен" }), deps);
    assertEquals(res.status, 200, geo);
    const body = await res.json();
    assertEquals(body.degraded, true);
    assertEquals(body.results.length, 1);
    assert(calls.rpc.some((c) => c.name === "log_system_event" && c.args.p_level === "warning"));
  }
});

Deno.test("без ключ за Geoapify и при дневния лимит: без заявка навън", async () => {
  for (const o of [{ env: { GEOAPIFY_API_KEY: undefined } }, { allow: "daily_limit" }]) {
    const { deps, calls } = setup({ local: [KERMEN], ...o });
    const body = await (await handle(req({ q: "Кремен" }), deps)).json();
    assertEquals(body, { results: [{ kind: "place", label: "Кермен", sub: null, lat: 42.5056, lng: 26.2561 }], degraded: true });
    assertEquals(calls.fetchUrls.length, 0);
  }
});

Deno.test("списъкът даде грешка: записва се и остава Geoapify", async () => {
  const { deps, calls } = setup({ local: "error" });
  const body = await (await handle(req({ q: "Хаджи Димитър" }), deps)).json();
  assertEquals(body.results.length, 2);
  assert(calls.rpc.some((c) => c.name === "log_system_event" && String(c.args.p_message).startsWith("geocode_local")));
});

Deno.test("проверката за границата не мина: адресите не се показват", async () => {
  const { deps } = setup({ inside: "error" });
  const body = await (await handle(req({ q: "Хаджи Димитър" }), deps)).json();
  assertEquals(body, { results: [], degraded: true });
});

Deno.test("лимит на човек: 429; грешка в базата: 503, без заявка навън", async () => {
  const { deps, calls } = setup({ allow: "user_limit" });
  const r1 = await handle(req({ q: "Сливен" }), deps);
  assertEquals(r1.status, 429);
  assertEquals((await r1.json()).code, "rate_limited");
  assertEquals(calls.fetchUrls.length, 0);
  const { deps: d2, calls: c2 } = setup({ allowError: true });
  assertEquals((await handle(req({ q: "Сливен" }), d2)).status, 503);
  assertEquals(c2.fetchUrls.length, 0);
});

Deno.test("най-много 6 предложения", async () => {
  const many = Array.from({ length: 8 }, (_, i) => ({ result_type: "building", address_line1: `ул. Тест ${i + 1}`, address_line2: "Сливен", lat: 42.68, lon: 26.32 }));
  const { deps } = setup({ geo: many });
  const body = await (await handle(req({ q: "Тест" }), deps)).json();
  assertEquals(body.results.length, MAX_RESULTS);
});

Deno.test("без токен или с невалиден токен: 401, нищо не се търси", async () => {
  const { deps, calls } = setup();
  assertEquals((await handle(new Request("https://x.test", { method: "POST", body: "{}" }), deps)).status, 401);
  const { deps: d2 } = setup({ user: null });
  assertEquals((await handle(req({ q: "Сливен" }), d2)).status, 401);
  assertEquals(calls.rpc.length + calls.fetchUrls.length, 0);
});

Deno.test("невалиден вход: 400 / 413", async () => {
  const { deps, calls } = setup();
  for (const b of [{ q: "а" }, { q: "  " }, { q: 12 }, {}, { q: "x".repeat(101) }, "не е json", "null"]) {
    const res = await handle(req(b), deps);
    assertEquals(res.status, 400, JSON.stringify(b));
  }
  assertEquals((await handle(req({ q: "x".repeat(2000) }), deps)).status, 413);
  assertEquals(calls.rpc.length, 0);
});

Deno.test("CORS и методи", async () => {
  const { deps } = setup();
  const pre = await handle(req(null, { origin: "http://localhost:5500" }, "OPTIONS"), deps);
  assertEquals(pre.status, 204);
  assertEquals(pre.headers.get("access-control-allow-origin"), "http://localhost:5500");
  const { deps: d2 } = setup({ env: { ALLOWED_ORIGINS: "https://callsliven.app" } });
  assertEquals((await handle(req({ q: "Сливен" }, { origin: "https://evil.example" }), d2)).status, 403);
  assertEquals((await handle(req({ q: "Сливен" }, { origin: "https://callsliven.app" }), d2)).status, 200);
  assertEquals((await handle(req(null, {}, "GET"), deps)).status, 405);
});

Deno.test("текстът на търсенето не стига до журнала", async () => {
  const { deps, calls } = setup({ geo: "down" });
  await handle(req({ q: "ул. Тайна 7" }), deps);
  const logs = calls.rpc.filter((c) => c.name === "log_system_event");
  assert(logs.length > 0);
  assert(!JSON.stringify(logs).includes("Тайна"));
});

Deno.test("normalizeQuery, cleanSub, fromGeoapify", () => {
  assertEquals(normalizeQuery("  Хаджи\u200b   Димитър\n 15 "), "Хаджи Димитър 15");
  assertEquals(normalizeQuery("а"), null);
  assertEquals(normalizeQuery(null), null);
  assertEquals(cleanSub("8800 Сливен, България"), "Сливен");
  assertEquals(cleanSub("кв. Клуцохор, 8800 Сливен, Bulgaria"), "кв. Клуцохор, Сливен");
  assertEquals(cleanSub("България"), null);
  assertEquals(cleanSub(undefined), null);
  assertEquals(fromGeoapify({ result_type: "state", address_line1: "Сливен", lat: 1, lon: 2 }), null);
  assertEquals(fromGeoapify({ result_type: "street", address_line1: "x", lat: "a", lon: 2 }), null);
  assertEquals(fromGeoapify({ result_type: "amenity", name: "Пощата", lat: 42.68, lon: 26.32 }),
    { kind: "address", label: "Пощата", sub: null, lat: 42.68, lng: 26.32 });
});
