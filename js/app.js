/* =========================================================================
   ЛОГИКА ПРИЛОЖЕНИЯ: Telegram, прокрутка → прогресс прыжка, HUD, разделы, карта.
   Содержимое — в data.js, строки интерфейса — в i18n.js, рисунок — в scene2d.js, карта — в map.js.
   ========================================================================= */

import { SITE } from "./data.js?v=9";
import { UI, t, detectLang, setLang, lang } from "./i18n.js?v=9";
import { clamp, band } from "./track.js?v=9";
import { phaseAt, T } from "./timeline.js?v=9";
import { createScene2D } from "./scene2d.js?v=9";
import { mountMap, warmMapLibre } from "./map.js?v=9";

const $ = s => document.querySelector(s);
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* --- Telegram Mini App --- */
const SKY_TOP = "#8CC5F0";
const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
const inTG = !!(tg && tg.initData);             // в обычном браузере SDK есть, но initData пустой
if (inTG) {
  tg.ready();
  tg.expand();
  // пока видна заставка — цвет лого, потом — цвет спокойного неба (= верх .sky в styles.css)
  try { tg.setHeaderColor("#39B5FB"); tg.setBackgroundColor(SKY_TOP); } catch (e) {}
  // иначе свайп вниз сворачивает Mini App вместо прокрутки (Bot API 7.7+)
  try { tg.disableVerticalSwipes && tg.disableVerticalSwipes(); } catch (e) {}
  // небо во весь экран — только на телефонах (Bot API 8.0+), на десктопе не трогаем окно
  try {
    if (tg.isVersionAtLeast && tg.isVersionAtLeast("8.0") && ["ios", "android"].includes(tg.platform)) tg.requestFullscreen();
  } catch (e) {}
}
const haptic = (k = "light") => { try { inTG && tg.HapticFeedback.impactOccurred(k); } catch (e) {} };
const hapticSelect = () => { try { inTG && tg.HapticFeedback.selectionChanged(); } catch (e) {} };

/* --- Заставка: после ухода убираем совсем, чтобы не ловила касания --- */
setTimeout(() => { try { inTG && tg.setHeaderColor(SKY_TOP); } catch (e) {} }, reduced ? 500 : 2600);
setTimeout(() => $("#splash").classList.add("done"), reduced ? 900 : 3100);

/* --- Язык --- */
setLang(detectLang(tg));

/* --- Сцена: 2D по умолчанию; ?scene=3d — когда появится 3D-модель --- */
const stage = $("#stage");
let scene = createScene2D(stage);
if (new URLSearchParams(location.search).get("scene") === "3d") {
  import("./scene3d.js")
    .then(m => { stage.innerHTML = ""; stage.className = ""; scene = m.createScene3D(stage); layout(); })
    .catch(() => console.info("3D-сцены пока нет — показываю 2D"));
}

/* =========================================================================
   ПРОКРУТКА → ПРОГРЕСС ПРЫЖКА
   #descent = K экранов спуска + 1 экран приземления. Пока листаем K экранов,
   p идёт 0→1. Дальше сцена (с землёй) уезжает вверх вместе с разделами.
   ========================================================================= */
const scroller = $("#scroll");
const descent = $("#descent");
const heroEl = $("#landing-hero");
const brand = $("#brand");
// экранов прокрутки на весь спуск (12.12 Антон: «1 экран — человечек приземляется»; 13.12: «ещё на 30% короче»)
const K = reduced ? 0 : 0.7;
let VH = 0, RANGE = 0;

function layout() {
  const oldRange = RANGE, st = scroller.scrollTop;
  VH = scroller.clientHeight;
  RANGE = Math.round(K * VH);
  descent.style.height = RANGE + VH + "px";
  heroEl.style.top = RANGE + brand.offsetHeight + 22 + "px";
  scene.resize(stage.clientWidth, stage.clientHeight);
  if (oldRange && oldRange !== RANGE) {           // сохранить место при повороте/смене высоты окна
    scroller.scrollTop = st < oldRange ? (st / oldRange) * RANGE : st - oldRange + RANGE;
  }
}

