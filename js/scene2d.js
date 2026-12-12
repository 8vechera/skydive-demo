/* =========================================================================
   СЦЕНА: 3D-герой из Blender (готовые кадры WebP) + параллакс-слои на SVG.
   Интерфейс: createScene2D(root) → { resize(W,H), render(p,t) }
     p — прогресс спуска 0…1 (один экран прокрутки), t — время в секундах (покачивание, облака).

   Земля: «оставшаяся высота» в пикселях R = R0·H·x³, x = 1 − p/T.touch. Каждый слой сдвинут вниз
   на R·d (d — близость: поле 1, холмы 0.3) → дальнее выезжает раньше и медленнее, ближнее — позже и
   быстрее, у самой земли движение затихает (подсечка). Арарат — своей кривой (ARARAT_UP), с самого начала.
   Герой: кадры сняты одной камерой (blender/anim_build.py → tools/pack_frames.py), точка мира (0,0,0)
   у всех в одном пикселе frames.json.origin: в кадрах «в воздухе» это корень (≈ подошвы), в кадрах
   «на земле» — земля под ногами. Ставим её на линию ног. Покачивание — поворот всего кадра вокруг
   верха купола (CSS-трансформация, без перерисовки).
   ========================================================================= */

import { clamp, lerp, ease } from "./track.js";
import { T, remain } from "./timeline.js";

const NS = "http://www.w3.org/2000/svg";
function D(cls, parent, html) {
  const e = document.createElement("div");
  e.className = cls;
  if (html) e.innerHTML = html;
  parent.appendChild(e);
  return e;
}
const f1 = n => Math.round(n * 10) / 10;           // короче строки в атрибутах

const COL = { navy: "#0A2540", brand: "#1E7BE6" };

/* Кадры героя по прогрессу: [с какого p, имя без номера, сколько кадров]. До T.flare — «float». */
const SEQ = [[T.flare, "flare", 6], [T.touch, "touch", 3], [T.stand, "stand", 6], [T.settle, "settle", 4]];
function frameName(p) {
  for (let i = SEQ.length - 1; i >= 0; i--) {
    const [p0, name, n] = SEQ[i];
    if (p < p0) continue;
    const p1 = i + 1 < SEQ.length ? SEQ[i + 1][0] : 1;
    return name + (1 + Math.min(n - 1, Math.floor(n * (p - p0) / (p1 - p0))));
  }
  return "float";
}

const R0 = 9.2;      // начальная «высота» в экранах: холмы показываются с p ≈ 0.3, поле — с p ≈ 0.45
const ARARAT_UP = 0.42;  // Арарат выезжает своей кривой: с первого движения прокрутки, к p ≈ 0.3 почти на месте
                         // (12.12 Антон: «чтобы гору было видно пораньше»; раньше — R·0.1, показывался с p ≈ 0.1)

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

/* Арарат: Масис (большой, справа) и Сис (малый, слева) — low-poly грани, снежные шапки. */
const ARARAT_SVG = `
<svg viewBox="0 0 430 220" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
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
</svg>`;

/* Холмы перед полем — ломаный хребет, грани двух тонов. */
function hillsSvg() {
  const ridge = [[0, 46], [36, 26], [84, 50], [140, 20], [196, 46], [248, 30], [306, 54], [362, 24], [404, 40], [430, 34]];
  let polys = "";
  const tones = ["#6F9CC8", "#5D8BBB", "#7AA6D0", "#6694C3"];
  for (let i = 0; i < ridge.length - 1; i++) {
    const [x0, y0] = ridge[i], [x1, y1] = ridge[i + 1];
    const mx = (x0 + x1) / 2;
    polys += `<polygon points="${x0},${y0} ${x1},${y1} ${mx},110" fill="${tones[i % 4]}"/>`;
    polys += `<polygon points="${x0},${y0} ${mx},110 ${x0},110" fill="${tones[(i + 1) % 4]}"/>`;
    polys += `<polygon points="${x1},${y1} ${x1},110 ${mx},110" fill="${tones[(i + 2) % 4]}"/>`;
  }
  return `<svg viewBox="0 0 430 110" preserveAspectRatio="none" aria-hidden="true">
    <rect x="0" y="0" width="430" height="60" fill="url(#hazeG)"/>
    <defs><linearGradient id="hazeG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".35"/></linearGradient></defs>
    ${polys}</svg>`;
}

