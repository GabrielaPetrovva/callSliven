// Основният сценарий от MVP.md (раздел 3), от край до край, през истинския сайт и истинската база (локален Supabase):
//   регистрация с код по имейл → сигнал със снимка → подозрителен (телефон в текста) → вход на администратор с TOTP
//   → одобрение → изпращане към институцията → send-emails → писмото до демо имейла → публичният статус „Изпратен“.
import { test, expect, type Page } from '@playwright/test';
import { resolve } from 'node:path';
import { createAdmin, DEMO_EMAIL, E2E_DIR, emailCode, freshTotp, runSendEmails, sentMails, useLocalSupabase } from './helpers';

const stamp = Date.now().toString(36);
const citizen = {
  first: 'Иван', last: 'Тестов',
  email: `e2e-citizen-${stamp}@callsliven.app`,       // без +таг: лимитите броят по нормализирания имейл
  password: 'green-balcony-sliven-7'
};
const admin = { email: `e2e-admin-${stamp}@callsliven.app`, password: 'admin-balcony-sliven-9' };
const PHONE = '0888 123 456';
const TITLE = `Дупка на пешеходна пътека ${stamp}`;
const DESCRIPTION = `Голяма дупка точно на пешеходната пътека, колите я заобикалят рязко. Звънете ми на ${PHONE}.`;

// Turnstile с тестовия ключ минава сам; чакаме токена да се появи в скритото поле на контейнера
async function waitTurnstile(page: Page, container: string) {
  await expect.poll(
    () => page.locator(`${container} input[name="cf-turnstile-response"]`).first().inputValue().catch(() => ''),
    { timeout: 20_000, message: `Turnstile в ${container} не даде токен` }
  ).not.toBe('');
}

