/* =========================================================================
   ГЕРОЙ НА WebGL (16.12 ночь).

   Зачем. На iPhone герой оставался мыльным примерно втрое, хотя холст и кадр были ровно под экран
   (диагностика Антона: canvas 1312×1476 на 437.333 CSS px при dpr 3, bitmap = need). В Chrome и в WebKit на
   компьютере тот же код чёткий. Причина — в WebKit (iOS 18, RenderLayerBacking.cpp): обычный 2D-холст рисуется
   в слой страницы, а холст, рождённый 300×150 без CSS-размера, WebKit считает «картинкой без масштаба»
   (isUnscaledBitmapOnly) и даёт его слою буфер 1×. Когда холст потом растёт, contentChanged() сверяет флаги
   наоборот (!= вместо ==) и слой не пересчитывается — остаётся 1×, на экране с плотностью 3 ровно втрое мыльнее.
   WebGL-холст выводится по-другому: его буфер кадра целиком отдаётся экрану как содержимое слоя (так показывают
   3D-сцены, и на iPhone они чёткие), масштаб слоя ему не важен. Для 2D-запаски та же беда снята в scene2d/CSS
   (поле 1px + пересоздание слоя).

   Заодно кадры уменьшаем сами, на видеокарте, фильтром Ланцоша (как в tools/pack_frames.py), а не через
   createImageBitmap — его качество в Safari проверить нечем.

   Что делает модуль:
     upload(img, w2, h2) → кадр (текстура w2×h2): исходник → два прохода Ланцоша (по ширине, потом по высоте);
     draw(frame, x, y)  → кадр на холст пиксель в пиксель (точка холста = текселю, без фильтрации);
     free(frame), clear(), info(), lost(), dispose() — отдать видеопамять (при переходе на 2D).
   Цвет — с предумноженной альфой (как у холста), поэтому края по прозрачности без тёмной каймы.
   ========================================================================= */

const VS = `
attribute vec2 p;
void main() { gl_Position = vec4(p, 0.0, 1.0); }`;

/* Один проход Ланцоша-3 вдоль dir. Исходник читаем ровно по центрам текселей (фильтр NEAREST), вес — по
   расстоянию в «единицах фильтра» (при уменьшении растянут на 1/scale). 26 отсчётов хватает до scale 0.25. */
const FS_RESIZE = `
precision highp float;
uniform sampler2D src;
uniform vec2 srcSize;
uniform vec2 dir;
uniform float scale;
const float PI = 3.14159265358979;
float lanczos3(float d) {
  if (abs(d) < 1e-5) return 1.0;
  float x = PI * d;
  return 3.0 * sin(x) * sin(x / 3.0) / (x * x);
}
void main() {
  vec2 o = gl_FragCoord.xy;
  vec2 other = vec2(1.0) - dir;
  float len = dot(srcSize, dir);
  float u = dot(o, dir) / scale;
  float fs = min(scale, 1.0);
  float base = floor(u - 0.5);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (int k = -12; k <= 13; k++) {
    float idx = base + float(k);
    float d = (idx + 0.5 - u) * fs;
    if (abs(d) >= 3.0) continue;
    float w = lanczos3(d);
    float ci = clamp(idx, 0.0, len - 1.0);
    vec2 tc = dir * (ci + 0.5) + other * dot(o, other);
    acc += w * texture2D(src, tc / srcSize);
    wsum += w;
  }
  vec4 c = clamp(acc / wsum, 0.0, 1.0);
  c.rgb = min(c.rgb, vec3(c.a));
  gl_FragColor = c;
}`;

/* Вывод: точка холста (от верхнего левого угла) → тексель кадра; вне кадра — прозрачно. dstSize = texSize —
   точка в точку (фильтр NEAREST); иначе (старый кадр, пока перераскодируется под новый размер) — растянуть. */
const FS_DRAW = `
precision highp float;
uniform sampler2D tex;
uniform vec2 texSize;
uniform vec2 dstSize;
uniform vec2 off;
uniform float canvasH;
void main() {
  vec2 p = vec2(gl_FragCoord.x, canvasH - gl_FragCoord.y);
  vec2 t = p - off;
  if (t.x < 0.0 || t.y < 0.0 || t.x > dstSize.x || t.y > dstSize.y) discard;
  gl_FragColor = texture2D(tex, t / dstSize);
}`;