/* Детерминированный «случай» — облака каждый раз на одних и тех же местах. */
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* =========================================================================
   СЦЕНА
   ========================================================================= */
export function createScene2D(root) {
  root.classList.add("scene2d");
  root.insertAdjacentHTML("beforeend", CLOUD_DEFS);

  D("sky", root);
  D("glow", root);
  const cloudLayer = D("cloud-layer", root);
  const haze = D("haze", root);
  const ararat = D("layer land", root, ARARAT_SVG);
  const hills = D("layer land", root, hillsSvg());
  const field = D("layer land", root);
  const hero = document.createElement("canvas");
  hero.className = "hero";
  hero.setAttribute("aria-hidden", "true");
  root.appendChild(hero);
  const hctx = hero.getContext("2d");

  /* --- Облака: мало и бледные (спокойное небо). y0 — где стоят на старте (доля экрана),
         d — как быстро уплывают вверх при спуске; к приземлению все уходят за верх экрана
         (чтобы не лезли под заголовок на земле). --- */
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
    clouds.push({ el, y0, d, xf, sc, shown: true });
  }
  addCloud(0.15, 0.05, 0.08, 0.75, 0.55);
  addCloud(0.36, 0.06, 0.86, 0.6, 0.45);
  addCloud(0.93, 0.12, 0.70, 1.05, 0.6);
  addCloud(1.25, 0.16, 0.18, 0.9, 0.65);

  /* --- Кадры героя --- */
  let meta = null, k = 0.33, drawn = "", pivot = [0, 0];
  const imgs = {}, ready = {};
  fetch("assets/hero/frames.json")
    .then(r => r.json())
    .then(m => {
      meta = m;
      sizeHero();
      const load = f => {
        const im = new Image();
        im.src = f.src;
        imgs[f.name] = im;
        const ok = () => { ready[f.name] = true; drawn = ""; };
        return (im.decode ? im.decode() : new Promise((res, rej) => { im.onload = res; im.onerror = rej; }))
          .then(ok, () => (im.complete && im.naturalWidth ? ok() : console.warn("кадр не загрузился:", f.src)));
      };
      // сначала стартовый кадр (его видно сразу), потом остальные
      load(m.frames[0]).then(() => m.frames.slice(1).forEach(load));
    })
    .catch(e => console.warn("frames.json:", e));

  /* Ближайший уже загруженный кадр (пока грузятся — показываем соседний, а не пустоту). */
  function pick(name) {
    if (ready[name]) return imgs[name];
    const names = meta.frames.map(f => f.name);
    const i = names.indexOf(name);
    for (let d = 1; d < names.length; d++) {
      if (ready[names[i - d]]) return imgs[names[i - d]];
      if (ready[names[i + d]]) return imgs[names[i + d]];
    }
    return null;
  }
  function drawHero(name) {
    if (!meta || name === drawn) return;
    const im = pick(name);
    if (!im) return;
    hctx.clearRect(0, 0, hero.width, hero.height);
    hctx.drawImage(im, 0, 0, hero.width, hero.height);
    drawn = ready[name] ? name : "";          // подменный кадр перерисуем, как только придёт нужный
  }

  /* --- Размеры (пересчёт при повороте/ресайзе) --- */
  let W = 430, H = 932, u = 1;
  let araratH = 220, hillsH = 110, hazeH = 300, shadow = null;

  function sizeHero() {
    if (!meta) return;
    // 12.12 Антон: «увеличим в 1.5 раза, во весь экран» → купол стартового кадра от края до края экрана
    // (430 px: ×1.43 к прежнему, 375 px: ×1.56); на низких/широких окнах — не выше 52% высоты
    const [bx0, by0, bx1, by1] = meta.frames[0].box;
    k = Math.min(W / (bx1 - bx0), H * 0.52 / (by1 - by0));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    hero.width = Math.min(meta.w, Math.round(meta.w * k * dpr));
    hero.height = Math.round(hero.width * meta.h / meta.w);
    hero.style.width = f1(meta.w * k) + "px";
    hero.style.height = f1(meta.h * k) + "px";
    const top = meta.frames[0].top;                 // верх купола стартового кадра — ось покачивания
    pivot = [top[0] * k, top[1] * k];
    hero.style.transformOrigin = `${f1(pivot[0])}px ${f1(pivot[1])}px`;
    drawn = "";
  }

  function buildField() {
    // Поле в пикселях экрана: верхний край = y 0, герой стоит на 0.10·H ниже края.
    const fh = Math.round(H * 0.32 + 40), feet = H * 0.10, cx = W / 2;
    const s = u;
    let tri = "";
    const tones = ["#C9E2D8", "#D2E8DF", "#C3DDD3", "#D8ECE4"];
    const step = W / 9;
    for (let i = 0; i < 9; i++) {
      const x0 = i * step, x1 = x0 + step, xm = x0 + step / 2, yb = H * 0.05;
      tri += `<polygon points="${f1(x0)},0 ${f1(x1)},0 ${f1(xm)},${f1(yb)}" fill="${tones[i % 4]}"/>`;
      tri += `<polygon points="${f1(x0)},0 ${f1(xm)},${f1(yb)} ${f1(x0)},${f1(yb)}" fill="${tones[(i + 1) % 4]}"/>`;
      tri += `<polygon points="${f1(x1)},0 ${f1(x1)},${f1(yb)} ${f1(xm)},${f1(yb)}" fill="${tones[(i + 2) % 4]}"/>`;
    }
    const hx = W * 0.13, hy = H * 0.028;          // ангар
    const wx = W * 0.85, wy = H * 0.075;          // ветроуказатель
    field.innerHTML = `
    <svg width="${W}" height="${fh}" viewBox="0 0 ${W} ${fh}" aria-hidden="true">
      <defs><linearGradient id="fieldG" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#D3E9E0"/><stop offset=".55" stop-color="#E2F0F4"/><stop offset="1" stop-color="#EAF3FB"/>
      </linearGradient></defs>
      <rect x="0" y="0" width="${W}" height="${fh}" fill="url(#fieldG)"/>
      ${tri}
      <g transform="translate(${f1(hx)} ${f1(hy)}) scale(${f1(s)})" stroke="${COL.navy}" stroke-width="1.6" stroke-linejoin="round">
        <polygon points="-34,0 34,0 34,-22 -34,-22" fill="#FFFFFF"/>
        <polygon points="-38,-22 38,-22 26,-36 -26,-36" fill="${COL.brand}"/>
        <rect x="-12" y="-16" width="24" height="16" fill="${COL.navy}" stroke="none"/>
      </g>
      <g transform="translate(${f1(wx)} ${f1(wy)}) scale(${f1(s)})">
        <line x1="0" y1="0" x2="0" y2="-62" stroke="${COL.navy}" stroke-width="2.4"/>
        <g class="sock" stroke="${COL.navy}" stroke-width="1.2" stroke-linejoin="round">
          <polygon points="0,-62 12,-61 12,-49 0,-48" fill="${COL.brand}"/>
          <polygon points="12,-61 24,-60 24,-50 12,-49" fill="#FFFFFF"/>
          <polygon points="24,-60 35,-59.5 35,-51.5 24,-50" fill="${COL.brand}"/>
        </g>
      </g>
      <ellipse cx="${f1(cx)}" cy="${f1(feet + 3)}" rx="${f1(74 * s)}" ry="${f1(13 * s)}" fill="#FFFFFF" stroke="${COL.brand}" stroke-width="${f1(4 * s)}"/>
      <ellipse cx="${f1(cx)}" cy="${f1(feet + 3)}" rx="${f1(30 * s)}" ry="${f1(5.4 * s)}" fill="${COL.brand}"/>
      <ellipse class="shadow" cx="${f1(cx)}" cy="${f1(feet + 3)}" rx="${f1(26 * s)}" ry="${f1(4.5 * s)}" fill="${COL.navy}" opacity="0"/>
    </svg>`;
    shadow = field.querySelector(".shadow");
  }

  function resize(w, h) {
    W = w; H = h;
    u = Math.min(W / 430, H / 860);
    araratH = W * 220 / 430; hillsH = Math.max(W * 110 / 430, 90); hazeH = H * 0.36;
    ararat.style.width = W + "px"; ararat.style.height = araratH + "px";
    hills.style.width = W + "px"; hills.style.height = hillsH + "px";
    haze.style.height = hazeH + "px";
    buildField();
    sizeHero();
  }

  function render(p, t) {
    const x = remain(p);
    const R = R0 * H * x * x * x;                 // сколько пикселей «осталось» до земли
    const Yf = H * 0.80;                          // линия ног на земле
    const base = Yf - H * 0.10;                   // верх поля после приземления

    /* Облака уплывают вверх по мере спуска + медленно дрейфуют вбок */
    const climbed = R0 * H - R;
    for (const c of clouds) {
      const y = c.y0 * H - climbed * c.d;
      const vis = y > -160 && y < H + 160;
      if (vis !== c.shown) { c.el.style.visibility = vis ? "visible" : "hidden"; c.shown = vis; }
      if (!vis) continue;
      const s = c.sc * u;
      const span = W + 260 * s;
      const cx = ((c.xf * span + t * 4) % span) - 130 * s;
      c.el.style.transform = `translate3d(${f1(cx - 100)}px,${f1(y - 50)}px,0) scale(${s.toFixed(3)})`;
    }

    /* Земля: Арарат (далеко), дымка горизонта, холмы, поле */
    const xa = clamp(1 - p / ARARAT_UP);
    const araratBottom = base - 26 * u + (H - (base - 26 * u - araratH) + 8) * xa * xa * xa;   // при p = 0 — сразу под краем
    const hillsBottom = base + 4 + R * 0.3;
    const fieldTop = base + R;
    setLayer(haze, araratBottom - hazeH * 0.8, araratBottom - hazeH * 0.8 < H);
    setLayer(ararat, araratBottom - araratH, araratBottom - araratH < H);
    setLayer(hills, hillsBottom - hillsH, hillsBottom - hillsH < H);
    setLayer(field, fieldTop, fieldTop < H);

    /* Герой */
    if (meta) {
      // покачивание и «дыхание» под куполом затихают к подсечке
      const calm = 1 - ease.inOut(clamp((p - 0.22) / (T.flare + 0.04 - 0.22)));
      const Ys = lerp(H * 0.62, Yf, ease.inOut(clamp(p / T.touch)));     // линия ног: от середины к земле
      const hx = W / 2 + calm * 7 * u * Math.sin(t * 0.37);
      const hy = Ys + calm * 4 * u * Math.sin(t * 0.8 + 0.6);
      const rot = calm * (2.2 * Math.sin(t * 0.95) + 0.6 * Math.sin(t * 1.9 + 1.3));
      const dx = hx - meta.origin[0] * k, dy = hy - meta.origin[1] * k;
      hero.style.transform = `translate3d(${f1(dx)}px,${f1(dy)}px,0) rotate(${rot.toFixed(2)}deg)`;
      drawHero(frameName(p));

      // тень на мишени — у самой земли
      const gap = fieldTop + H * 0.10 - hy;
      if (shadow) shadow.setAttribute("opacity", (0.2 * clamp(1 - gap / (1.4 * meta.pxPerM * k))).toFixed(3));
    }
  }

  function setLayer(el, y, vis) {
    el.style.display = vis ? "" : "none";
    if (vis) el.style.transform = `translate3d(0,${f1(y)}px,0)`;
  }

  return { name: "2d", resize, render };
}