test('основен сценарий: регистрация → сигнал → одобрение → изпращане → публичен статус', async ({ browser, context, page }) => {
  await useLocalSupabase(context);
  let number = 0;

  await test.step('Гражданин: регистрация с 6-цифрен код по имейл (AUTH-1…3, AUTH-7)', async () => {
    await page.goto('/auth.html#register');
    await page.fill('#reg-first', citizen.first);
    await page.fill('#reg-last', citizen.last);
    await page.fill('#reg-email', citizen.email);
    await page.fill('#reg-password', citizen.password);
    await page.fill('#reg-password2', citizen.password);
    await page.locator('#reg-consent + .box').click();
    await waitTurnstile(page, '#register-captcha');
    await page.click('#form-register button[type=submit]');

    await expect(page.locator('#view-verify')).toHaveClass(/active/, { timeout: 20_000 });
    const code = await emailCode(citizen.email);
    await page.locator('#verify-otp [data-otp] input').first().fill(code);   // пълният код влиза в първото поле
    await page.waitForURL(/profile\.html/, { timeout: 20_000 });
  });

  await test.step('Гражданин: сигнал на 4 стъпки със снимка (SUB-1…14)', async () => {
    await page.goto('/submit.html');
    await page.locator('.cat', { hasText: 'Пътища' }).click();
    await page.locator('.sub', { hasText: 'Опасна дупка на улица' }).click();
    await page.locator('.step[data-step="1"] [data-next]').click();

    // 2. Място: търсене по адрес (SUB-3, geocode-search). Без ключ за Geoapify излизат само населените места от базата.
    await expect(page.locator('.step[data-step="2"]')).toBeVisible();
    await expect(page.locator('#map.leaflet-container')).toBeVisible();
    await page.locator('#addr').pressSequentially('Сливен', { delay: 40 });
    await page.locator('.addr-opt.place', { hasText: 'Сливен' }).click();
    await expect(page.locator('#coords')).toContainText('42.68');
    await expect(page.locator('#addr')).toHaveValue('Сливен');
    await expect(page.locator('#confirm')).not.toBeChecked();          // мястото пак трябва да се потвърди
    // после клик на картата, както прави човек, който уточнява мястото: търсеният адрес вече не важи и полето се чисти
    await page.locator('#map').click();
    await expect(page.locator('#addr')).toHaveValue('');
    await expect(page.locator('#coords')).toContainText(/\d+\.\d+, \d+\.\d+/);
    await page.locator('#confirm + .box').click();
    await page.locator('.step[data-step="2"] [data-next]').click();

    // 3. Текст с телефон: публично се маха, а сигналът отива за преглед (SUB-7, SUB-16)
    await expect(page.locator('.step[data-step="3"]')).toBeVisible();
    await page.fill('#title', TITLE);
    await page.fill('#desc', DESCRIPTION);
    await page.setInputFiles('#files', resolve(E2E_DIR, 'fixtures', 'pothole.jpg'));
    await expect(page.locator('#photos .ph:not(.busy)')).toHaveCount(1);
    await page.locator('.step[data-step="3"] [data-next]').click();

    // 4. Преглед и изпращане
    await expect(page.locator('.step[data-step="4"]')).toBeVisible();
    await expect(page.locator('#summary')).toContainText(TITLE);
    await waitTurnstile(page, '#captcha');
    await page.click('#send');

    await expect(page.locator('#done')).toBeVisible({ timeout: 30_000 });
    const head = await page.locator('#done-title').textContent();
    number = Number(/№\s*(\d+)/.exec(head || '')?.[1]);
    expect(number, `номер на сигнала в „${head}“`).toBeGreaterThan(0);
    await expect(page.locator('#done-text')).toContainText('след като администратор го прегледа');
    await expect(page.locator('#done-photos')).toBeHidden();      // снимката е приета
  });

  // отделен браузър, както е в живота: администраторът не е на компютъра на гражданина
  const adminCtx = await browser.newContext();
  await useLocalSupabase(adminCtx);
  const ap = await adminCtx.newPage();

  await test.step('Администратор: вход и настройка на втори фактор TOTP (ADM-1)', async () => {
    await createAdmin(admin.email, admin.password);
    await ap.goto('/auth.html#login');
    await ap.fill('#login-email', admin.email);
    await ap.fill('#login-password', admin.password);
    await ap.click('#form-login button[type=submit]');
    await ap.waitForURL(/mfa-setup\.html/, { timeout: 20_000 });

    await expect(ap.locator('[data-pane="enroll"]')).toBeVisible();
    const secret = ((await ap.locator('#secret').textContent()) || '').replace(/\s/g, '');
    expect(secret.length).toBeGreaterThanOrEqual(16);
    await ap.locator('#code-field [data-otp] input').first().fill(await freshTotp(secret));
    await expect(ap.locator('[data-pane="done"]')).toBeVisible({ timeout: 15_000 });
  });

  await test.step('Администратор: подозрителният сигнал се одобрява (ADM-5, ADM-9)', async () => {
    await ap.goto(`/admin.html#n=${number}`);
    await expect(ap.locator('#d-body')).toBeVisible({ timeout: 20_000 });
    await expect(ap.locator('#tabs')).toBeHidden();                                // „Акаунти“, „Изпращане“ и „Журнал“ са само за Super Admin
    await expect(ap.locator('.d-pills .a-pill.st-review')).toBeVisible();          // „Чака преглед“
    await expect(ap.locator('.d-box.warn')).toContainText('Телефон или ЕГН');      // защо е подозрителен
    await expect(ap.locator('#d-body')).toContainText(`${citizen.first} ${citizen.last}`);   // админът вижда подателя

    await ap.locator('.act-bar button', { hasText: 'Одобри' }).click();
    await ap.locator('.act-form button[type=submit]').click();
    await expect(ap.locator('#toast')).toContainText('Сигналът е одобрен');
    await expect(ap.locator('.d-pills .a-pill.st-new')).toBeVisible();
  });

  await test.step('Администратор: изпращане към институцията (ADM-11, SA-2 демо имейл)', async () => {
    await ap.locator('.act-bar button', { hasText: 'Изпрати към институцията' }).click();
    await expect(ap.locator('.act-form')).toContainText('Техническа инфраструктура');
    await expect(ap.locator('.act-form')).toContainText(DEMO_EMAIL);               // real_send е изключен
    await ap.locator('.act-form button[type=submit]').click();
    await expect(ap.locator('#toast')).toContainText('Писмото е в опашката за изпращане');
    await expect(ap.locator('.d-dispatch .a-pill.d-queued')).toBeVisible();
    await expect(ap.locator('.d-pills .a-pill.st-sent')).toBeVisible();
  });

  await test.step('send-emails изпраща писмото (както pg_cron всяка минута)', async () => {
    const r = await runSendEmails();
    expect(r.status, JSON.stringify(r.body)).toBe(200);
    expect(r.body.dispatches.sent).toBeGreaterThanOrEqual(1);

    await ap.click('#refresh');
    await expect(ap.locator('.d-dispatch .a-pill.d-sent')).toBeVisible({ timeout: 20_000 });
    await expect(ap.locator('.d-dispatch .a-pill.d-demo')).toBeVisible();
  });

  await test.step('Писмото до институцията: демо имейл, пречистен текст, без данни за подателя (ADM-12)', async () => {
    const mail = (await sentMails()).find(m => m.subject.includes(`Сигнал №${number} `));
    expect(mail, `писмо за сигнал №${number} във фалшивия Resend`).toBeTruthy();
    expect(mail!.to).toEqual([DEMO_EMAIL]);
    expect(mail!.subject).toContain('[ДЕМО]');
    expect(mail!.text).toContain(TITLE);
    expect(mail!.text).toContain('Техническа инфраструктура');
    expect(mail!.text).toContain('Снимки (линковете важат 7 дни)');
    for (const secretPart of [PHONE, '0888', citizen.last, citizen.email]) {
      expect(mail!.text, `„${secretPart}“ не бива да е в писмото`).not.toContain(secretPart);
      expect(mail!.html).not.toContain(secretPart);
    }
  });

  await test.step('Публично: сигналът е „Изпратен“, без телефона (PUB-1, PUB-4, PUB-5)', async () => {
    const pub = await browser.newContext();          // посетител без профил
    await useLocalSupabase(pub);
    const vp = await pub.newPage();

    // старият адрес на сигнал (от админ панела и имейлите) води към картата с отворен сигнал
    await vp.goto(`/report.html?number=${number}`, { waitUntil: 'commit' });
    await vp.waitForURL(new RegExp(`/index\\.html\\?n=${number}$`), { timeout: 20_000 });
    const detail = vp.locator('#detail');
    await expect(detail.locator('#dt-title')).toHaveText(TITLE, { timeout: 20_000 });
    // точно значката за статус: думата „Изпратен“ я има и в стъпките на страницата
    await expect(detail.locator('#dt-st')).toHaveText('Изпратен');
    await expect(detail.locator('#dt-desc')).toContainText('Голяма дупка');
    await expect(vp.locator('body')).not.toContainText('0888');
    await expect(vp.locator('body')).not.toContainText(citizen.last);

    // началната страница: сигналът е на картата, като точка или в група (PUB-1)
    await vp.goto('/index.html');
    await expect(vp.locator('#map .pin-wrap, #map .grp-wrap').first()).toBeVisible({ timeout: 20_000 });

    // „Сигнали“: в списъка е, със същия статус
    await vp.goto('/reports.html');
    const row = vp.locator('#list .rx-row', { hasText: TITLE });
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(row).toContainText('Изпратен');
    await expect(vp.locator('body')).not.toContainText('0888');
    await pub.close();
  });

  await test.step('Гражданин: сигналът е в „Моите сигнали“ (MY-1)', async () => {
    await page.goto('/my-reports.html');
    await expect(page.locator('main')).toContainText(TITLE, { timeout: 20_000 });
  });

  await adminCtx.close();
});