let cur = reduced ? 1 : 0, stageVis = "", stageTf = "";
function frame(now) {
  raf = requestAnimationFrame(frame);
  const st = scroller.scrollTop;
  hideHeader(st);
  const target = RANGE ? clamp(st / RANGE) : 1;
  const diff = target - cur;
  cur = Math.abs(diff) < 0.0004 ? target : cur + diff * 0.22;   // мягкий догон, без задержки на старте
  const over = Math.max(0, st - RANGE);                         // насколько ушли в разделы
  const q = cur;
  const vis = over < VH + 50 ? "" : "hidden";                   // сцена за кадром — не рисуем
  if (!vis) scene.render(q, now / 1000);
  if (vis !== stageVis) { stage.style.visibility = vis; stageVis = vis; }
  const tf = over ? `translate3d(0,${-over}px,0)` : "";
  if (tf !== stageTf) { stage.style.transform = tf; stageTf = tf; }   // стиль трогаем, только если поменялся
  updateHud(q, over, cur);
}
let raf = requestAnimationFrame(frame);
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(raf);
  if (!document.hidden) raf = requestAnimationFrame(frame);
});
window.addEventListener("resize", layout);
if (inTG) tg.onEvent("viewportChanged", e => { if (!e || e.isStateStable) layout(); });
// В полноэкранном Telegram шапка вырастает позже: SDK выставляет --tg-safe-area-inset-top /
// --tg-content-safe-area-inset-top уже после старта → иначе заголовок лендинга заезжает под шапку.
if ("ResizeObserver" in window) {
  let brandH = brand.offsetHeight;
  new ResizeObserver(() => {
    const h = brand.offsetHeight;
    if (h !== brandH) { brandH = h; layout(); }
  }).observe(brand, { box: "border-box" });   // растёт padding-top (safe area), а не содержимое — нужна внешняя рамка
}

/* --- Шапка «как у риэлтора» (15.12 ночь, Антон): листаем вниз — уезжает вверх, вверх — возвращается.
   Правило то же, что в catalog-kit (packages/core/src/react/hide-on-scroll.ts): у самого верха (64 px) видна
   всегда; пока не проехали 10 px в одну сторону от точки разворота — дрожь пальца, не в счёт; скачок больше
   экрана за кадр (переход по ссылке, поворот) — видимость не меняем, только переносим точку разворота.
   Положение зажато в [0, конец страницы]: «резинка» iOS у краёв не считается прокруткой вверх. --- */
const HIDE_TOP = 64, HIDE_TOL = 10;
let hs = { hidden: false, anchor: 0, last: 0 };
function nextHide(prev, y, jump) {
  if (y <= HIDE_TOP) return { hidden: false, anchor: y, last: y };
  if (Math.abs(y - prev.last) > jump) return { hidden: prev.hidden, anchor: y, last: y };
  if (prev.hidden) {
    if (y < prev.anchor - HIDE_TOL) return { hidden: false, anchor: y, last: y };
    return { hidden: true, anchor: Math.max(prev.anchor, y), last: y };
  }
  if (y > prev.anchor + HIDE_TOL) return { hidden: true, anchor: y, last: y };
  return { hidden: false, anchor: Math.min(prev.anchor, y), last: y };
}
function hideHeader(st) {
  if (st === hs.last) return;
  const y = Math.min(Math.max(st, 0), Math.max(0, scroller.scrollHeight - VH));
  const was = hs.hidden;
  hs = nextHide(hs, y, VH);
  if (hs.hidden !== was) brand.classList.toggle("is-hidden", hs.hidden);
}

/* =========================================================================
   HUD: подпись фазы, подсказка, «Записаться ↓» → контакты (альтиметр убран 12.12 — Антон)
   ========================================================================= */
const cap = $("#caption"), capT = $("#cap-title"), capS = $("#cap-sub");
const hint = $("#hint"), skip = $("#skip");
let shownPhase = null, swapTimer = 0;

function setCaption(id, instant) {
  const ph = UI.phase[id];
  clearTimeout(swapTimer);
  if (instant) { capT.textContent = t(ph.t); capS.textContent = t(ph.s); cap.classList.remove("swap"); return; }
  cap.classList.add("swap");
  swapTimer = setTimeout(() => { capT.textContent = t(ph.t); capS.textContent = t(ph.s); cap.classList.remove("swap"); }, 220);
}

/* Стиль пишем, только если значение поменялось (иначе браузер каждый кадр пересчитывает стили впустую). */
const last = new Map();
function css(el, prop, v) {
  const key = el.id + prop;
  if (last.get(key) !== v) { el.style[prop] = v; last.set(key, v); }
}

