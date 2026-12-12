/* =========================================================================
   ЛОГИКА ПРИЛОЖЕНИЯ: Telegram, прокрутка → прогресс прыжка, HUD, разделы, запись.
   Содержимое — в data.js, строки интерфейса — в i18n.js, рисунок — в scene2d.js.
   ========================================================================= */

import { SITE } from "./data.js";
import { UI, t, detectLang, setLang, lang } from "./i18n.js";
import { clamp, band } from "./track.js";
import { phaseAt, T } from "./timeline.js";
import { createScene2D } from "./scene2d.js";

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
const LOCALE = { ru: "ru-RU", en: "en-GB", hy: "hy-AM" };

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
const K = reduced ? 0 : 1;                       // экранов прокрутки на весь спуск (12.12 Антон: «1 экран — человечек приземляется»)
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

let cur = reduced ? 1 : 0;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const st = scroller.scrollTop;
  const target = RANGE ? clamp(st / RANGE) : 1;
  const diff = target - cur;
  cur = Math.abs(diff) < 0.0004 ? target : cur + diff * 0.22;   // мягкий догон, без задержки на старте
  const over = Math.max(0, st - RANGE);                         // насколько ушли в разделы
  const q = cur;
  if (over < VH + 50) {
    scene.render(q, now / 1000);
    stage.style.visibility = "";
  } else stage.style.visibility = "hidden";                   // сцена за кадром — не рисуем
  stage.style.transform = over ? `translate3d(0,${-over}px,0)` : "";
  updateHud(q, over, cur);
}
let raf = requestAnimationFrame(frame);
document.addEventListener("visibilitychange", () => {
  cancelAnimationFrame(raf);
  if (!document.hidden) raf = requestAnimationFrame(frame);
});
window.addEventListener("resize", layout);
if (inTG) tg.onEvent("viewportChanged", e => { if (!e || e.isStateStable) layout(); });

/* =========================================================================
   HUD: подпись фазы, подсказка, «К записи» (альтиметр убран 12.12 — Антон)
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

function updateHud(p, over, s) {             // p — прогресс спуска, s — он же (раньше было «время прыжка»)
  const on = 1 - band(p, T.touch - 0.04, T.touch + 0.08, 5, 6); // подпись уходит при приземлении
  cap.style.opacity = cap.classList.contains("swap") ? "" : on.toFixed(3);
  const ph = phaseAt(p).id;
  if (ph !== shownPhase) { setCaption(ph, shownPhase === null); shownPhase = ph; }

  hint.style.opacity = (1 - clamp(s / 0.03)).toFixed(3);
  skip.classList.toggle("hide", p > 0.85 || over > 0);

  const h = band(p, 0.88, 0.985, 5, 6);
  heroEl.style.opacity = h.toFixed(3);
  heroEl.style.transform = `translateY(${((1 - h) * 14).toFixed(1)}px)`;
  heroEl.style.pointerEvents = h > 0.5 ? "" : "none";

  brand.classList.toggle("solid", over > VH * 0.55);
}

/* --- Переходы по кнопкам --- */
function scrollToId(id, smooth = true) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + scroller.scrollTop - brand.offsetHeight - 6;
  scroller.scrollTo({ top, behavior: smooth && !reduced ? "smooth" : "auto" });
}
skip.addEventListener("click", () => { haptic(); scrollToId("book"); });
document.addEventListener("click", e => {
  const go = e.target.closest("[data-go]");
  if (go) { haptic(); scrollToId(go.dataset.go); }
});
$("#replay").addEventListener("click", () => { haptic(); scroller.scrollTo({ top: 0, behavior: reduced ? "auto" : "smooth" }); });

/* =========================================================================
   РАЗДЕЛЫ (из data.js)
   ========================================================================= */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const demoTag = on => (SITE.showDemo && on ? `<span class="demo-tag">${esc(t(UI.demoTag))}</span>` : "");

function renderSections() {
  $("#demo-banner").hidden = !SITE.showDemo;

  $("#faq-list").innerHTML = SITE.faq.map(f => `
    <details><summary>${esc(t(f.q))}${demoTag(f.demo)}</summary><p>${esc(t(f.a))}</p></details>`).join("");

  $("#addr").textContent = t(SITE.address.text);
  $("#addr-note").textContent = t(SITE.address.note);
  $("#map-link").href = SITE.address.mapUrl;

  const c = SITE.contacts;
  let links = c.phones.map(ph => `<a href="tel:${ph.replace(/\s/g, "")}">${esc(ph)}<span>${esc(t(UI.call))}</span></a>`).join("");
  if (c.whatsapp) links += `<a href="https://wa.me/${c.whatsapp}" target="_blank" rel="noopener" data-ext>WhatsApp<span>+${esc(c.whatsapp)}</span></a>`;
  if (c.telegram) links += `<a href="https://t.me/${esc(c.telegram)}" data-tg>Telegram<span>@${esc(c.telegram)}</span></a>`;
  if (c.channel) links += `<a href="https://t.me/${esc(c.channel)}" data-tg>${esc(t(UI.channel))}<span>@${esc(c.channel)}</span></a>`;
  if (c.instagram) links += `<a href="https://instagram.com/${esc(c.instagram)}" target="_blank" rel="noopener" data-ext>Instagram<span>@${esc(c.instagram)}</span></a>`;
  $("#contact-list").innerHTML = links;

  $("#credit").innerHTML = SITE.credit
    ? `${esc(t(UI.credit))}: <a href="https://t.me/${esc(SITE.credit.replace("@", ""))}" data-tg>${esc(SITE.credit)}</a>` : "";

  renderForm();
}

