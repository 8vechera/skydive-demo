/* =========================================================================
   ЯЗЫКИ: RU / EN / HY. Строки интерфейса — здесь, контент — в data.js.
   Язык: сохранённый выбор → язык Telegram → язык браузера → русский.
   ========================================================================= */

export const LANGS = ["ru", "en", "hy"];

export const UI = {
  hint:        { ru: "Листайте вниз — приземляемся", en: "Scroll down to land", hy: "Թերթեք ներքև՝ իջնում ենք" },
  skip:        { ru: "Записаться", en: "Book", hy: "Գրանցվել" },
  phase: {
    canopy:   { t: { ru: "Полёт под куполом", en: "Under canopy", hy: "Թռիչք գմբեթի տակ" },
                s: { ru: "5–7 минут с видом на Арарат", en: "5–7 minutes with a view of Ararat", hy: "5–7 րոպե՝ Արարատի տեսարանով" } },
    landing:  { t: { ru: "Приземление", en: "Landing", hy: "Վայրէջք" },
                s: { ru: "«Ноги выше!» — как на инструктаже", en: "“Legs up!” — just as in the briefing", hy: "«Ոտքերը վեր» — ինչպես ճեպազրույցին" } },
  },
  heroTitle:   { ru: "Прыжок с 4000 метров", en: "Skydive from 4,000 m", hy: "Ցատկ 4000 մետրից" },
  heroSub:     { ru: "Тандем с инструктором · без опыта · вид на Арарат",
                 en: "Tandem with an instructor · no experience needed · Ararat views",
                 hy: "Տանդեմ՝ հրահանգչի հետ · առանց փորձի · Արարատի տեսարանով" },
  book:        { ru: "Записаться", en: "Book a jump", hy: "Գրանցվել" },
  more:        { ru: "Подробнее", en: "Learn more", hy: "Մանրամասն" },
  replay:      { ru: "Прыгнуть ещё раз", en: "Jump again", hy: "Ցատկել նորից" },
  demoBanner:  { ru: "Концепт-демо: факты — из канала @skydivearmenia; «ДЕМО» — то, что ещё не подтверждено",
                 en: "Concept demo: facts come from the @skydivearmenia channel; “DEMO” marks what is not yet confirmed",
                 hy: "Կոնցեպտ-դեմո. փաստերը՝ @skydivearmenia ալիքից, «ԴԵՄՈ»՝ դեռ չհաստատվածը" },
  demoTag:     { ru: "ДЕМО", en: "DEMO", hy: "ԴԵՄՈ" },

  /* Где мы: карта (MapLibre + OpenFreeMap) и маршрут */
  where:       { ru: "Где мы", en: "Where we are", hy: "Որտեղ ենք" },
  mapOpen:     { ru: "Открыть карту", en: "Open map", hy: "Բացել քարտեզը" },
  mapTitle:    { ru: "Карта: место прыжков SkyDive Armenia", en: "Map: SkyDive Armenia jump site", hy: "Քարտեզ՝ SkyDive Armenia-ի ցատկերի վայրը" },
  mapClose:    { ru: "Закрыть карту", en: "Close map", hy: "Փակել քարտեզը" },
  mapSources:  { ru: "Источники карты", en: "Map sources", hy: "Քարտեզի աղբյուրները" },
  zoomIn:      { ru: "Приблизить", en: "Zoom in", hy: "Մոտեցնել" },
  zoomOut:     { ru: "Отдалить", en: "Zoom out", hy: "Հեռացնել" },
  route:       { ru: "Маршрут", en: "Directions", hy: "Երթուղի" },
  yandexMaps:  { ru: "Яндекс Карты", en: "Yandex Maps", hy: "Yandex Maps" },

  /* Контакты = запись (раздел с формой убран 15.12) */
  contacts:    { ru: "Контакты", en: "Contacts", hy: "Կապ" },
  contactsLead:{ ru: "Записаться на прыжок и задать вопрос — по телефону, в WhatsApp или Instagram.",
                 en: "To book a jump or ask a question, call us or message us on WhatsApp or Instagram.",
                 hy: "Ցատկի գրանցում և հարցեր՝ հեռախոսով, WhatsApp-ով կամ Instagram-ով։" },
  call:        { ru: "Позвонить", en: "Call", hy: "Զանգահարել" },
  writeWa:     { ru: "Написать сообщение", en: "Send a message", hy: "Գրել հաղորդագրություն" },
  writeIg:     { ru: "Написать в Direct", en: "Message us in Direct", hy: "Գրել Direct-ում" },

  faq:         { ru: "Вопросы", en: "FAQ", hy: "Հարցեր" },
  faqMore:     { ru: "Смотреть ещё", en: "Show more", hy: "Տեսնել ավելին" },
  faqLess:     { ru: "Свернуть", en: "Show less", hy: "Թաքցնել" },

  footer:      { ru: "Концепт Mini App для SkyDive Armenia · не официальное приложение",
                 en: "Mini App concept for SkyDive Armenia · not an official app",
                 hy: "Mini App-ի կոնցեպտ SkyDive Armenia-ի համար · ոչ պաշտոնական հավելված" },
  credit:      { ru: "Автор концепта", en: "Concept by", hy: "Կոնցեպտի հեղինակ" },
};

let current = "ru";
export const lang = () => current;
export const t = obj => (obj == null ? "" : typeof obj === "string" ? obj : obj[current] ?? obj.ru ?? "");

export function detectLang(tg) {
  const pick = code => {
    const c = String(code || "").toLowerCase().slice(0, 2);
    return LANGS.includes(c) ? c : null;
  };
  try { const saved = pick(localStorage.getItem("sd-lang")); if (saved) return saved; } catch (e) {}
  const tgUser = tg && tg.initDataUnsafe && tg.initDataUnsafe.user;
  return pick(tgUser && tgUser.language_code) || pick(navigator.language) || "ru";
}

export function setLang(code) {
  current = LANGS.includes(code) ? code : "ru";
  try { localStorage.setItem("sd-lang", current); } catch (e) {}
  document.documentElement.lang = current;
}