function updateHud(p, over, s) {             // p — прогресс спуска, s — он же (раньше было «время прыжка»)
  const on = 1 - band(p, T.touch - 0.04, T.touch + 0.08, 5, 6); // подпись уходит при приземлении
  css(cap, "opacity", cap.classList.contains("swap") ? "" : on.toFixed(2));
  const ph = phaseAt(p).id;
  if (ph !== shownPhase) { setCaption(ph, shownPhase === null); shownPhase = ph; }

  css(hint, "opacity", (1 - clamp(s / 0.03)).toFixed(2));
  skip.classList.toggle("hide", p > 0.85 || over > 0);

  const h = band(p, 0.88, 0.985, 5, 6);
  css(heroEl, "opacity", h.toFixed(3));
  css(heroEl, "transform", `translateY(${((1 - h) * 14).toFixed(1)}px)`);
  css(heroEl, "pointerEvents", h > 0.5 ? "" : "none");

  brand.classList.toggle("solid", over > VH * 0.55);
}

/* --- Переходы по кнопкам --- */
function scrollToId(id, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + scroller.scrollTop - brand.offsetHeight - 6;
  scroller.scrollTo({ top, behavior: smooth && !reduced ? "smooth" : "auto" });
}
// 15.12: раздела «Запись» больше нет — записываются через контакты
skip.addEventListener("click", () => { haptic(); scrollToId("contacts"); });
document.addEventListener("click", e => {
  const go = e.target.closest("[data-go]");
  if (go) { haptic(); scrollToId(go.dataset.go); }
});
$("#replay").addEventListener("click", () => { haptic(); scroller.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); });

/* =========================================================================
   РАЗДЕЛЫ (из data.js): где мы → контакты → вопросы
   ========================================================================= */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const demoTag = on => (SITE.showDemo && on ? `<span class="demo-tag">${esc(t(UI.demoTag))}</span>` : "");

// значки контактов (24×24, цвет — currentColor)
const ICON = {
  phone: `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6.62 10.79a15.1 15.1 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1C10.61 21 3 13.39 3 4c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02z"/></svg>`,
  wa: `<svg viewBox="0 0 24 24"><path d="M12 3.2a8.8 8.8 0 0 0-7.55 13.3L3.2 20.8l4.4-1.2A8.8 8.8 0 1 0 12 3.2z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path fill="currentColor" transform="translate(6.9 6.9) scale(.425)" d="M6.62 10.79a15.1 15.1 0 0 0 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1C10.61 21 3 13.39 3 4c0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02z"/></svg>`,
  ig: `<svg viewBox="0 0 24 24"><rect x="3.6" y="3.6" width="16.8" height="16.8" rx="5" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3.9" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="17.1" cy="6.9" r="1.15" fill="currentColor"/></svg>`,
  chev: `<svg class="c-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6.5L15 12l-5.5 5.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  close: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"/></svg>`,
};

/* --- Где мы: адрес + маршрут (Google Maps: от «где я сейчас» до точки; Яндекс — популярен в Армении) --- */
const ADDR = SITE.address;
const ROUTE = {
  google: `https://www.google.com/maps/dir/?api=1&destination=${ADDR.lat},${ADDR.lng}`,
  yandex: `https://yandex.ru/maps/?rtext=~${ADDR.lat},${ADDR.lng}&rtt=auto`,
};
function renderWhere(root = document) {
  root.querySelectorAll(".addr-text").forEach(el => { el.textContent = t(ADDR.text); });
  root.querySelectorAll(".route-g").forEach(a => { a.href = ROUTE.google; });
  root.querySelectorAll(".route-y").forEach(a => { a.href = ROUTE.yandex; });
}

/* --- Контакты = запись: телефон (позвонить), WhatsApp, Instagram --- */
function renderContacts() {
  const c = SITE.contacts;
  const item = (cls, href, icon, title, sub, ext) => `
    <a class="contact ${cls}" href="${href}"${ext ? ' target="_blank" rel="noopener" data-ext' : ""}>
      <span class="c-ico" aria-hidden="true">${icon}</span>
      <span class="c-txt"><b>${title}</b><small>${sub}</small></span>${ICON.chev}
    </a>`;
  let html = "";
  if (c.phone) html += item("c-phone", "tel:" + c.phone.replace(/\s/g, ""), ICON.phone, esc(c.phone), esc(t(UI.call)));
  if (c.whatsapp) html += item("c-wa", "https://wa.me/" + encodeURIComponent(c.whatsapp), ICON.wa, "WhatsApp", esc(t(UI.writeWa)), true);
  if (c.instagram) html += item("c-ig", "https://instagram.com/" + encodeURIComponent(c.instagram), ICON.ig, "Instagram", "@" + esc(c.instagram), true);
  $("#contact-list").innerHTML = html;
}

