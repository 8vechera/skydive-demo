/* =========================================================================
   СЦЕНА: 3D-герой из Blender (готовые кадры) + пейзаж на SVG.
   Интерфейс: createScene2D(root) → { resize(W,H), render(p,t) }
     p — прогресс спуска 0…1, t — время в секундах (покачивание, облака, дрейф).

   ПЕЙЗАЖ (13.12, Антон: «каждый объект появляется отдельным слоем, перед состыковкой видна белая полоса»).
   Три слоя земли — Арарат, холмы, поле; у каждого ПОД рисунком продолжение земли (Араратская долина в полях,
   ближняя равнина), поэтому, как бы ни разъехались слои, между ними всегда земля, а не небо/дымка. Ближний слой
   закрывает продолжение дальнего. Каждый слой выезжает снизу своей кривой (LAND): «въезжает в кадр» при p = in
   и встаёт на место при p = at, тормозя к концу (x³); ближний — позже и быстрее (параллакс). Арарат виден с
   первого экрана (верхушка у нижнего края) и встаёт на место первым.

   ГЕРОЙ: кадры сняты одной камерой (blender/anim_build.py → tools/pack_frames.py), точка мира (0,0,0) у всех
   в одном пикселе холста frames.json.origin: в кадрах «в воздухе» это корень (≈ подошвы), «на земле» — земля под
   ногами. Её ставим на линию ног. Покачивание — поворот всего холста вокруг верха купола (CSS, без перерисовки).
   Кадры заранее раскодированы в ImageBitmap (иначе телефон распаковывал кадр при каждой смене — рывки) и
   уменьшены до нужного экрану размера. Набор hi (AVIF, чёткий на 3×) — по умолчанию; если AVIF не читается —
   lo (WebP, прежнее разрешение).
   ========================================================================= */

import { clamp, lerp, ease } from "./track.js?v=10";
import { T, remain } from "./timeline.js?v=10";
import { createHeroGL } from "./herogl.js?v=10";

