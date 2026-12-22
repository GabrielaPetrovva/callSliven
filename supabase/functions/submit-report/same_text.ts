// same_text.ts — същият текст като друг сигнал от акаунта през последните 90 дни (SUB-16, миграция 035).
// Сравнението е в базата: там са оригиналните текстове. Грешка тук не спира сигнала, само се отбелязва в журнала.

interface Db {
  // deno-lint-ignore no-explicit-any
  rpc: (name: string, args: Record<string, unknown>) => PromiseLike<{ data: any; error: { message: string } | null }>;
}

export async function sameTextReason(
  db: Db,
  userId: string,
  description: string,
  warn: (message: string) => Promise<void>,
): Promise<string[]> {
  try {
    const { data, error } = await db.rpc("report_same_text", { p_user_id: userId, p_description: description });
    if (error) {
      await warn(`report_same_text: ${error.message}`);
      return [];
    }
    return data === true ? ["same_text"] : [];
  } catch (e) {
    await warn(`report_same_text: ${e instanceof Error ? e.message : String(e)}`);
    return [];
  }
}
