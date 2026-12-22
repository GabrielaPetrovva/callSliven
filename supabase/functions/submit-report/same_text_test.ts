import nodeAssert from "node:assert/strict";
import { sameTextReason } from "./same_text.ts";

const eq = (a: unknown, b: unknown) => nodeAssert.deepStrictEqual(a, b);

function setup(result: { data: unknown; error: { message: string } | null } | "throws") {
  const calls: unknown[] = [], warns: string[] = [];
  // като истинския клиент: rpc има нужда от this
  const db = {
    ok: true,
    rpc(name: string, args: Record<string, unknown>) {
      nodeAssert.ok(this.ok);
      calls.push([name, args]);
      return result === "throws" ? Promise.reject(new Error("net")) : Promise.resolve(result);
    },
  };
  const warn = (m: string) => { warns.push(m); return Promise.resolve(); };
  return { db, warn, calls, warns };
}

Deno.test("същият текст: добавя причина за преглед", async () => {
  const s = setup({ data: true, error: null });
  eq(await sameTextReason(s.db, "u1", "Дупка пред блока", s.warn), ["same_text"]);
  eq(s.calls, [["report_same_text", { p_user_id: "u1", p_description: "Дупка пред блока" }]]);
});

Deno.test("друг текст: нищо", async () => {
  for (const data of [false, null]) {
    const s = setup({ data, error: null });
    eq([await sameTextReason(s.db, "u1", "x", s.warn), s.warns], [[], []]);
  }
});

Deno.test("грешка в базата не спира сигнала и не издава текста", async () => {
  for (const r of [{ data: null, error: { message: "boom" } }, "throws"] as const) {
    const s = setup(r);
    eq(await sameTextReason(s.db, "u1", "Тайна 0888123456", s.warn), []);
    eq(s.warns.length, 1);
    nodeAssert.ok(!s.warns[0].includes("0888"));
  }
});