/* --- Вопросы: первые 3 видны, остальные — по «Смотреть ещё» (плавно), обратно — «Свернуть» --- */
const FAQ_FIRST = 3;
const faqMore = $("#faq-more"), faqBtn = $("#faq-toggle");
let faqOpen = false;

function renderFaq() {
  const item = f => `
    <details><summary>${esc(t(f.q))}${demoTag(f.demo)}</summary><p>${esc(t(f.a))}</p></details>`;
  $("#faq-list").innerHTML = SITE.faq.slice(0, FAQ_FIRST).map(item).join("");
  $("#faq-rest").innerHTML = SITE.faq.slice(FAQ_FIRST).map(item).join("");
  faqBtn.hidden = SITE.faq.length <= FAQ_FIRST;
  faqLabel();
}
function faqLabel() {
  $("#faq-toggle-text").textContent = faqOpen ? t(UI.faqLess) : `${t(UI.faqMore)} (${SITE.faq.length - FAQ_FIRST})`;
  faqBtn.setAttribute("aria-expanded", String(faqOpen));
}
faqBtn.addEventListener("click", () => {
  haptic();
  faqOpen = !faqOpen;
  faqMore.inert = !faqOpen;
  faqMore.classList.toggle("open", faqOpen);
  if (faqOpen) {
    const h = faqMore.firstElementChild.offsetHeight;
    faqMore.style.height = "0px";
    void faqMore.offsetHeight;                     // зафиксировать старт перехода
    faqMore.style.height = reduced ? "auto" : h + "px";
  } else {
    faqMore.style.height = faqMore.offsetHeight + "px";
    void faqMore.offsetHeight;
    faqMore.style.height = "0px";
    // верх «Вопросов» ушёл под шапку — плавно вернуть к нему (иначе страница укоротится рывком)
    if ($("#faq").getBoundingClientRect().top < brand.offsetHeight) scrollToId("faq");
  }
  faqLabel();
});
// раскрыто — высота «auto»: открытый внутри вопрос не обрежется
faqMore.addEventListener("transitionend", e => {
  if (e.target === faqMore && e.propertyName === "height" && faqOpen) faqMore.style.height = "auto";
});

function renderSections() {
  $("#demo-banner").hidden = !SITE.showDemo;
  renderWhere();
  renderContacts();
  renderFaq();
  $("#credit").innerHTML = SITE.credit
    ? `${esc(t(UI.credit))}: <a href="https://t.me/${esc(SITE.credit.replace("@", ""))}" data-tg>${esc(SITE.credit)}</a>` : "";
}

/* Внешние ссылки внутри Telegram открываем его методами (иначе WebView может не открыть) */
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-ext], a[data-tg], a.contact");
  if (!a) return;
  haptic();
  if (!inTG || a.matches(".contact[href^='tel:']")) return;
  e.preventDefault();
  if (a.hasAttribute("data-tg")) tg.openTelegramLink(a.href); else tg.openLink(a.href);
});

/* =========================================================================
   КАРТА «Где мы» (js/map.js): маленькая — неподвижная, по нажатию — на весь экран
   ========================================================================= */
const mapBox = $("#map-box");
/* Кадр: на любой ширине один и тот же кусок местности — слева край Еревана (Нор-Норк), Джрвеж, справа Вохчаберд.
   Масштаб подобран на экране 430 px (маленькая карта 382 px — 11.6, весь экран — 11.5) и пересчитывается по ширине.
   Точка — правее центра, но так, чтобы подпись метки (≈150 px вправо от точки) не обрезалась. */
function mapView(el, baseW, baseZoom, maxShift, fy) {
  const w = el.clientWidth || baseW;
  return { zoom: baseZoom + Math.log2(w / baseW), shift: [Math.max(0, Math.min(maxShift, (w / 2 - 152) / w)), fy] };
}
const mapLabels = () => ({
  title: t(UI.mapTitle), sources: t(UI.mapSources), zoomIn: t(UI.zoomIn), zoomOut: t(UI.zoomOut), pin: "SkyDive Armenia",
});
let mini = null, miniStarted = false;

function mapUnavailable(err) {
  console.info("Карта недоступна:", (err && err.message) || err);
  if (mini) { try { mini.remove(); } catch (e) {} mini = null; }
  mapBox.hidden = true;                            // адрес и «Маршрут» остаются
}

