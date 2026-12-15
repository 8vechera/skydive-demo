/* =========================================================================
   КАРТА «Где мы» (15.12): MapLibre GL JS v6 с CDN + подложка OpenFreeMap — векторные тайлы
   OpenMapTiles по данным OpenStreetMap, бесплатно и без ключа.
   Идея перенесена из риелторского приложения (catalog-kit/apps/tbilisi/src/features/map/):
   стиль Positron → палитра приложения (бело-голубая) + подписи на языке интерфейса.
   Библиотеку (≈1.1 МБ + воркер) грузим ЛЕНИВО: app.js зовёт mountMap, когда раздел «Где мы»
   подошёл к экрану и спуск уже закончился, — заставке и прыжку она не мешает.
   ========================================================================= */

// v6 — только ES-модули (UMD-сборки нет); воркер библиотека находит сама по import.meta.url
const ML_VER = "6.21.0";
const ML_URL = `https://cdn.jsdelivr.net/npm/maplibre-gl@${ML_VER}/dist/`;
const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
// Подпись источников — как в TileJSON OpenFreeMap (одинаковые строки MapLibre показывает один раз).
// Задана явно, чтобы не пропала при частично загруженном стиле: лицензия OSM / OpenMapTiles требует подписи.
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank">OpenFreeMap</a> <a href="https://www.openmaptiles.org/" target="_blank">&copy; OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright" target="_blank">OpenStreetMap</a>';
const LOAD_TIMEOUT = 20000;     // библиотека или стиль не пришли за это время — считаем, что карты нет

/* --- Подписи: на языке интерфейса; запасные — латиница (для ru/en) и местное name (по-армянски) --- */
const NAME_FIELDS = {
  ru: ["name:ru", "name:latin", "name"],
  en: ["name:en", "name_en", "name:latin", "name"],
  hy: ["name:hy", "name"],
};
const labelField = lang => ["coalesce", ...(NAME_FIELDS[lang] || NAME_FIELDS.ru).map(f => ["get", f])];
// подпись из названия, а не номер дороги (`ref` у щитов трасс не трогаем)
const isNameLabel = field => JSON.stringify(field ?? null).includes('"name');

/* --- Палитра: серый Positron → бело-голубой, как разделы приложения (слои по id; нет слоя — пропуск) --- */
const PALETTE = {
  background: { "background-color": "#EFF5FA" },
  landuse_residential: { "fill-color": "#E4EDF6" },
  park: { "fill-color": "#DCEDE2" },
  landcover_wood: { "fill-color": "#D5E8DB" },
  water: { "fill-color": "#A9D6F7" },
  waterway: { "line-color": "#93C9EE" },
  building: { "fill-color": "#DAE5F0", "fill-outline-color": "#C9D8E8" },
  road_area_pier: { "fill-color": "#EFF5FA" },
  road_pier: { "line-color": "#EFF5FA" },
  highway_path: { "line-color": "#DCE6F0" },
  highway_minor: { "line-color": "#D3DFEC" },
  highway_major_casing: { "line-color": "#BCD0E6" },
  highway_major_inner: { "line-color": "#FFFFFF" },
  highway_major_subtle: { "line-color": "#CFDDEC" },
  highway_motorway_casing: { "line-color": "#A9C3E0" },
  highway_motorway_inner: { "line-color": "#FFFFFF" },
  highway_motorway_subtle: { "line-color": "#C6D7EA" },
  boundary_2: { "line-color": "#A9BDD3" },
  boundary_3: { "line-color": "#BCCCDD" },
  waterway_line_label: { "text-color": "#2F7DB6" },
  water_name_point_label: { "text-color": "#2F7DB6" },
  water_name_line_label: { "text-color": "#2F7DB6" },
  "highway-name-path": { "text-color": "#7C93AC" },
  "highway-name-minor": { "text-color": "#56708E" },
  "highway-name-major": { "text-color": "#56708E" },
  label_other: { "text-color": "#56708E" },
  label_village: { "text-color": "#24415F" },
  label_town: { "text-color": "#0A2540" },
  label_state: { "text-color": "#56708E" },
  label_city: { "text-color": "#0A2540" },
  label_city_capital: { "text-color": "#0A2540" },
};

