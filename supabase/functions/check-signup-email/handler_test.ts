import nodeAssert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { DISPOSABLE } from "./disposable.ts";
import { checkDomain, handle, isDisposable, mailDomain, NO_MAIL, TEMP_MAIL } from "./handler.ts";

const assert = (v: unknown, msg?: string) => nodeAssert.ok(v, msg);
const assertEquals = (a: unknown, b: unknown, msg?: string) => nodeAssert.deepStrictEqual(a, b, msg);

const KEY = Buffer.from("test-key-for-the-signup-hook-0001");
const SECRET = "v1,whsec_" + KEY.toString("base64");
const NOW = 1_800_000_000_000;
const TYPE: Record<string, number> = { A: 1, MX: 15, AAAA: 28, CNAME: 5 };

// зоната в теста: домейн → записи; "nx" = не съществува
type Zone = Record<string, "nx" | Record<string, string[]>>;
const ZONE: Zone = {
  "abv.bg": { MX: ["10 mx.abv.bg."] },
  "example.com": { MX: ["0 ."] },                       // null MX
  "nyama-takav.bg": "nx",
  "samo-a.bg": { A: ["192.0.2.1"] },
  "samo-aaaa.bg": { AAAA: ["2001:db8::1"] },
  "prazen.bg": {},
  "alias.bg": { CNAME: ["abv.bg."], MX: ["10 mx.abv.bg."] },
  "nov-vremenen.xyz": { MX: ["5 mx1.mail.10minutemail.com."] },      // нов домейн на позната услуга
  "firma.bg": { MX: ["1 aspmx.l.google.com.", "5 alt1.aspmx.l.google.com."] },
  "alias-prazen.bg": { CNAME: ["prazen.bg."] },
};

function setup(opts: { cloudflare?: "ok" | "down" | "500" | "servfail" | "slow"; backup?: "ok" | "down" | "servfail" | "slow"; secret?: string | null } = {}) {
  const urls: string[] = [], warns: string[] = [];
  const deps = {
    env: (k: string) => (k === "BEFORE_USER_CREATED_HOOK_SECRET" && opts.secret !== null ? opts.secret ?? SECRET : undefined),
    now: () => NOW,
    warn: (m: string) => { warns.push(m); },
    fetch: ((url: string, init: RequestInit) => {
      urls.push(url);
      const u = new URL(url), mode = (u.hostname === "1.1.1.1" ? opts.backup : opts.cloudflare) ?? "ok";
      if (mode === "down") return Promise.reject(new TypeError("net"));
      if (mode === "500") return Promise.resolve(new Response("x", { status: 500 }));
      if (mode === "servfail") return Promise.resolve(new Response(JSON.stringify({ Status: 2 })));
      if (mode === "slow") return new Promise((_, bad) => init.signal!.addEventListener("abort", () => bad(init.signal!.reason)));
      const z = ZONE[u.searchParams.get("name")!], type = u.searchParams.get("type")!;
      if (z === undefined) throw new Error("няма го в зоната на теста: " + url);
      if (z === "nx") return Promise.resolve(new Response(JSON.stringify({ Status: 3 })));
      const Answer = [...(z.CNAME ?? []).map((data) => ({ type: TYPE.CNAME, data })), ...(z[type] ?? []).map((data) => ({ type: TYPE[type], data }))];
      return Promise.resolve(new Response(JSON.stringify({ Status: 0, ...(Answer.length ? { Answer } : {}) })));
    }) as unknown as typeof fetch,
  };
  return { deps, urls, warns };
}

const sign = (id: string, ts: string, body: string, key = KEY) => "v1," + createHmac("sha256", key).update(`${id}.${ts}.${body}`).digest("base64");
function req(email: unknown, o: { sig?: string; ts?: string; raw?: string } = {}) {
  const raw = o.raw ?? JSON.stringify({ metadata: { name: "before-user-created", ip_address: "192.0.2.9" }, user: { id: "u", email, user_metadata: { first_name: "Иван" } } });
  const ts = o.ts ?? String(NOW / 1000);
  return new Request("https://x.test/check-signup-email", {
    method: "POST", body: raw,
    headers: { "content-type": "application/json", "webhook-id": "m1", "webhook-timestamp": ts, "webhook-signature": o.sig ?? sign("m1", ts, raw) },
  });
}
const REFUSED = { error: { http_code: 422, message: NO_MAIL } };

Deno.test("домейн с MX: регистрацията продължава, навън отива само домейнът", async () => {
  const { deps, urls, warns } = setup();
  const res = await handle(req("Ivan.Petrov+tag@ABV.bg"), deps);
  assertEquals([res.status, res.headers.get("content-type"), await res.json()], [200, "application/json", {}]);
  assertEquals(urls, ["https://cloudflare-dns.com/dns-query?name=abv.bg&type=MX"]);
  assert(!JSON.stringify([urls, warns]).toLowerCase().includes("petrov"));
});

Deno.test("отказ: несъществуващ домейн, null MX, без записи, само CNAME към празен. Отговорът е 200 с error", async () => {
  for (const d of ["nyama-takav.bg", "example.com", "prazen.bg", "alias-prazen.bg"]) {
    const { deps } = setup();
    const res = await handle(req("ivan@" + d), deps);
    assertEquals([res.status, await res.json()], [200, REFUSED], d);
  }
});

