// profanity.ts — нецензурни и обидни думи в текста на сигнала.
// Само ги открива: текстът не се променя, а сигналът получава причина "profanity" и отива за ръчен преглед
// (needs_review), преди да стане публичен. Администраторът решава: одобрява или отхвърля с „Неприемливо съдържание“.
//
// Хваща и честите опити за заобикаляне:
//   - латински букви, които приличат на кирилски („eбe“), и шльокавица („eba“, „pi4ka“);
//   - разделени букви („е.б.е“, „п у т к а“);
//   - повторени букви („ееебе“) и цифри вместо букви (3 = з, 0 = о, 4 = ч, 6 = ш).
// Рисковите корени са само цели думи или имат изключения, за да не хващат нормални думи
// („себе“, „небето“, „курорт“, „курс“, „педал на колелото“, „Шибил“). Тестовете са в profanity_test.ts.

// Латински букви, които изглеждат като кирилски (преди да се сменят малки/главни: H и B са като Н и В само главни).
const HOMOGLYPH: Record<string, string> = {
  A: "А", B: "В", C: "С", E: "Е", H: "Н", K: "К", M: "М", O: "О", P: "Р", T: "Т", X: "Х", Y: "У",
  a: "а", c: "с", e: "е", o: "о", p: "р", x: "х", y: "у", k: "к",
};

// Шльокавица → кирилица. Първо по две-три букви, после по една.
const TRANSLIT_MULTI: [string, string][] = [
  ["sht", "щ"], ["sh", "ш"], ["ch", "ч"], ["zh", "ж"], ["ts", "ц"], ["yu", "ю"], ["ju", "ю"], ["ya", "я"], ["ja", "я"],
];
const TRANSLIT_ONE: Record<string, string> = {
  a: "а", b: "б", c: "ц", d: "д", e: "е", f: "ф", g: "г", h: "х", i: "и", j: "й", k: "к", l: "л", m: "м", n: "н",
  o: "о", p: "п", q: "я", r: "р", s: "с", t: "т", u: "у", v: "в", w: "в", x: "х", z: "з",
};
const DIGITS: Record<string, string> = { "0": "о", "3": "з", "4": "ч", "6": "ш" };

const CYR_RE = /[Ѐ-ӿ]/;
const LAT_RE = /[a-z]/i;

function translit(s: string): string {
  let t = s.toLowerCase();
  for (const [from, to] of TRANSLIT_MULTI) t = t.split(from).join(to);
  // y: след гласна е „й“ (huy → хуй), иначе „ъ“ (pyt → път)
  t = t.replace(/y/g, (_m, i: number) => (i > 0 && /[aeiouаеиоуъюя]/.test(t[i - 1]) ? "й" : "ъ"));
  return t.replace(/[a-z]/g, (ch) => TRANSLIT_ONE[ch] ?? ch);
}

const homoglyphs = (s: string) => s.replace(/[A-Za-z]/g, (ch) => HOMOGLYPH[ch] ?? ch);
const digits = (s: string) => s.replace(/[0346]/g, (d) => DIGITS[d]);
const collapse = (s: string) => s.replace(/(\p{L})\1+/gu, "$1");

// Всички начини, по които може да се прочете една дума (в кирилица, малки букви).
function readings(token: string): string[] {
  const out = new Set<string>();
  const add = (s: string) => {
    const t = digits(s.toLowerCase());
    out.add(t);
    out.add(collapse(t));
  };
  if (CYR_RE.test(token)) {
    // кирилица, евентуално с латински букви вътре: подобните стават кирилски, останалите се транслитерират
    add(translit(homoglyphs(token)));
  } else if (LAT_RE.test(token)) {
    add(translit(token));                 // шльокавица: eba, putka, pi4ka
    add(translit(homoglyphs(token)));     // само подобни букви: EBE, KYP
  }
  return [...out];
}

// Корени (началото на думата). Префиксите на „еб-“ са изброени, за да не се хващат „себе“, „тебе“, „небе“.
const ROOTS: RegExp[] = [
  /^(?:на|за|из|пре|до|раз|от|по|у|про|при|под|над|въз)?еб[аеиълн]/,
  /^путк/, /^пичк/, /^курв/, /^копел/, /^педерас/, /^педофил/, /^изнасил/, /^порн/, /^секс/,
  /^ху[йяю]/, /^шиба/, /^мамицат/, /^минет/, /^чекия/,
  /^малоумн/, /^дебил/, /^кретен/, /^тъпанар/,
  // само цели думи: иначе хващат „курорт“, „курс“, „курник“
  /^кур(?:ът|ове|овете|ец|чо)?$/, /^гъз(?:а|ът|ове|овете)?$/, /^педе$/,
];
// Нормални думи, които започват като корен.
const EXCEPTIONS = /^(?:ебен|ебон|ебол|ебай|уебсайт|уебинар|уебстраниц)/;

// Английски, на латиница.
const ENGLISH = /^(?:fuck|fuk|fck|motherf|cunt|bitch|whore|slut|porn|pussy|asshole|dickhead|shit)/;

// Думи, които са обидни само в израз: „педал“ е и част от колело, „мамка“ сама почти не се среща.
const PHRASES: RegExp[] = [
  /(?:^| )(?:ти|си|ей|мръсен|мръсни|тъп|дърт|стар) педал(?:и)?(?= |$)/,
  /(?:^| )педал(?:и)? (?:си|сте|такъв|такива|ти|мръсен|нещастен|недоклатен)(?= |$)/,
  /(?:^| )мамка (?:ти|му|им|ви)(?= |$)/,
];

// „е.б.е“, „п у т к а“, „е-б-е“: поне три отделни букви, разделени със знаци, се слепват в една дума.
const SPACED_RE = /(?<![\p{L}\d])[\p{L}\d](?:[\s.\-_*·,]+[\p{L}\d](?![\p{L}\d])){2,}/gu;

export function hasProfanity(input: string): boolean {
  const text = input.normalize("NFKC").replace(SPACED_RE, (m) => m.replace(/[^\p{L}\d]/gu, ""));
  const tokens = text.match(/[\p{L}\d]+/gu) ?? [];
  const firstReadings: string[] = [];
  for (const token of tokens) {
    if (!/\p{L}/u.test(token)) continue;
    if (LAT_RE.test(token) && !CYR_RE.test(token) && ENGLISH.test(token.toLowerCase())) return true;
    const rs = readings(token);
    firstReadings.push(rs[0]);
    for (const r of rs) {
      if (EXCEPTIONS.test(r)) continue;
      if (ROOTS.some((re) => re.test(r))) return true;
    }
  }
  const joined = firstReadings.join(" ");
  return PHRASES.some((re) => re.test(joined));
}