function tuneStyle(style, lang) {
  const text = labelField(lang);
  const layers = style.layers.map(layer => {
    const patch = PALETTE[layer.id];
    let next = patch ? { ...layer, paint: { ...layer.paint, ...patch } } : layer;
    // щиты трасс: у дорог без номера ref_length = null → MapLibre сыплет предупреждениями в консоль;
    // «all» проверяет по порядку, поэтому сначала «есть ли номер»
    const f = next.filter;
    if (Array.isArray(f) && f[0] === "all" && JSON.stringify(f).includes('"ref_length"')) {
      next = { ...next, filter: ["all", ["has", "ref_length"], ...f.slice(1)] };
    }
    if (next.type === "symbol" && next.layout && isNameLabel(next.layout["text-field"])) {
      next = { ...next, layout: { ...next.layout, "text-field": text } };
    }
    return next;
  });
  return { ...style, layers };
}

/* --- Прогрев: только скачать файлы в кеш браузера (низкий приоритет), БЕЗ разбора и запуска — app.js зовёт
   в простое через несколько секунд после старта. Потом import() / <link> / стиль берут их из кеша
   (jsDelivr: immutable на год, стиль OpenFreeMap: сутки). fetch, а не <link rel=prefetch>: в iOS его нет. --- */
let warmed = false;
export function warmMapLibre() {
  if (warmed || libPromise) return;
  warmed = true;
  const get = url => fetch(url, { mode: "cors", credentials: "same-origin", priority: "low" })
    .then(r => r.blob()).catch(() => {});        // тело дочитать — иначе в кеш может не лечь; ошибки неважны
  // воркер MapLibre запрашивает с «?v=<версия>» — тот же адрес, иначе кеш не совпадёт
  // (адрес собран из ML_VER, а не строкой: замена «?v=N» при поднятии версии кеша его не заденет)
  [ML_URL + "maplibre-gl.mjs", `${ML_URL}maplibre-gl-worker.mjs?${"v"}=${ML_VER}`, ML_URL + "maplibre-gl.css", STYLE_URL].forEach(get);
}

/* --- Библиотека: один раз на страницу (и для маленькой карты, и для полноэкранной) --- */
let libPromise = null;
export function loadMapLibre() {
  if (!libPromise) {
    const load = (async () => {
      if (!("WebGL2RenderingContext" in window)) throw new Error("нет WebGL 2");
      const css = new Promise((ok, fail) => {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.crossOrigin = "anonymous";            // тот же режим, что у прогрева fetch → тот же кеш
        link.href = ML_URL + "maplibre-gl.css";
        link.onload = ok;
        link.onerror = () => fail(new Error("не загрузились стили MapLibre"));
        document.head.appendChild(link);
      });
      const [lib] = await Promise.all([import(ML_URL + "maplibre-gl.mjs"), css]);
      return lib;
    })();
    const timeout = new Promise((_, fail) => setTimeout(() => fail(new Error("MapLibre не загрузился")), LOAD_TIMEOUT));
    libPromise = Promise.race([load, timeout]);
  }
  return libPromise;
}

/* --- Метка: синяя капля с куполом-логотипом (символ #lg-mark из index.html) и названием --- */
function pinElement(label) {
  const el = document.createElement("div");
  el.className = "sd-pin";
  el.setAttribute("role", "img");
  el.setAttribute("aria-label", label);
  el.innerHTML = `
    <span class="sd-pin-pulse" aria-hidden="true"></span>
    <svg class="sd-pin-drop" viewBox="0 0 40 52" aria-hidden="true"><path d="M20 50.5S3.5 32.6 3.5 20a16.5 16.5 0 1 1 33 0c0 12.6-16.5 30.5-16.5 30.5z"/><circle cx="20" cy="20" r="12.5"/></svg>
    <svg class="sd-pin-logo" viewBox="66 25 162 138" aria-hidden="true"><use href="#lg-mark"/><use href="#lg-dot"/></svg>
    <span class="sd-pin-name" aria-hidden="true">SkyDive Armenia</span>`;
  return el;
}