const NS = "http://www.w3.org/2000/svg";
function D(cls, parent, html) {
  const e = document.createElement("div");
  e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
const f1 = n => Math.round(n * 10) / 10;           // короче строки в атрибутах

const COL = { navy: "#0A2540", brand: "#1E7BE6", coral: "#F26B55" };

/* Когда какой слой земли въезжает снизу (in — край экрана) и встаёт на место (at). Арарат с самого начала
   виден верхушкой: top0 — где его верх при p = 0 (доля высоты экрана). Поле встаёт ровно к касанию. */
const LAND = {
  ararat: { top0: 0.80, at: 0.30 },
  hills:  { in: 0.10, at: 0.52 },
  field:  { in: 0.24, at: T.touch },
};
const HERO_H = 0.56;   // доля высоты окна под героя с куполом (стартовый кадр)
const FEET0 = 0.68;    // линия ног при p = 0 (доля высоты окна); к касанию — 0.80
const R0 = 9.2;      // облака: «высота» в экранах, на которую они уплывают вверх за весь спуск (× d облака)

/* =========================================================================
   SVG-ЗАГОТОВКИ
   ========================================================================= */

/* Облака: 3 формы, низ подсвечен голубым (плоский «мультяшный» стиль). */
const CLOUD_DEFS = `
<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <symbol id="cl-1" viewBox="0 0 200 100">
    <g fill="#D5E9F8" transform="translate(0 6)"><circle cx="48" cy="64" r="28"/><circle cx="90" cy="46" r="38"/><circle cx="134" cy="56" r="30"/><circle cx="164" cy="70" r="20"/><rect x="40" y="62" width="128" height="28" rx="14"/></g>
    <g fill="#FFFFFF"><circle cx="48" cy="64" r="28"/><circle cx="90" cy="46" r="38"/><circle cx="134" cy="56" r="30"/><circle cx="164" cy="70" r="20"/><rect x="40" y="62" width="128" height="28" rx="14"/></g>
  </symbol>
  <symbol id="cl-2" viewBox="0 0 200 100">
    <g fill="#D5E9F8" transform="translate(0 6)"><circle cx="40" cy="70" r="20"/><circle cx="74" cy="54" r="30"/><circle cx="116" cy="40" r="34"/><circle cx="154" cy="62" r="26"/><rect x="30" y="64" width="146" height="26" rx="13"/></g>
    <g fill="#FFFFFF"><circle cx="40" cy="70" r="20"/><circle cx="74" cy="54" r="30"/><circle cx="116" cy="40" r="34"/><circle cx="154" cy="62" r="26"/><rect x="30" y="64" width="146" height="26" rx="13"/></g>
  </symbol>
  <symbol id="cl-3" viewBox="0 0 200 100">
    <g fill="#D5E9F8" transform="translate(0 5)"><circle cx="70" cy="64" r="24"/><circle cx="104" cy="52" r="30"/><circle cx="136" cy="66" r="20"/><rect x="52" y="66" width="100" height="22" rx="11"/></g>
    <g fill="#FFFFFF"><circle cx="70" cy="64" r="24"/><circle cx="104" cy="52" r="30"/><circle cx="136" cy="66" r="20"/><rect x="52" y="66" width="100" height="22" rx="11"/></g>
  </symbol>
</defs></svg>`;

/* Арарат: Масис (большой, справа) и Сис (малый, слева) — low-poly грани, снежные шапки; у подножия — дымка
   горизонта того же цвета, что верх долины под ним (гора «тонет» в дымке, без шва). */
const HAZE = "#CFE2F0";
const ARARAT_SVG = `
<svg viewBox="0 0 430 220" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
  <defs><linearGradient id="ararHaze" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="${HAZE}" stop-opacity="0"/><stop offset="1" stop-color="${HAZE}" stop-opacity=".95"/>
  </linearGradient></defs>
  <polygon points="10,220 118,104 112,220" fill="#A9C6E3"/>
  <polygon points="112,220 118,104 222,220" fill="#8EB0D4"/>
  <polygon points="118,104 80,170 112,220" fill="#9FBEDD"/>
  <polygon points="118,104 104,124 111,121 118,131 126,123 134,128" fill="#FFFFFF"/>
  <polygon points="118,104 126,123 134,128" fill="#E1EBF5"/>
  <polygon points="128,220 292,20 284,220" fill="#B1CCE7"/>
  <polygon points="284,220 292,20 470,220" fill="#92B3D6"/>
  <polygon points="292,20 238,128 284,220" fill="#A4C2E0"/>
  <polygon points="292,20 344,118 284,220" fill="#88AACF"/>
  <polygon points="292,20 256,84 268,78 280,94 292,82" fill="#FFFFFF"/>
  <polygon points="292,20 292,82 304,96 318,80 334,92" fill="#E1EBF5"/>
  <rect x="-40" y="150" width="510" height="71" fill="url(#ararHaze)"/>
</svg>`;

/* Холмы перед полем — ломаный хребет, грани двух тонов. */
function hillsSvg() {
  const ridge = [[0, 46], [36, 26], [84, 50], [140, 20], [196, 46], [248, 30], [306, 54], [362, 24], [404, 40], [430, 34]];
  let polys = "";
  const tones = ["#6F9CC8", "#5D8BBB", "#7AA6D0", "#6694C3"];
  for (let i = 0; i < ridge.length - 1; i++) {
    const [x0, y0] = ridge[i], [x1, y1] = ridge[i + 1];
    const mx = (x0 + x1) / 2;
    polys += `<polygon points="${x0},${y0} ${x1},${y1} ${mx},111" fill="${tones[i % 4]}"/>`;
    polys += `<polygon points="${x0},${y0} ${mx},111 ${x0},111" fill="${tones[(i + 1) % 4]}"/>`;
    polys += `<polygon points="${x1},${y1} ${x1},111 ${mx},111" fill="${tones[(i + 2) % 4]}"/>`;
  }
  return `<svg viewBox="0 0 430 110" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="hillTop" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient>
      <linearGradient id="hillFoot" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#B9D6DC" stop-opacity="0"/><stop offset="1" stop-color="#B9D6DC" stop-opacity=".55"/></linearGradient>
    </defs>
    <rect x="0" y="0" width="430" height="60" fill="url(#hillTop)"/>
    ${polys}
    <rect x="0" y="78" width="430" height="33" fill="url(#hillFoot)"/></svg>`;
}

/* Равнина в полях, видимая издалека: ряды лоскутов, ряды ниже — выше и шире (перспектива), межи сходятся к
   точке на горизонте. Без белых «дыр»: лоскуты стыкуются вплотную, под ними — сплошная заливка. */
function plainSvg(w, h, { base, tones, top, seed, r0, g }) {
  const rnd = rng(seed);
  const cx = w / 2, y0 = 18;                                   // точка схода межей — над верхним краем
  let s = `<rect width="${f1(w)}" height="${f1(h)}" fill="${base}"/>`;
  let y = 0, rh = r0;
  while (y < h) {
    const yb = Math.min(h + 1, y + rh), kx = (yb + y0) / (y + y0);
    let x = -w * 0.6 - rnd() * 40;
    while (x < w * 1.6) {
      const pw = (28 + rnd() * 70) * (0.6 + y / h * 1.4);
      const t = tones[Math.floor(rnd() * tones.length)];
      const xa = x, xb = x + pw;
      s += `<polygon points="${f1(xa)},${f1(y)} ${f1(xb)},${f1(y)} ${f1(cx + (xb - cx) * kx)},${f1(yb)} ${f1(cx + (xa - cx) * kx)},${f1(yb)}" fill="${t}"/>`;
      x = xb;
    }
    y = yb; rh *= g;
  }
  // дымка у верхнего края — переход от горизонта/подножия
  s += `<defs><linearGradient id="pl${seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}" stop-opacity=".95"/><stop offset="1" stop-color="${top}" stop-opacity="0"/></linearGradient></defs>
        <rect width="${f1(w)}" height="${f1(Math.min(h, 46))}" fill="url(#pl${seed})"/>`;
  return `<svg width="${f1(w)}" height="${f1(h)}" viewBox="0 0 ${f1(w)} ${f1(h)}" aria-hidden="true">${s}</svg>`;
}
const VALLEY = { base: "#BCD5E5", tones: ["#BCD5E5", "#B4CFE0", "#C3DAE8", "#B0CCDB", "#BAD4DF"], top: HAZE, seed: 5, r0: 5, g: 1.32 };
const MEADOW = { base: "#B9D6D9", tones: ["#B9D6D9", "#C1DCDC", "#B2D0D5", "#C6E0DD", "#AFCDD2"], top: "#C4DEE0", seed: 9, r0: 9, g: 1.28 };

/* Режим героя: "gl" (по умолчанию) или "2d" — из ?hero= или выбора в диагностике (localStorage). */
function heroMode() {
  let m = "";
  try { m = new URLSearchParams(location.search).get("hero") || localStorage.getItem("sd-hero") || ""; } catch (e) { /* нет хранилища */ }
  return m === "2d" ? "2d" : "gl";
}
function heroCanvas() {
  const cv = document.createElement("canvas");
  cv.className = "hero";
  cv.setAttribute("aria-hidden", "true");
  return cv;
}

/* Детерминированный «случай» — облака и лоскуты каждый раз на одних и тех же местах. */
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* Ангар клуба (13.12 Антон: «крыша дома куда-то делась»; 15.12: «почини наконец крышу») — домик с
   двускатной КРАСНОЙ крышей (её не спутать со стеной), белые стены, широкие ворота, пристройка с окном и своей
   крышей, флажок на коньке. Низ — на линии горизонта, (0,0) — середина низа. Всё внутри −62…−0 по высоте —
   запас поля сверху (fieldM) больше, ничего не обрезается. */
const ROOF = "#E2553F", ROOF_D = "#B7402F", WALL = "#F7FAFD", WALL_S = "#DCE7F2";
const HANGAR = `
  <polygon points="-46,0 -46,-26 46,-26 46,0" fill="${WALL}"/>
  <polygon points="46,0 46,-26 50,-24 50,0" fill="${WALL_S}"/>
  <polygon points="-54,-24 0,-50 54,-24 50,-21 0,-45 -50,-21" fill="${ROOF_D}"/>
  <polygon points="-54,-24 0,-50 54,-24 0,-47" fill="${ROOF}"/>
  <polygon points="-46,-26 0,-46 46,-26" fill="${ROOF}"/>
  <path d="M-38,-30 L0,-47 M38,-30 L0,-47" stroke="${ROOF_D}" stroke-width="1.2" opacity=".55"/>
  <polygon points="-50,-21 0,-45 50,-21 46,-26 0,-46 -46,-26" fill="${ROOF_D}" opacity=".35"/>
  <rect x="-24" y="-24" width="48" height="24" rx="1.5" fill="${COL.navy}"/>
  <path d="M-12,-24 V0 M0,-24 V0 M12,-24 V0" stroke="#2A4D73" stroke-width="1.6"/>
  <circle cx="0" cy="-34" r="4.2" fill="#8FC3EE" stroke="${COL.navy}" stroke-width="1.2"/>
  <polygon points="50,0 50,-17 70,-17 70,0" fill="${WALL}"/>
  <polygon points="48,-16 72,-16 72,-20 50,-20" fill="${ROOF}" stroke="${ROOF_D}" stroke-width="1"/>
  <rect x="55" y="-12" width="10" height="7" rx="1" fill="#8FC3EE" stroke="${COL.navy}" stroke-width="1"/>
  <path d="M0,-50 V-62" stroke="${COL.navy}" stroke-width="1.4" stroke-linecap="round"/>
  <polygon points="0,-62 11,-59 0,-56" fill="${COL.brand}"/>
  <path d="M-46,0 V-26 M46,-26 V0 M50,0 V-17 M70,-17 V0" stroke="${COL.navy}" stroke-width="1.5" stroke-linecap="round"/>
  <polygon points="-54,-24 0,-50 54,-24" fill="none" stroke="${COL.navy}" stroke-width="1.5" stroke-linejoin="round"/>
  <path d="M-56,0 H74" stroke="${COL.navy}" stroke-width="1.5" stroke-linecap="round" opacity=".5"/>`;

/* =========================================================================
   СЦЕНА
   ========================================================================= */
export function createScene2D(root) {
  root.classList.add("scene2d");
  root.insertAdjacentHTML("beforeend", CLOUD_DEFS);

  D("sky", root);
  D("glow", root);
  const cloudLayer = D("cloud-layer", root);
  const ararat = D("layer land", root);
  const hills = D("layer land", root);
  const field = D("layer land", root);
  /* Холст героя. 16.12 ночь (Антон: «всё равно мыло», на iPhone ×3 при верных размерах холста и кадра): по
     умолчанию рисуем через WebGL (js/herogl.js — почему, там в шапке); не вышло — обычный 2D-холст.
     Режим можно сменить в диагностике (5 нажатий на логотип) или ?hero=2d|gl. */
  let mode = heroMode(), glr = null, hctx = null, fellBack = "";
  let hero = heroCanvas();
  root.appendChild(hero);
  if (mode === "gl") {
    glr = createHeroGL(hero, why => fallback2D(why));
    if (!glr) { mode = "2d"; fellBack = "WebGL нет"; const cv = heroCanvas(); hero.replaceWith(cv); hero = cv; }
  }
  if (mode === "2d") hctx = hero.getContext("2d");

  /* --- Облака: мало и бледные (спокойное небо). y0 — где стоят на старте (доля экрана),
         d — как быстро уплывают вверх при спуске; к приземлению все уходят за верх экрана. --- */
  const rand = rng(11);
  const clouds = [];
  function addCloud(y0, d, xf, sc, opacity) {
    const el = document.createElementNS(NS, "svg");
    el.setAttribute("class", "cloud");
    el.setAttribute("viewBox", "0 0 200 100");
    const flip = rand() < 0.5 ? ' transform="translate(200 0) scale(-1 1)"' : "";
    el.innerHTML = `<use href="#cl-${1 + Math.floor(rand() * 3)}"${flip}/>`;
    el.style.opacity = opacity;
    cloudLayer.appendChild(el);
    clouds.push({ el, y0, d, xf, sc, shown: true, tf: "" });
  }
  // 15.12 Антон: «чтобы человек занимал больше места на экране, а не облака» → облака мельче и по краям
  addCloud(0.17, 0.05, 0.04, 0.55, 0.5);
  addCloud(0.40, 0.06, 0.92, 0.45, 0.42);
  addCloud(0.78, 0.11, 0.10, 0.6, 0.55);
  addCloud(1.25, 0.16, 0.80, 0.6, 0.6);

  /* =======================================================================
     КАДРЫ ГЕРОЯ
     ======================================================================= */
  let meta = null, set = "hi", k = 0.33, c = 1, pivot = [0, 0], DPR = 1, dprRaw = 0;
  let bm = [], drawn = -2, want = 0, loadGen = 0;
  let loadedC = 0, reloadTimer = 0;                 // под какой размер раскодированы кадры (c на момент загрузки)
  const offs = {};                                  // первый индекс каждой группы кадров

  // версия модуля (?v=N из import) — и к кадрам: имена файлов те же, а содержимое меняется (15.12 — новый купол),
  // без неё телефон мог бы взять старые кадры из кеша к новому frames.json
  const VER = new URL(import.meta.url).search;
  fetch("assets/hero/frames.json" + VER)
    .then(r => r.json())
    .then(m => {
      meta = m;
      let i = 1;
      for (const g of ["flare", "touch", "stand", "settle"]) { offs[g] = i; i += m.counts[g] || 0; }
      sizeHero();
      loadAll();
    })
    .catch(e => console.warn("frames.json:", e));

  function srcOf(i, s) { const S = meta.sets[s]; return S.dir + meta.frames[i].file + "." + S.ext + VER; }

  /* Кадр → готовая к рисованию картинка (ImageBitmap нужного экрану размера; где его нет — сама <img>). */
  function loadFrame(i, s, gen) {
    const img = new Image();
    img.decoding = "async";
    img.src = srcOf(i, s);
    const dec = img.decode ? img.decode()
      : new Promise((res, rej) => { img.onload = res; img.onerror = rej; });
    return dec.then(() => {
      if (gen !== loadGen) return null;
      const S = meta.sets[s], r = meta.frames[i][s], q = c / S.f;      // q — во сколько уменьшить под экран
      if (mode === "gl") {
        // уменьшаем сами на видеокарте (Ланцош) — ровно до размера, который нужен экрану
        try { return glr.upload(img, Math.max(1, Math.round(r[2] * q)), Math.max(1, Math.round(r[3] * q))); }
        catch (e) { fallback2D(e && e.message || e); return null; }
      }
      if (!window.createImageBitmap) return img;
      // 15.12 ночь: уменьшаем всегда, когда нужно (раньше при q ≥ 0.97 — нет, и холст досжимал кадр сам, с размытием)
      const opt = q < 0.999 ? { resizeWidth: Math.max(1, Math.round(r[2] * q)),
                               resizeHeight: Math.max(1, Math.round(r[3] * q)), resizeQuality: "high" } : undefined;
      return createImageBitmap(img, opt).then(b => shrink(b, opt), () => img);
    });
  }
  /* Браузер, не умеющий уменьшать при раскодировании (resizeWidth проигнорирован — бывает в старом Safari), отдаёт
     кадр в полном размере: 58 таких — ≈ 500 МБ, телефон может перезагрузить окно. Тогда уменьшаем сами на холсте. */
  function shrink(b, opt) {
    if (!opt || Math.abs(b.width - opt.resizeWidth) <= 1) return b;
    const cv = document.createElement("canvas");
    cv.width = opt.resizeWidth; cv.height = opt.resizeHeight;
    const x = cv.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(b, 0, 0, cv.width, cv.height);
    if (b.close) b.close();
    return cv;
  }

  /* Сначала стартовый кадр (его видно сразу; заодно проверка AVIF), потом остальные по 3 сразу — ближайшие к
     нужному сейчас кадру (на старте это просто по порядку; при открытии сразу на земле — с конца).
     keep — перераскодировать под больший размер (см. sizeHero): старые кадры остаются на экране, пока не готов
     новый, и закрываются по одному (память не удваивается). Начинаем с кадра, который виден сейчас. */
  function loadAll(keep) {
    const gen = ++loadGen, N = meta.frames.length;
    loadedC = c;
    if (!keep || bm.length !== N) bm = new Array(N).fill(null);
    drawn = -2;
    const asked = new Array(N).fill(false);
    let left = N;
    const put = (i, b) => {
      if (!b) return;
      if (gen !== loadGen) { release(b); return; }                  // устарел, пока раскодировался
      const old = bm[i];
      bm[i] = b;
      if (old && old !== b) release(old);
      if (i === drawn) drawn = -2;                                  // на холсте старый, мелкий — перерисовать
    };
    const pump = () => {
      if (gen !== loadGen || !left) return;
      let i = -1;
      for (let d = 0; d < N && i < 0; d++) {
        if (want + d < N && !asked[want + d]) i = want + d;
        else if (want - d >= 0 && !asked[want - d]) i = want - d;
      }
      asked[i] = true; left--;
      loadFrame(i, set, gen)
        .then(b => put(i, b), () => console.warn("кадр не загрузился:", srcOf(i, set)))
        .then(pump);
    };
    const first = keep ? Math.min(Math.max(want, 0), N - 1) : 0;
    asked[first] = true; left--;
    loadFrame(first, set, gen).then(b => {
      if (gen !== loadGen) { put(first, b); return; }
      put(first, b);
      pump(); pump(); pump();
    }, () => {
      if (gen !== loadGen) return;
      if (set === "hi" && !keep) { set = "lo"; loadedC = 0; sizeHero(); loadAll(); }   // AVIF не читается — набор WebP
      else { console.warn("герой: кадр не загрузился:", srcOf(first, set)); pump(); pump(); pump(); }
    });
  }

  // вернулись в приложение (Telegram был свёрнут) — нарисовать кадр заново, не полагаясь на то, что он сохранился
  document.addEventListener("visibilitychange", () => { if (!document.hidden) drawn = -2; });

  /* Освободить кадр: текстуру WebGL или ImageBitmap. */
  function release(b) {
    if (!b) return;
    if (b.gl) { if (glr) glr.free(b); }
    else if (b.close) b.close();
  }

  /* WebGL не справился (ошибка, нет памяти, потерян контекст) — новый 2D-холст и кадры заново. На холсте, у
     которого уже есть контекст WebGL, 2D получить нельзя, поэтому холст меняем целиком. */
  function fallback2D(why) {
    if (mode !== "gl") return;
    console.warn("герой: WebGL → 2D:", why);
    fellBack = String(why).slice(0, 80);
    const old = glr;
    mode = "2d"; glr = null;
    if (old) { for (const b of bm) if (b && b.gl) old.free(b); old.dispose(); }   // текстуры — сразу, не ждать сборщика
    const cv = heroCanvas();
    cv.style.cssText = hero.style.cssText;
    hero.replaceWith(cv); hero = cv;
    hctx = hero.getContext("2d");
    bm = []; loadedC = 0; drawn = -2; heroTf = "";
    if (meta) { sizeHero(); loadAll(); }
  }

  /* Кадр по прогрессу: до подсечки — «float», дальше группы по ключевым моментам T. */
  function frameIndex(p) {
    if (!meta || p < T.flare) return 0;
    const G = [["flare", T.flare, T.touch], ["touch", T.touch, T.stand], ["stand", T.stand, T.settle], ["settle", T.settle, 1]];
    for (let j = G.length - 1; j >= 0; j--) {
      const [g, p0, p1] = G[j], n = meta.counts[g] || 0;
      if (p < p0 || !n) continue;
      return offs[g] + Math.min(n - 1, Math.floor(n * (p - p0) / (p1 - p0)));
    }
    return 0;
  }

  /* Ближайший уже готовый кадр (пока грузятся — соседний, а не пустота). */
  function nearest(i) {
    if (bm[i]) return i;
    for (let d = 1; d < bm.length; d++) {
      if (bm[i - d]) return i - d;
      if (bm[i + d]) return i + d;
    }
    return -1;
  }
  function drawHero(i) {
    if (!meta) return;
    want = i;
    const j = nearest(i);
    if (j < 0 || j === drawn) return;
    const S = meta.sets[set], r = meta.frames[j][set], q = c / S.f, b = bm[j];
    // 15.12 ночь (Антон: «всё ещё размытая»): кадр ложится на холст пиксель в пиксель — целые координаты и без
    // масштаба. Раньше рисовали в дробный прямоугольник (1194 → 1194.4 px со сдвигом 0.07) — второе
    // пересэмплирование, кадр «плыл» на полпикселя
    const x = Math.round(r[0] * q), y = Math.round(r[1] * q), w = Math.round(r[2] * q), h = Math.round(r[3] * q);
    if (mode === "gl") {
      if (!b.gl) return;
      if (glr.lost()) { fallback2D("контекст WebGL потерян"); return; }
      glr.draw(b, x, y, w, h);
      drawn = j;
      return;
    }
    hctx.clearRect(0, 0, hero.width, hero.height);
    if (b.width === w && b.height === h) hctx.drawImage(b, x, y);
    else hctx.drawImage(b, x, y, w, h);
    drawn = j;
  }

  /* --- Размеры (пересчёт при повороте/ресайзе) --- */
  let W = 430, H = 932, u = 1;
  let araratH = 220, hillsH = 110, fieldM = 70, fieldH = 340, plainH = 466;
  let shadow = null, shadowOp = "", heroTf = "";

  function sizeHero() {
    if (!meta) return;
    // 12.12 Антон: «во весь экран» → купол стартового кадра от края до края; 15.12: «парашют меньше, человечка
    // больше» — купол в Blender ×0.64, кадр плотнее, и весь комплект — до 56% высоты окна (было 52%)
    // Верх купола — не выше низа шапки: в Telegram на весь экран над ней ещё строка состояния и кнопки Telegram
    // (шапка выше на их высоту), купол не должен уходить под них. Ширина — 92% (запас на покачивание).
    const [bx0, by0, bx1, by1] = meta.frames[0].box;
    const hdr = document.getElementById("brand");
    const topY = Math.max(H * 0.06, hdr ? hdr.getBoundingClientRect().height + 4 : 0);
    k = Math.min(W * 0.92 / (bx1 - bx0), H * (H / W < 1.95 ? 0.5 : HERO_H) / (by1 - by0),   // короткий экран (SE) — заголовку в конце нужно место
                 (H * FEET0 - topY) / (meta.origin[1] - by0));        // CSS px на пиксель холста hi
    dprRaw = window.devicePixelRatio || 1;
    const dpr = DPR = Math.min(dprRaw, 3);
    // пикселей холста canvas на пиксель hi: столько, сколько нужно экрану (430 pt × 3 → 0.95; 375 × 2 → 0.55).
    // Все 58 кадров держим раскодированными: 430×3 — ≈300 МБ, 393×3 — ≈255 МБ; на слабых Android (≤ 2 ГБ) — помельче.
    const weak = navigator.deviceMemory && navigator.deviceMemory <= 2;
    c = Math.min(meta.sets[set].f, k * dpr, weak ? 0.6 : 1);
    const cw = Math.round(meta.w * c), ch = Math.round(meta.h * c);
    const resized = hero.width !== cw || hero.height !== ch;
    if (resized) { hero.width = cw; hero.height = ch; }
    // CSS-размер — ровно «пиксель холста = k/c CSS px»: при c = k·dpr это 1 пиксель экрана (без растяжения)
    hero.style.width = (hero.width * k / c).toFixed(3) + "px";
    hero.style.height = (hero.height * k / c).toFixed(3) + "px";
    if (resized) {
      // 16.12 ночь — НАСТОЯЩАЯ причина «мыла» на iPhone (исходники WebKit, iOS 18): холст рождается 300×150 и
      // WebKit считает его «картинкой без масштаба» → слой рисуется в 1× (RenderLayerBacking::isUnscaledBitmapOnly).
      // Когда холст потом растёт до 1312×1476, проверка в contentChanged() перевёрнута (!= вместо ==) и слой так и
      // остаётся 1× — на экране с плотностью 3 ровно втрое мыльнее. Лечится двумя путями сразу: поле 1px у .hero
      // (условие «картинки без масштаба» никогда не выполняется) и пересоздание слоя: спрятать и показать
      // (WebKit bug 242847). У WebGL-холста этого нет вовсе — его буфер отдаётся экрану напрямую.
      hero.style.display = "none";
      void hero.offsetWidth;
      hero.style.display = "";
    }
    const top = meta.frames[0].top;                                  // верх купола стартового кадра — ось покачивания
    pivot = [top[0] * k, top[1] * k];
    // +1: у холста поле 1px (css .hero), ось поворота считается от края поля
    hero.style.transformOrigin = `${f1(pivot[0] + 1)}px ${f1(pivot[1] + 1)}px`;
    drawn = -2; heroTf = "";
    // 15.12 ночь (Антон: «пиксели видно глазом»): Telegram открывает Mini App в окне поменьше и разворачивает
    // на весь экран уже после старта, а WebView может сначала сообщить плотность 1 и лишь потом 3. Кадры к этому
    // времени раскодированы под старый размер — их растягивало (до ×3: «пиксели»; дом и горы — вектор, им всё равно).
    // Нужен размер больше раскодированного — раскодировать заново (через 250 мс тишины: разворот идёт анимацией).
    if (loadedC && c > loadedC * 1.02) {
      clearTimeout(reloadTimer);
      reloadTimer = setTimeout(() => { if (c > loadedC * 1.02) loadAll(true); }, 250);
    }
  }

  function buildLand() {
    const s = u;
    araratH = W * 220 / 430;
    hillsH = Math.max(W * 110 / 430, 90);
    plainH = Math.round(H * 0.5);
    ararat.style.width = hills.style.width = W + "px";
    ararat.style.height = araratH + plainH + "px";
    hills.style.height = hillsH + plainH + "px";
    ararat.innerHTML = `<div class="art" style="height:${f1(araratH)}px">${ARARAT_SVG}</div>${plainSvg(W, plainH, VALLEY)}`;
    hills.innerHTML = `<div class="art" style="height:${f1(hillsH)}px">${hillsSvg()}</div>${plainSvg(W, plainH, MEADOW)}`;

    // Поле: y = 0 — линия горизонта (верх поля); над ней запас fieldM под ангар и ветроуказатель.
    fieldM = Math.round(64 * s);
    fieldH = Math.round(H * 0.32 + 40);
    const M = fieldM, fh = fieldH, feet = H * 0.10, cx = W / 2;
    let tri = "";
    const tones = ["#C9E2D8", "#D2E8DF", "#C3DDD3", "#D8ECE4"];
    const step = W / 9;
    for (let i = 0; i < 9; i++) {
      const x0 = i * step, x1 = x0 + step, xm = x0 + step / 2, yb = H * 0.05;
      tri += `<polygon points="${f1(x0)},0 ${f1(x1)},0 ${f1(xm)},${f1(yb)}" fill="${tones[i % 4]}"/>`;
      tri += `<polygon points="${f1(x0)},0 ${f1(xm)},${f1(yb)} ${f1(x0)},${f1(yb)}" fill="${tones[(i + 1) % 4]}"/>`;
      tri += `<polygon points="${f1(x1)},0 ${f1(x1)},${f1(yb)} ${f1(xm)},${f1(yb)}" fill="${tones[(i + 2) % 4]}"/>`;
    }
    const hx = W * 0.16;                          // ангар — слева на горизонте
    const wx = W * 0.86;                          // ветроуказатель — справа на горизонте
    field.style.width = W + "px";
    field.style.height = fh + M + "px";
    field.innerHTML = `
    <svg width="${W}" height="${fh + M}" viewBox="0 ${-M} ${W} ${fh + M}" aria-hidden="true">
      <defs><linearGradient id="fieldG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#D3E9E0"/><stop offset=".55" stop-color="#E2F0F4"/><stop offset="1" stop-color="#EAF3FB"/>
      </linearGradient></defs>
      <rect x="0" y="0" width="${W}" height="${fh}" fill="url(#fieldG)"/>
      ${tri}
      <g transform="translate(${f1(hx)} 3) scale(${(0.9 * s).toFixed(3)})">${HANGAR}</g>
      <line x1="${f1(wx)}" y1="6" x2="${f1(wx)}" y2="${f1(6 - 58 * s)}" stroke="${COL.navy}" stroke-width="${f1(2.4 * s)}" stroke-linecap="round"/>
      <ellipse cx="${f1(cx)}" cy="${f1(feet + 3)}" rx="${f1(74 * s)}" ry="${f1(13 * s)}" fill="#FFFFFF" stroke="${COL.brand}" stroke-width="${f1(4 * s)}"/>
      <ellipse cx="${f1(cx)}" cy="${f1(feet + 3)}" rx="${f1(30 * s)}" ry="${f1(5.4 * s)}" fill="${COL.brand}"/>
    </svg>
    <div class="windsock" style="left:${f1(wx)}px;top:${f1(M + 6 - 58 * s)}px;width:${f1(38 * s)}px;height:${f1(16 * s)}px">
      <svg viewBox="0 0 38 16" aria-hidden="true"><g stroke="${COL.navy}" stroke-width="1.1" stroke-linejoin="round">
        <polygon points="0,1 13,2 13,14 0,15" fill="${COL.coral}"/>
        <polygon points="13,2 25,3 25,13 13,14" fill="#FFFFFF"/>
        <polygon points="25,3 37,4 37,12 25,13" fill="${COL.coral}"/>
      </g></svg>
    </div>
    <div class="spot" style="left:${f1(cx - 26 * s)}px;top:${f1(M + feet + 3 - 4.5 * s)}px;width:${f1(52 * s)}px;height:${f1(9 * s)}px"></div>`;
    shadow = field.querySelector(".spot");
    shadowOp = "";
    for (const L of [ararat, hills, field]) L._tf = undefined;
  }

  // шапка меняет высоту, когда Telegram сообщает отступы безопасной зоны (уже после старта) — пересчитать героя
  const hdrEl = document.getElementById("brand");
  let hdrH = 0;
  if (hdrEl && window.ResizeObserver) new ResizeObserver(() => {
    const h = Math.round(hdrEl.getBoundingClientRect().height);
    if (h !== hdrH) { hdrH = h; sizeHero(); }
  }).observe(hdrEl);

  function resize(w, h) {
    W = w; H = h;
    u = Math.min(W / 430, H / 860);
    buildLand();
    sizeHero();
  }

  /* Положение верха слоя земли: в своё место (yEnd) к p = at, тормозя (x³); до этого — ниже. */
  function landY(p, yEnd, yStart, pStart, at) {
    const x = clamp(1 - p / at), x0 = 1 - pStart / at;
    return yEnd + (yStart - yEnd) * Math.pow(x / x0, 3);
  }

  function render(p, t) {
    // плотность пикселей сменилась без события resize (WebView прикрепили к экрану, перенесли на другой монитор)
    if (meta && (window.devicePixelRatio || 1) !== dprRaw) sizeHero();
    const Yf = H * 0.80;                          // линия ног на земле
    const base = Yf - H * 0.10;                   // линия горизонта (верх поля) после приземления

    /* Облака уплывают вверх по мере спуска + медленно дрейфуют вбок */
    const x = remain(p);
    const climbed = R0 * H * (1 - x * x * x);
    for (const cl of clouds) {
      const y = cl.y0 * H - climbed * cl.d;
      const vis = y > -160 && y < H + 160;
      if (vis !== cl.shown) { cl.el.style.visibility = vis ? "visible" : "hidden"; cl.shown = vis; }
      if (!vis) continue;
      const s = cl.sc * u;
      const span = W + 260 * s;
      const cx = ((cl.xf * span + t * 4) % span) - 130 * s;
      const tf = `translate3d(${f1(cx - 100)}px,${f1(y - 50)}px,0) scale(${s.toFixed(3)})`;
      if (tf !== cl.tf) { cl.el.style.transform = tf; cl.tf = tf; }
    }

    /* Земля: Арарат (далеко) → холмы → поле; у каждого под рисунком продолжение земли */
    const A = LAND.ararat, Hl = LAND.hills, F = LAND.field;
    const araratTop = landY(p, base - 26 * u - araratH, H * A.top0, 0, A.at);
    const hillsTop = landY(p, base + 4 - hillsH, H + 2, Hl.in, Hl.at);
    const fieldTop = landY(p, base, H + 2, F.in, F.at);
    setLayer(ararat, araratTop);
    setLayer(hills, hillsTop);
    setLayer(field, fieldTop - fieldM);

    /* Герой */
    if (meta) {
      // покачивание и «дыхание» под куполом затихают к подсечке
      const calm = 1 - ease.inOut(clamp((p - 0.22) / (T.flare + 0.04 - 0.22)));
      const Ys = lerp(H * FEET0, Yf, ease.inOut(clamp(p / T.touch)));   // линия ног: от середины к земле
      const hx = W / 2 + calm * 7 * u * Math.sin(t * 0.37);
      const hy = Ys + calm * 4 * u * Math.sin(t * 0.8 + 0.6);
      const rot = calm * (2.2 * Math.sin(t * 0.95) + 0.6 * Math.sin(t * 1.9 + 1.3));
      const dx = hx - meta.origin[0] * k, dy = hy - meta.origin[1] * k;
      // сдвиг — по сетке пикселей экрана (дробный сдвиг = пересэмплирование всего холста = мыло); без поворота
      // (после подсечки) кадр на экране — точная копия холста
      const px = v => (Math.round(v * DPR) / DPR).toFixed(3);
      const tf = `translate3d(${px(dx)}px,${px(dy)}px,0)` + (Math.abs(rot) > 0.005 ? ` rotate(${rot.toFixed(2)}deg)` : "");
      if (tf !== heroTf) { hero.style.transform = tf; heroTf = tf; }
      drawHero(frameIndex(p));

      // тень на мишени — у самой земли
      const gap = fieldTop + H * 0.10 - hy;
      const op = (0.2 * clamp(1 - gap / (1.4 * meta.pxPerM * k))).toFixed(2);
      if (shadow && op !== shadowOp) { shadow.style.opacity = op; shadowOp = op; }
    }
  }

  /* Слой земли всегда в документе (прорисован один раз при загрузке), пока не нужен — ждёт сразу под краем
     экрана. Раньше прятали display:none — и при появлении телефон рисовал его заново посреди прокрутки (рывок). */
  function setLayer(el, y) {
    const tf = `translate3d(0,${f1(Math.min(y, H + 2))}px,0)`;
    if (tf !== el._tf) { el.style.transform = tf; el._tf = tf; }
  }

  /* Диагностика (5 нажатий на логотип, app.js): в каком разрешении телефон на самом деле рисует героя */
  function info() {
    const j = drawn >= 0 ? drawn : nearest(want), b = j >= 0 ? bm[j] : null;
    const r = meta && j >= 0 ? meta.frames[j][set] : null, q = meta ? c / meta.sets[set].f : 0;
    return {
      mode: mode + (glr ? " " + JSON.stringify(glr.info()) : "") + (fellBack ? " (запасной: " + fellBack + ")" : ""),
      set, dpr: dprRaw, view: [W, H], k: +k.toFixed(4), c: +c.toFixed(3), loadedC: +loadedC.toFixed(3),
      canvas: [hero.width, hero.height], cssW: hero.style.width,
      frame: j, bitmap: b ? [b.width, b.height] : null, need: r ? [Math.round(r[2] * q), Math.round(r[3] * q)] : null,
      ready: bm.filter(Boolean).length + "/" + bm.length,
    };
  }

  return { name: "2d", resize, render, info };
}
