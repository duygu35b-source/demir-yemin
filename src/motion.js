/* Gerçek insan hareketi: Carnegie Mellon Üniversitesi kayıtlarından alınmış kemik yönleri (mocap.cs.cmu.edu) */
'use strict';
const Motion = (() => {
  const C = {}, N = 14, D = new Float32Array(N * 3); let y = 0, wu = 0, wl = 0;
  /* 0 gövde 1 baş 2 omuz çizgisi 3 kalça çizgisi 4-5 sağ kol 6-7 sol kol 8-9-10 sağ bacak+ayak 11-12-13 sol bacak+ayak */
  const LEG = i => i === 3 || i >= 8;
  return {
    D, C, get y() { return y; },
    init() { for (const k in ASSETS.motion) { const m = ASSETS.motion[k]; C[k] = { n: m.n, st: m.st, y: m.y, d: new Int8Array(Uint8Array.from(atob(m.d), c => c.charCodeAt(0)).buffer) }; } },
    begin() { D.fill(0); y = wu = wl = 0; },
    /* u: 0..1 zaman, up/lo: üst ve alt beden ağırlığı, th: bacakların gidiş yönüne dönüşü */
    add(k, u, up, lo, th, loop) {
      if (up < .004 && lo < .004) return; const c = C[k]; let f = loop ? ((u % 1) + 1) % 1 * c.n : clamp(u) * (c.n - 1.001); const a = Math.floor(f) % c.n, b = loop ? (a + 1) % c.n : Math.min(a + 1, c.n - 1); f -= Math.floor(f); const s = Math.sin(th), q = Math.cos(th), d = c.d;
      for (let i = 0; i < N; i++) { const g = LEG(i), w = (g ? lo : up) / 127; if (w < 1e-5) continue; const p = (a * N + i) * 3, r = (b * N + i) * 3; let x = d[p] + (d[r] - d[p]) * f, h = d[p + 1] + (d[r + 1] - d[p + 1]) * f, z = d[p + 2] + (d[r + 2] - d[p + 2]) * f; if (g && th) { const t = x * q - z * s; z = x * s + z * q; x = t; } D[i * 3] += x * w; D[i * 3 + 1] += h * w; D[i * 3 + 2] += z * w; }
      y += (c.y[a] + (c.y[b] - c.y[a]) * f) * lo; wu += up; wl += lo;
    },
    end() { for (let i = 0; i < N; i++) { const p = i * 3, l = Math.hypot(D[p], D[p + 1], D[p + 2]) || 1; D[p] /= l; D[p + 1] /= l; D[p + 2] /= l; } y /= wl || 1; }
  };
})();