/**
 * Карта в контейнере. Параметры: lat, lng, zoom, lang, interactive, labels {title, sources, zoomIn, zoomOut},
 * shift [fx, fy] — сдвинуть точку от центра на долю ширины/высоты (маленькой карте: место под подпись метки),
 * padding — отступы камеры (полноэкранной: снизу карточка с адресом).
 * Возвращает { map, ready, setLang, remove }; ready — обещание «первый кадр нарисован».
 * Бросает, если нет WebGL 2 / библиотека не загрузилась.
 */
export async function mountMap(container, o) {
  const lib = await loadMapLibre();
  // разбор библиотеки и создание карты (WebGL) — в разных задачах: не один длинный кадр, а два покороче
  await new Promise(r => ("requestIdleCallback" in window ? requestIdleCallback(r, { timeout: 300 }) : setTimeout(r, 16)));
  let lang = o.lang, styledLang = o.lang, styled = false;
  const map = new lib.Map({
    container,
    style: STYLE_URL,
    transformStyle: (_prev, next) => { styledLang = lang; return tuneStyle(next, lang); },
    center: [o.lng, o.lat],
    zoom: o.zoom,
    interactive: !!o.interactive,
    minZoom: 7,
    maxZoom: 18,
    maxPitch: 0,
    dragRotate: false,
    pitchWithRotate: false,
    touchPitch: false,
    renderWorldCopies: false,
    // маленькая карта — подпись источников всегда развёрнута (мелким шрифтом); большая — кнопка «i»
    attributionControl: { compact: !!o.interactive, customAttribution: ATTRIBUTION },
    locale: {
      "Map.Title": o.labels.title,
      "AttributionControl.ToggleAttribution": o.labels.sources,
      "NavigationControl.ZoomIn": o.labels.zoomIn,
      "NavigationControl.ZoomOut": o.labels.zoomOut,
    },
  });
  if (o.padding) map.setPadding(o.padding);
  if (o.shift) {
    const w = container.clientWidth, h = container.clientHeight;
    map.panBy([-o.shift[0] * w, -o.shift[1] * h], { animate: false });
  }
  if (o.interactive) {
    map.touchZoomRotate.disableRotation();       // только сдвиг и масштаб: повёрнутая карта путает
    map.keyboard.disableRotation();
    map.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
  }
  const marker = new lib.Marker({ element: pinElement(o.labels.pin), anchor: "bottom" })
    .setLngLat([o.lng, o.lat]).addTo(map);

  // подписи на другом языке — без перезагрузки стиля: меняем text-field у слоёв с названиями
  const applyLabels = () => {
    const expr = labelField(lang);
    for (const layer of map.getStyle().layers) {
      if (layer.type === "symbol" && layer.layout && isNameLabel(layer.layout["text-field"])) {
        map.setLayoutProperty(layer.id, "text-field", expr);
      }
    }
    styledLang = lang;
  };

  const ready = new Promise((ok, fail) => {
    const timer = setTimeout(() => (styled ? ok() : fail(new Error("стиль карты не загрузился"))), LOAD_TIMEOUT);
    map.on("style.load", () => {
      styled = true;
      if (styledLang !== lang) applyLabels();
    });
    map.once("load", () => { clearTimeout(timer); ok(); });
    // до загрузки стиля ошибка = карты не будет; после — это отдельный тайл, MapLibre переживёт
    map.on("error", e => { if (!styled) { clearTimeout(timer); fail((e && e.error) || new Error("ошибка карты")); } });
  });
  ready.catch(() => {});

  return {
    map,
    ready,
    setLang(next) {
      if (next === lang) return;
      lang = next;
      if (styled) applyLabels();
    },
    remove() {
      marker.remove();
      map.remove();
    },
  };
}
