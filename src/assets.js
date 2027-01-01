/* Taranmış CC0 malzemeler (Poly Haven, ambientCG, OpenGameArt) assets/*.js içinden çözülür */
'use strict';
const Tex = {}, Lib = {
  async load(progress) {
    const files = ['textures', 'models', 'sounds', 'motion', 'nature']; let n = 0; const tot = files.length + 1;
    await Promise.all(files.map(f => new Promise((ok, no) => { const s = document.createElement('script'); s.src = `assets/${f}.js`; s.onload = () => { progress(++n / tot * .7); ok(); }; s.onerror = no; document.head.append(s); })));
    const keys = Object.keys(ASSETS).filter(k => typeof ASSETS[k] === 'string' && ASSETS[k].startsWith('data:image')); let m = 0;
    await Promise.all(keys.map(async k => { const im = new Image(); im.src = ASSETS[k]; await im.decode(); delete ASSETS[k]; Tex[k] = im; progress(.7 + .3 * ++m / keys.length); }));
  },
  tex(k, srgb, rep = true) { const t = new THREE.Texture(Tex[k]); if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; },
  std(k, o = {}) { const r = Lib.tex(k + '_r'); return new THREE.MeshStandardMaterial({ map: Lib.tex(k, true), normalMap: Lib.tex(k + '_n'), roughnessMap: r, aoMap: r, metalness: 0, ...o }); },
  geo(k) { const d = ASSETS[k], b = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b(d.p, Float32Array), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b(d.n, Int8Array), 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(b(d.u, Float32Array), 2)); g.setIndex(new THREE.BufferAttribute(b(d.i, Uint32Array), 1)); return g; },
  modelMat(k) { const r = Lib.tex(k + '_r', false, false), f = t => { t.flipY = false; return t; }; return new THREE.MeshStandardMaterial({ map: f(Lib.tex(k + '_c', true)), normalMap: f(Lib.tex(k + '_n')), roughnessMap: f(r), metalnessMap: r, metalness: 1, roughness: 1 }); },
  /* katmanlı doku dizisi: plaka, zincir, kumaş, deri, pas */
  arrays() {
    const S = 512, N = 5, A = new Uint8Array(S * S * 4 * N), B = new Uint8Array(S * S * 4 * N), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d', { willReadFrequently: true }), get = k => { g.drawImage(Tex[k], 0, 0, S, S); return g.getImageData(0, 0, S, S).data; };
    for (let i = 0; i < N; i++) { const a = get('arm' + i), r = get(`arm${i}_r`), n = get(`arm${i}_n`), o = i * S * S * 4; A.set(a, o); B.set(n, o); for (let p = 0; p < S * S; p++) A[o + p * 4 + 3] = r[p * 4]; if (!i) for (let p = 0; p < S * S; p++) B[p * 4 + 3] = noise((p % S) / 16, (p / S | 0) / 16, 32) * 255; }
    const mk = (d, s) => { const t = new THREE.DataArrayTexture(d, S, S, N); t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }; return [mk(A, true), mk(B, false)];
  }
};