export function createHeroGL(canvas, onLost) {
  // preserveDrawingBuffer: рисуем редко (только при смене кадра), а показанное должно оставаться на экране, даже
  // если слой пересоздадут (сцена прячется под разделами, Telegram свёрнут) — копия буфера почти ничего не стоит
  const opts = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false,
                 preserveDrawingBuffer: true, powerPreference: "default" };
  let gl = null, kind = "";
  try {
    gl = canvas.getContext("webgl2", opts); kind = "webgl2";
    if (!gl) { gl = canvas.getContext("webgl", opts); kind = "webgl"; }
  } catch (e) { gl = null; }
  if (!gl) return null;

  let isLost = false;
  function shader(type, src) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error("GLSL: " + gl.getShaderInfoLog(s));
    return s;
  }
  function program(fs) {
    const p = gl.createProgram();
    gl.attachShader(p, shader(gl.VERTEX_SHADER, VS));
    gl.attachShader(p, shader(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, "p");
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error("GL link: " + gl.getProgramInfoLog(p));
    const u = {};
    for (const n of ["src", "srcSize", "dir", "scale", "tex", "texSize", "dstSize", "off", "canvasH"]) u[n] = gl.getUniformLocation(p, n);
    return { p, u };
  }

  let pResize, pDraw, quad, fbo;
  try {
    pResize = program(FS_RESIZE);
    pDraw = program(FS_DRAW);
    quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    fbo = gl.createFramebuffer();
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);
  } catch (e) {
    console.warn("герой WebGL:", e);
    return null;
  }
  const maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);

  function texture(w, h, src) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (src) {
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    } else {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    }
    return t;
  }

  function pass(srcTex, sw, sh, dstTex, dw, dh, dir, scale) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dstTex, 0);
    gl.viewport(0, 0, dw, dh);
    gl.useProgram(pResize.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, srcTex);
    gl.uniform1i(pResize.u.src, 0);
    gl.uniform2f(pResize.u.srcSize, sw, sh);
    gl.uniform2f(pResize.u.dir, dir[0], dir[1]);
    gl.uniform1f(pResize.u.scale, scale);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  /* Кадр: <img> (уже раскодирован) → текстура w2×h2. Бросает исключение, если видеокарта не справилась. */
  function upload(img, w2, h2) {
    if (isLost || gl.isContextLost()) throw new Error("WebGL: контекст потерян");
    const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    if (w > maxTex || h > maxTex) throw new Error("WebGL: кадр больше " + maxTex);
    const src = texture(w, h, img);
    const tmp = texture(w2, h, null);
    const dst = texture(w2, h2, null);
    pass(src, w, h, tmp, w2, h, [1, 0], w2 / w);
    pass(tmp, w2, h, dst, w2, h2, [0, 1], h2 / h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteTexture(src);
    gl.deleteTexture(tmp);
    const err = gl.getError();
    if (err && !gl.isContextLost()) { gl.deleteTexture(dst); throw new Error("WebGL: ошибка " + err); }
    return { tex: dst, width: w2, height: h2, gl: true };
  }

  function free(f) { if (f && f.tex && !gl.isContextLost()) gl.deleteTexture(f.tex); if (f) f.tex = null; }

  function clear() {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  /* Кадр на холст: левый верхний угол кадра — в точке (x, y) холста (целые пиксели), размер w×h (по умолчанию
     свой — тогда точка в точку). */
  function draw(f, x, y, w, h) {
    if (isLost || !f || !f.tex) return;
    w = w || f.width; h = h || f.height;
    const exact = w === f.width && h === f.height;
    clear();
    gl.useProgram(pDraw.p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, f.tex);
    const flt = exact ? gl.NEAREST : gl.LINEAR;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, flt);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, flt);
    gl.uniform1i(pDraw.u.tex, 0);
    gl.uniform2f(pDraw.u.texSize, f.width, f.height);
    gl.uniform2f(pDraw.u.dstSize, w, h);
    gl.uniform2f(pDraw.u.off, x, y);
    gl.uniform1f(pDraw.u.canvasH, gl.drawingBufferHeight);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // контекст потерян (iOS отбирает видеопамять, когда Telegram свёрнут) — холст уже пуст, сообщаем сразу,
  // не дожидаясь следующей перерисовки: scene2d переходит на 2D и раскодирует кадры заново
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    if (isLost) return;
    isLost = true;
    if (onLost) setTimeout(() => onLost("контекст WebGL потерян"), 0);
  });

  /* Отдать видеопамять сразу (переход на 2D): иначе ~385 МБ текстур ждали бы сборщика мусора, пока 2D уже
     раскодирует свои кадры, — на iPhone это могло бы закрыть окно. */
  function dispose() {
    isLost = true;                                   // наш же сигнал потери контекста — не считать аварией
    try { const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext(); } catch (e) { /* уже потерян */ }
  }

  return {
    kind, maxTex, upload, free, draw, clear, dispose,
    lost: () => isLost || gl.isContextLost(),
    info: () => ({ gl: kind, buf: [gl.drawingBufferWidth, gl.drawingBufferHeight] }),
  };
}
