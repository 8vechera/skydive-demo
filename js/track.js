/* =========================================================================
   Ключевые кадры по прогрессу прокрутки.
   p — прогресс спуска 0…1 (0 — стоим в двери вертолёта, 1 — стоим на земле).
   track(p, [[p0, v0], [p1, v1, "out"], …]) — значение между ключами, третий элемент
   ключа — сглаживание отрезка, который ЗАКАНЧИВАЕТСЯ на этом ключе.
   ========================================================================= */

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;

export const ease = {
  linear: t => t,
  in: t => t * t,
  out: t => 1 - (1 - t) * (1 - t),
  inOut: t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: t => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};

const easeOf = e => (typeof e === "function" ? e : ease[e] || ease.inOut);

/** Число по ключевым кадрам. */
export function track(p, keys) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [p1, v1, e] = keys[i];
    if (p <= p1) {
      const [p0, v0] = keys[i - 1];
      const t = p1 === p0 ? 1 : (p - p0) / (p1 - p0);
      return lerp(v0, v1, easeOf(e)(t));
    }
  }
  return keys[keys.length - 1][1];
}

/** Объект-поза по ключевым кадрам: [[p, позаОбъект, ease], …] — каждое числовое поле плавно. */
export function trackObj(p, keys) {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [p1, b, e] = keys[i];
    if (p <= p1) {
      const [p0, a] = keys[i - 1];
      const t = easeOf(e)(p1 === p0 ? 1 : (p - p0) / (p1 - p0));
      const out = {};
      for (const k in b) out[k] = lerp(a[k] ?? b[k], b[k], t);
      return out;
    }
  }
  return keys[keys.length - 1][1];
}

/** «Окно»: 0 до a, плавно растёт a→b, 1 на b…c, плавно падает c→d, 0 после d. */
export function band(p, a, b, c, d) {
  if (p <= a || p >= d) return 0;
  if (p < b) return ease.inOut((p - a) / (b - a));
  if (p <= c) return 1;
  return 1 - ease.inOut((p - c) / (d - c));
}