function startMiniMap() {
  if (miniStarted) return;
  miniStarted = true;
  const el = $("#map-mini");
  mountMap(el, { ...mapView(el, 382, 11.6, 0.1, 0.12), lat: ADDR.lat, lng: ADDR.lng, lang: lang(), interactive: false, labels: mapLabels() })
    .then(m => { mini = m; return m.ready; })
    .then(() => mapBox.classList.add("ready"))
    .catch(mapUnavailable);
}

/* Лениво и только ПОСЛЕ приземления: «Где мы» у экрана (±150 px) И пользователь уже ушёл в разделы
   (scrollTop > RANGE + 0.3·VH). Иначе разбор MapLibre, стиль и WebGL ложатся на анимацию посадки
   (замер 15.12, процессор ×4 медленнее: шесть длинных кадров, до 520 мс). Пока грузится — заглушка в карточке. */
let whereNear = false;
const pastLanding = () => scroller.scrollTop > RANGE + 0.3 * VH;
function maybeStartMap() {
  if (miniStarted || !whereNear || !pastLanding()) return;
  scroller.removeEventListener("scroll", maybeStartMap);
  if ("requestIdleCallback" in window) requestIdleCallback(startMiniMap, { timeout: 700 });
  else setTimeout(startMiniMap, 80);
}
new IntersectionObserver(entries => {
  whereNear = entries.some(e => e.isIntersecting);
  maybeStartMap();
}, { root: scroller, rootMargin: "150px 0px 150px 0px" }).observe($("#where"));
scroller.addEventListener("scroll", maybeStartMap, { passive: true });
// Прогрев: через 6 с после старта и только когда страницу 1.2 с не листали (спуск/посадка не идут) —
// в простое скачать байты в кеш (без разбора), чтобы карта потом открылась быстро
let lastScrollAt = 0;
scroller.addEventListener("scroll", () => { lastScrollAt = performance.now(); }, { passive: true });
function warmWhenCalm() {
  if (performance.now() - lastScrollAt < 1200) { setTimeout(warmWhenCalm, 800); return; }
  if ("requestIdleCallback" in window) requestIdleCallback(warmMapLibre, { timeout: 4000 });
  else warmMapLibre();
}
setTimeout(warmWhenCalm, 6000);

/* --- Карта на весь экран: двигается и масштабируется; закрыть — крестик, Esc, «Назад» Telegram --- */
let full = null;

function onFullKey(e) { if (e.key === "Escape") closeFullMap(); }
function onTgBack() { closeFullMap(); }

function openFullMap() {
  if (full) return;
  haptic();
  if (!miniStarted) startMiniMap();
  const el = document.createElement("div");
  el.className = "map-full";
  el.setAttribute("role", "dialog");
  el.setAttribute("aria-modal", "true");
  el.setAttribute("aria-label", t(UI.mapTitle));
  el.innerHTML = `
    <div class="map-full-canvas"></div>
    <button class="map-close" type="button" aria-label="${esc(t(UI.mapClose))}">${ICON.close}</button>
    <div class="map-sheet card"></div>`;
  const body = $("#where-body").cloneNode(true);    // адрес + «Маршрут» — те же, что под маленькой картой
  body.removeAttribute("id");
  el.querySelector(".map-sheet").append(body);
  el.querySelector(".map-close").addEventListener("click", () => { haptic(); closeFullMap(); });
  document.body.append(el);
  const sheetH = el.querySelector(".map-sheet").offsetHeight;
  el.style.setProperty("--sheet-h", sheetH + "px");
  requestAnimationFrame(() => el.classList.add("open"));

  const state = { el, ctrl: null };
  full = state;
  document.addEventListener("keydown", onFullKey);
  try { if (inTG) { tg.BackButton.onClick(onTgBack); tg.BackButton.show(); } } catch (e) {}
  el.querySelector(".map-close").focus({ preventScroll: true });

  const canvas = el.querySelector(".map-full-canvas");
  mountMap(canvas, {
    ...mapView(canvas, 430, 11.5, 0.08, 0), lat: ADDR.lat, lng: ADDR.lng, lang: lang(), interactive: true, labels: mapLabels(),
    padding: { top: 0, left: 0, right: 0, bottom: sheetH + 12 },   // точка — по центру видимой части, над карточкой
  })
    .then(m => {
      if (full !== state) { m.remove(); return null; }   // успели закрыть, пока грузилась
      state.ctrl = m;
      return m.ready.then(() => el.classList.add("ready"));
    })
    .catch(err => { console.info("Полноэкранная карта недоступна:", (err && err.message) || err); if (full === state) closeFullMap(); });
}

