/* =========================================================================
   ЯЗЫКИ: RU / EN / HY. Строки интерфейса — здесь, контент — в data.js.
   Язык: сохранённый выбор → язык Telegram → язык браузера → русский.
   ========================================================================= */

export const LANGS = ["ru", "en", "hy"];

export const UI = {
  hint:        { ru: "Листайте вниз — приземляемся", en: "Scroll down to land", hy: "Թերթեք ներքև՝ իջնում ենք" },
  skip:        { ru: "К записи", en: "Book now", hy: "Գրանցում" },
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
  bookTitle:   { ru: "Запись на прыжок", en: "Book your jump", hy: "Գրանցում ցատկի համար" },
  fPeople:     { ru: "Сколько человек", en: "People", hy: "Մարդկանց քանակ" },
  fDate:       { ru: "Желаемая дата", en: "Preferred date", hy: "Ցանկալի ամսաթիվ" },
  fName:       { ru: "Имя", en: "Name", hy: "Անուն" },
  fComment:    { ru: "Комментарий", en: "Comment", hy: "Մեկնաբանություն" },
  fCommentPh:  { ru: "Например: хочу прыгнуть с другом", en: "E.g. I want to jump with a friend", hy: "Օրինակ՝ ուզում եմ ցատկել ընկերոջ հետ" },
  preview:     { ru: "Сообщение", en: "Message", hy: "Հաղորդագրություն" },
  sendWa:      { ru: "Отправить в WhatsApp", en: "Send via WhatsApp", hy: "Ուղարկել WhatsApp-ով" },
  sendTg:      { ru: "Написать в Telegram", en: "Message on Telegram", hy: "Գրել Telegram-ով" },
  call:        { ru: "Позвонить", en: "Call", hy: "Զանգահարել" },
  copied:      { ru: "Текст скопирован — вставьте, если не подставился", en: "Text copied — paste it if it didn't appear", hy: "Տեքստը պատճենվեց՝ տեղադրեք, եթե չհայտնվի" },
  where:       { ru: "Где мы", en: "Where we are", hy: "Որտեղ ենք" },
  openMap:     { ru: "Открыть на карте", en: "Open in Maps", hy: "Բացել քարտեզում" },
  faq:         { ru: "Вопросы", en: "FAQ", hy: "Հարցեր" },
  contacts:    { ru: "Контакты", en: "Contacts", hy: "Կապ" },
  channel:     { ru: "Telegram-канал", en: "Telegram channel", hy: "Telegram ալիք" },
  footer:      { ru: "Концепт Mini App для SkyDive Armenia · не официальное приложение",
                 en: "Mini App concept for SkyDive Armenia · not an official app",
                 hy: "Mini App-ի կոնցեպտ SkyDive Armenia-ի համար · ոչ պաշտոնական հավելված" },
  credit:      { ru: "Автор концепта", en: "Concept by", hy: "Կոնցեպտի հեղինակ" },
  msg: {
    hello:   { ru: "Здравствуйте! Хочу записаться на прыжок.", en: "Hello! I'd like to book a skydive.", hy: "Բարև Ձեզ։ Ցանկանում եմ գրանցվել ցատկի։" },
    people:  { ru: "Человек", en: "People", hy: "Մարդկանց քանակ" },
    date:    { ru: "Дата", en: "Date", hy: "Ամսաթիվ" },
    name:    { ru: "Имя", en: "Name", hy: "Անուն" },
    comment: { ru: "Комментарий", en: "Comment", hy: "Մեկնաբանություն" },
    source:  { ru: "(из Telegram Mini App)", en: "(sent from the Telegram Mini App)", hy: "(Telegram Mini App-ից)" },
    colon:   { ru: ": ", en: ": ", hy: "՝ " },
  },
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