/* Внешние ссылки внутри Telegram открываем его методами (иначе WebView может не открыть) */
document.addEventListener("click", e => {
  const a = e.target.closest("a[data-ext], a[data-tg]");
  if (!a || !inTG) return;
  e.preventDefault();
  if (a.hasAttribute("data-tg")) tg.openTelegramLink(a.href); else tg.openLink(a.href);
});

/* =========================================================================
   ЗАПИСЬ — без бэкенда: собираем сообщение и открываем WhatsApp / Telegram
   с готовым текстом (плюс копия в буфер на случай, если текст не подставится).
   ========================================================================= */
const form = { people: 1, date: "", name: "", comment: "" };   // 12.12: выбор программы убран (Антон)
const today = new Date();
$("#f-date").min = today.toISOString().slice(0, 10);

function renderForm() {
  $("#f-comment").placeholder = t(UI.fCommentPh);
  $("#send-tg").hidden = !SITE.contacts.telegram;
  $("#send-wa").hidden = !SITE.contacts.whatsapp;
  $("#call").href = "tel:" + SITE.contacts.phones[0].replace(/\s/g, "");
  updatePreview();
}

function message() {
  const m = UI.msg, sep = t(m.colon);
  const lines = [t(m.hello), "", `${t(m.people)}${sep}${form.people}`];
  if (form.date) {
    const d = new Date(form.date + "T12:00:00");
    lines.push(`${t(m.date)}${sep}${d.toLocaleDateString(LOCALE[lang()], { day: "numeric", month: "long", year: "numeric" })}`);
  }
  if (form.name.trim()) lines.push(`${t(m.name)}${sep}${form.name.trim()}`);
  if (form.comment.trim()) lines.push(`${t(m.comment)}${sep}${form.comment.trim()}`);
  lines.push("", t(m.source));
  return lines.join("\n");
}
function updatePreview() { $("#f-preview").textContent = message(); }

document.addEventListener("click", e => {
  const step = e.target.closest("[data-step]");
  if (step) { form.people = clamp(form.people + Number(step.dataset.step), 1, 10); $("#f-people").textContent = form.people; hapticSelect(); updatePreview(); }
});
$("#f-date").addEventListener("input", e => { form.date = e.target.value; updatePreview(); });
$("#f-name").addEventListener("input", e => { form.name = e.target.value; updatePreview(); });
$("#f-comment").addEventListener("input", e => { form.comment = e.target.value; updatePreview(); });

function copyText(text) {
  try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text).then(() => true, () => false); } catch (e) {}
  return Promise.resolve(false);
}
$("#send-wa").addEventListener("click", () => {
  haptic("medium");
  const text = message();
  const url = `https://wa.me/${SITE.contacts.whatsapp}?text=${encodeURIComponent(text)}`;
  copyText(text).then(ok => ok && toast(t(UI.copied)));
  if (inTG) tg.openLink(url); else window.open(url, "_blank", "noopener");
});
$("#send-tg").addEventListener("click", () => {
  haptic("medium");
  const text = message();
  const url = `https://t.me/${SITE.contacts.telegram}?text=${encodeURIComponent(text)}`;
  copyText(text).then(ok => ok && toast(t(UI.copied)));
  if (inTG) tg.openTelegramLink(url); else window.open(url, "_blank", "noopener");
});

let toastTimer = 0;
function toast(msg) {
  const el = $("#toast");
  el.textContent = msg; el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* =========================================================================
   ЯЗЫК: строки с data-i18n + разделы + подпись фазы
   ========================================================================= */
function applyLang() {
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(UI[el.dataset.i18n]); });
  document.querySelectorAll("#lang button").forEach(b => b.classList.toggle("on", b.dataset.lang === lang()));
  if (shownPhase) setCaption(shownPhase, true);
  renderSections();
}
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
// Глубокая ссылка: t.me/<бот>/<app>?startapp=book или #book — сразу к записи
const start = (inTG && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || location.hash.slice(1);
if (start === "book") requestAnimationFrame(() => scrollToId("book", false));
