// index.ts — входна точка на Edge Function "check-signup-email" (AUTH-5).
// Вика я Supabase Auth преди да създаде профил (Authentication → Auth Hooks → Before User Created).
// Пуска се с --no-verify-jwt: Auth няма потребителски токен, входа го пази подписът.
import { handle } from "./handler.ts";

Deno.serve((req) =>
  handle(req, {
    env: (k) => Deno.env.get(k),
    fetch,
    now: () => Date.now(),
    warn: (m) => console.warn(`[check-signup-email] ${m}`),
  })
);