Deno.test("без MX, но с A или AAAA, и MX през CNAME: приема се", async () => {
  for (const d of ["samo-a.bg", "samo-aaaa.bg", "alias.bg"]) assertEquals(await checkDomain(setup().deps, d), "ok", d);
});

Deno.test("първият адрес не отговаря: пита се вторият", async () => {
  for (const cloudflare of ["down", "500", "servfail"] as const) {
    assertEquals(await checkDomain(setup({ cloudflare }).deps, "abv.bg"), "ok", cloudflare);
    assertEquals(await checkDomain(setup({ cloudflare }).deps, "nyama-takav.bg"), "no_mail", cloudflare);
  }
});

Deno.test("и двата не отговарят: регистрацията продължава, с бележка в журнала", async () => {
  for (const m of ["down", "servfail"] as const) {
    const { deps, warns } = setup({ cloudflare: m, backup: m });
    assertEquals(await (await handle(req("ivan@nyama-takav.bg"), deps)).json(), {});
    assertEquals(warns.length, 1);
    assert(!warns[0].includes("nyama"));
  }
});

Deno.test("бавен DNS: отговор до 3,5 секунди (Auth чака 5)", async () => {
  const t = Date.now();
  assertEquals(await (await handle(req("ivan@abv.bg"), setup({ cloudflare: "slow", backup: "slow" }).deps)).json(), {});
  assert(Date.now() - t < 3500, String(Date.now() - t));
});

Deno.test("грешен, липсващ или стар подпис и липсваща тайна: продължава, без въпрос към DNS", async () => {
  const bad = [req("a@nyama-takav.bg", { sig: "v1,AAAA" }), req("a@nyama-takav.bg", { sig: "" }), req("a@nyama-takav.bg", { ts: String(NOW / 1000 - 3600) }), req("a@nyama-takav.bg", { ts: "abc" })];
  for (const r of bad) {
    const { deps, urls, warns } = setup();
    const res = await handle(r, deps);
    assertEquals([res.status, await res.json(), urls.length, warns.length], [200, {}, 0, 1]);
  }
  for (const secret of [null, "v1,whsec_не-е-base64", "v1,whsec_"]) {
    const { deps, urls } = setup({ secret });
    assertEquals([await (await handle(req("a@nyama-takav.bg"), deps)).json(), urls.length], [{}, 0]);
  }
});

Deno.test("два подписа при смяна на тайната: достатъчен е верният", async () => {
  const raw = JSON.stringify({ user: { email: "a@nyama-takav.bg" } }), ts = String(NOW / 1000);
  for (const sig of [`v1,AAAA, ${sign("m1", ts, raw)}`, `${sign("m1", ts, raw)}, v1,AAAA`]) {
    assertEquals(await (await handle(req("", { raw, sig }), setup().deps)).json(), REFUSED, sig);
  }
});

Deno.test("странен вход не спира регистрацията; само POST", async () => {
  for (const raw of ["null", "{}", '{"user":{}}', '{"user":{"email":5}}', "не е json"]) {
    assertEquals(await (await handle(req("", { raw }), setup().deps)).json(), {}, raw);
  }
  assertEquals((await handle(new Request("https://x.test"), setup().deps)).status, 405);
});

Deno.test("mailDomain", () => {
  assertEquals(mailDomain("a@Mail.BG"), "mail.bg");
  assertEquals(mailDomain("a@mail.bg."), "mail.bg");
  assertEquals(mailDomain("иван@поща.бг"), "xn--80a1ac5b.xn--90ae");
  assertEquals(mailDomain('"a@b"@abv.bg'), "abv.bg");
  for (const x of ["", "a", "@abv.bg", "a@", "a@localhost", "a@192.0.2.1", "a@[192.0.2.1]", "a@-x.bg", "a@x..bg"]) assertEquals(mailDomain(x), null, x);
});

Deno.test("временна поща: отказ с отделен код, без въпрос към DNS", async () => {
  for (const d of ["10minutemail.com", "mailinator.com", "GuerrillaMail.com", "yopmail.com", "tempmail.com", "neshto.mailinator.com"]) {
    const { deps, urls } = setup();
    const res = await handle(req("ivan@" + d), deps);
    assertEquals([res.status, await res.json(), urls.length], [200, { error: { http_code: 422, message: TEMP_MAIL } }, 0], d);
  }
});

Deno.test("временна поща с нов домейн: познава се по пощенския сървър; фирмена поща в Google минава", async () => {
  assertEquals(await checkDomain(setup().deps, "nov-vremenen.xyz"), "temp");
  assertEquals(await checkDomain(setup().deps, "firma.bg"), "ok");
});

Deno.test("списъкът: пълен е и не засяга истинските пощи и пощенските сървъри", () => {
  assert(DISPOSABLE.size > 5000, String(DISPOSABLE.size));
  for (const x of ["abv.bg", "mail.bg", "gmail.com", "outlook.com", "yahoo.com", "icloud.com", "proton.me", "duck.com", "privaterelay.appleid.com", "sliven.bg", "callsliven.app",
    "aspmx.l.google.com", "abv-bg.mail.protection.outlook.com", "eforward1.registrar-servers.com", "route1.mx.cloudflare.net", "mx.zoho.eu", "mail.superhosting.bg"]) assert(!isDisposable(x), x);
  assert(!isDisposable("moyatmailinator.com"));     // само цял домейн, не част от име
});