function closeFullMap() {
  if (!full) return;
  const { el, ctrl } = full;
  full = null;
  document.removeEventListener("keydown", onFullKey);
  try { if (inTG) { tg.BackButton.offClick(onTgBack); tg.BackButton.hide(); } } catch (e) {}
  el.classList.remove("open");
  setTimeout(() => { if (ctrl) ctrl.remove(); el.remove(); }, reduced ? 0 : 260);
  $("#map-open").focus({ preventScroll: true });
}
$("#map-open").addEventListener("click", openFullMap);

/* =========================================================================
   ЯЗЫК: строки с data-i18n + разделы + подпись фазы + подписи на карте
   ========================================================================= */
function applyLang() {
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(UI[el.dataset.i18n]); });
  document.querySelectorAll("#lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === lang()));
  if (shownPhase) setCaption(shownPhase, true);
  renderSections();
  if (mini) mini.setLang(lang());
}
/* --- Скрытая диагностика: 5 нажатий на логотип за 2 с → в каком разрешении рисуется герой (для проверки на
   телефоне в Telegram; 15.12 ночь — искали «пиксели»). Ещё 5 нажатий — спрятать. --- */
let diagTaps = [], diagEl = null, diagTimer = 0;
$("#brand .brand-logo").addEventListener("click", () => {
  const now = performance.now();
  diagTaps = diagTaps.filter(x => now - x < 2000).concat(now);
  if (diagTaps.length < 5) return;
  diagTaps = [];
  if (diagEl) { clearInterval(diagTimer); diagEl.remove(); diagEl = null; return; }
  diagEl = document.createElement("div");
  diagEl.style.cssText = "position:fixed;z-index:60;left:8px;right:8px;bottom:calc(80px + var(--safe-bottom));" +
    "padding:10px 12px;border-radius:12px;background:rgba(10,37,64,.88);color:#fff;font:600 12px/1.45 ui-monospace,monospace";
  const pre = document.createElement("pre");
  pre.style.cssText = "margin:0;white-space:pre-wrap;font:inherit";
  // 16.12 ночь: способ рисовать героя (WebGL / обычный холст) — переключить и сравнить на телефоне; тест чёткости
  const row = document.createElement("div");
  row.style.cssText = "display:flex;gap:8px;margin-top:8px;flex-wrap:wrap";
  const cur = (() => { try { return localStorage.getItem("sd-hero") || "gl"; } catch (e) { return "gl"; } })();
  const btn = (label, fn, on) => {
    const b = document.createElement("button");
    b.type = "button"; b.textContent = label;
    b.style.cssText = "font:700 13px system-ui,sans-serif;padding:8px 12px;border-radius:9px;border:0;" +
      (on ? "background:#fff;color:#0A2540" : "background:rgba(255,255,255,.18);color:#fff");
    b.addEventListener("click", fn);
    row.append(b);
  };
  const setMode = m => { try { localStorage.setItem("sd-hero", m); } catch (e) { /* нет хранилища */ } location.reload(); };
  btn("Герой: WebGL", () => setMode("gl"), cur !== "2d");
  btn("Герой: 2D", () => setMode("2d"), cur === "2d");
  btn("Тест чёткости", () => { location.href = "sharp.html" + location.hash; });
  diagEl.append(pre, row);
  document.body.append(diagEl);
  const upd = () => {
    const s = scene.info ? scene.info() : {};
    pre.textContent = Object.entries(s).map(([k, v]) => k + ": " + (typeof v === "string" ? v : JSON.stringify(v))).join("\n") +
      "\nTelegram: " + (inTG ? tg.platform + " " + tg.version + (tg.isFullscreen ? " fullscreen" : "") : "нет") +
      "\n" + navigator.userAgent.slice(0, 120);
  };
  upd(); diagTimer = setInterval(upd, 500);
});

$("#lang").addEventListener("click", e => {
  const b = e.target.closest("[data-lang]");
  if (!b || b.dataset.lang === lang()) return;
  hapticSelect();
  setLang(b.dataset.lang);
  applyLang();
});

/* --- Старт --- */
applyLang();
layout();
// Глубокая ссылка: t.me/<бот>/<app>?startapp=book или #book — сразу к записи (= контакты); можно и #where / #faq
const start = (inTG && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || location.hash.slice(1);
const deep = start === "book" ? "contacts" : start;
if (["contacts", "where", "faq"].includes(deep)) requestAnimationFrame(() => scrollToId(deep, false));
