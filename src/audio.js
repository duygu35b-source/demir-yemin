/* Tüm sesler WebAudio ile anlık üretilir */
'use strict';
const Snd = (() => {
  let C, rev, B = {}, out, nb, wh, whF, last = {}; const L = { x: 0, z: 0, yaw: 0 };
  function init() {
    if (C) { C.resume(); return; }
    try { C = new (window.AudioContext || webkitAudioContext)(); } catch { return; }
    const comp = C.createDynamicsCompressor(); comp.connect(C.destination); out = C.createGain(); out.gain.value = level(); out.connect(comp);
    nb = C.createBuffer(1, C.sampleRate * 2, C.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const loop = (type, f, q, g) => { const s = C.createBufferSource(), F = C.createBiquadFilter(), a = C.createGain(); s.buffer = nb; s.loop = true; F.type = type; F.frequency.value = f; F.Q.value = q; a.gain.value = g; s.connect(F).connect(a).connect(out); s.start(); return [a, F]; };
    loop('lowpass', 260, .4, .05); const [b] = loop('bandpass', 520, .7, .022), o = C.createOscillator(), og = C.createGain(); o.frequency.value = .17; og.gain.value = .012; o.connect(og).connect(b.gain); o.start(); /* rüzgâr + uzak kalabalık */
    [wh, whF] = loop('bandpass', 700, 1.1, 0);
    /* açık alan yankısı */
    const ir = C.createBuffer(2, C.sampleRate * 1.6, C.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < q.length; i++) { const t = i / q.length; lp += ((Math.random() * 2 - 1) - lp) * (.5 - t * .42); q[i] = lp * Math.pow(1 - t, 3.2) * (i < 900 ? 0 : 1); } } rev = C.createConvolver(); rev.buffer = ir; const rg = C.createGain(); rg.gain.value = .5; rev.connect(rg).connect(out);
    for (const k in ASSETS) if (typeof ASSETS[k] === 'string' && ASSETS[k].startsWith('data:audio')) { const b = atob(ASSETS[k].split(',')[1]), u = Uint8Array.from(b, c => c.charCodeAt(0)); C.decodeAudioData(u.buffer).then(d => { B[k] = d; }, () => { }); }
  }
  const level = () => G.opt.mute ? 0 : .75 * G.opt.vol;
  const vol = (x, z) => x === undefined ? [1, 0] : (() => { const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); return [1 / (1 + d * d * .025), d < .5 ? 0 : clamp((dx * Math.cos(L.yaw) - dz * Math.sin(L.yaw)) / d, -1, 1) * .8]; })();
  function bus(g, p) { const a = C.createGain(), q = C.createStereoPanner(); a.gain.value = g; q.pan.value = p; a.connect(q).connect(out); if (rev) { const r = C.createGain(); r.gain.value = .22 + (1 - Math.min(1, g)) * .9; q.connect(r).connect(rev); } return a; }
  /* kayıt çal: hız, kazanç, alçak geçiren süzgeç (uzaklık) */
  function rec(b, k, rate, g, lp = 18000, dl = 0) { const d = B[k]; if (!d) return false; const s = C.createBufferSource(), a = C.createGain(), f = C.createBiquadFilter(); s.buffer = d; s.playbackRate.value = rate; a.gain.value = g; f.type = 'lowpass'; f.frequency.value = lp; s.connect(f).connect(a).connect(b); s.start(C.currentTime + dl); return true; }
  const nr = n => 1 + Math.random() * n | 0;
  const gate = (k, ms) => { const n = performance.now(); if (n - (last[k] || 0) < ms) return false; last[k] = n; return true; };
  function tone(b, f0, f1, t, g, type = 'sine', dl = 0) { const o = C.createOscillator(), a = C.createGain(), n = C.currentTime + dl; o.type = type; o.frequency.setValueAtTime(f0, n); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), n + t); a.gain.setValueAtTime(0, n); a.gain.linearRampToValueAtTime(g, n + .004); a.gain.exponentialRampToValueAtTime(.0005, n + t); o.connect(a).connect(b); o.start(n); o.stop(n + t + .02); }
  function hiss(b, f, q, t, g, type = 'bandpass', f1, dl = 0) { const s = C.createBufferSource(), F = C.createBiquadFilter(), a = C.createGain(), n = C.currentTime + dl; s.buffer = nb; F.type = type; F.frequency.setValueAtTime(f, n); if (f1) F.frequency.exponentialRampToValueAtTime(f1, n + t); F.Q.value = q; a.gain.setValueAtTime(g, n); a.gain.exponentialRampToValueAtTime(.0005, n + t); s.connect(F).connect(a).connect(b); s.start(n, Math.random()); s.stop(n + t + .02); }
  const play = (k, ms, x, z, min, fn) => { if (!C || C.state !== 'running') return; const [v, p] = vol(x, z); if (v < min || !gate(k + (v > .5 ? 'n' : 'f'), ms)) return; fn(bus(v, p)); };
  return {
    init, L,
    get gain() { return out ? out.gain.value : null; },
    volume() { if (C) { out.gain.cancelScheduledValues(C.currentTime); out.gain.setTargetAtTime(level(), C.currentTime, .02); } },
    whoosh(v) { if (!C) return; const k = clamp((v - 4) / 16); wh.gain.setTargetAtTime(k * k * .55, C.currentTime, .018); whF.frequency.setTargetAtTime(350 + k * 1100, C.currentTime, .02); },
    clang(x, z, big = 1) { play('cl', 45, x, z, .02, b => { const lp = 2500 + 15000 * vol(x, z)[0]; if (rec(b, 'clash' + nr(10), rand(.82, 1.06), 1.15 * big, lp)) { rec(b, 'clash' + nr(10), rand(.55, .7), .45 * big, 2600); tone(b, 190, 70, .09, .35); return; } const f = rand(900, 1500); [1, 1.51, 2.37, 3.12, 4.6].forEach((m, i) => tone(b, f * m, f * m * .995, (.55 - i * .08) * big, .13 / (i + 1), 'sine')); hiss(b, 4200, .8, .06, .5); tone(b, 260, 90, .09, .3); }); },
    hit(x, z, metal) { play('hi', 50, x, z, .04, b => { if (metal) rec(b, 'clash' + nr(10), rand(.45, .6), .3, 3200); tone(b, 170, 48, .16, .75); hiss(b, 900, .6, .11, .6, 'lowpass', 200); if (metal) { const f = rand(620, 900); tone(b, f, f * .97, .16, .16, 'triangle'); tone(b, f * 2.3, f * 2.2, .1, .08); hiss(b, 3000, .8, .05, .25); } }); },
    impact(x, z, v, head) { play('im', 40, x, z, .02, b => { tone(b, 120, 34, .2, .9 * v); hiss(b, 420, .6, .14, .8 * v, 'lowpass', 90); hiss(b, 1500, 1.4, .09, .35 * v, 'bandpass', 500, .012); rec(b, 'clash' + nr(10), rand(.5, .62), head ? .7 : .32, head ? 7000 : 2600); }); },
    swish(v) { play('sw', 170, undefined, 0, 0, b => { rec(b, 'swish' + nr(13), rand(.62, .8) + v * .012, clamp(v / 20) * .85); }); },
    cloth(v) { play('ct', 120, undefined, 0, 0, b => { hiss(b, 2600, .7, .09, .05 * v); hiss(b, 6200, 3, .05, .035 * v, 'bandpass', undefined, .03); }); },
    wood(x, z) { play('wo', 50, x, z, .04, b => { tone(b, 210, 95, .12, .7, 'triangle'); hiss(b, 1100, 1, .07, .5); }); },
    step(x, z, run, metal) { play('st', 60, x, z, .2, b => { hiss(b, run ? 420 : 320, .7, .09, .28, 'lowpass', 120); if (metal) hiss(b, 5200, 2.5, .035, .045); }); },
    hoof(x, z) { play('ho', 50, x, z, .1, b => { tone(b, 130, 55, .08, .5); hiss(b, 700, 1, .05, .25); }); },
    bow(x, z) { play('bw', 40, x, z, .03, b => { tone(b, 190, 110, .13, .5, 'triangle'); hiss(b, 1800, .7, .17, .3, 'bandpass', 500); }); },
    draw() { play('dr', 500, undefined, 0, 0, b => { for (let i = 0; i < 9; i++) hiss(b, 380 + i * 35, 9, .05, .35, 'bandpass', undefined, i * .085); }); },
    grunt(x, z, pain) { play('gr', 160, x, z, .05, b => { if (pain || Math.random() < .5) { if (rec(b, 'grunt' + nr(19), rand(.82, 1.08), pain ? .7 : .38, 3000 + 9000 * vol(x, z)[0])) return; } const F = C.createBiquadFilter(), F2 = C.createBiquadFilter(), g = C.createGain(); F.type = F2.type = 'bandpass'; F.frequency.value = rand(520, 760); F2.frequency.value = rand(1000, 1400); F.Q.value = F2.Q.value = 5; g.gain.value = 2.2; g.connect(F).connect(b); g.connect(F2).connect(b); const f = rand(95, 150); tone(g, f * (pain ? 1.5 : 1.1), f * .7, pain ? .38 : .2, .32, 'sawtooth'); hiss(g, 700, .5, .18, .12); }); },
    cry(x, z) { play('cr', 400, x, z, .03, b => { for (let k = 0; k < 5; k++) { const F = C.createBiquadFilter(); F.type = 'bandpass'; F.frequency.value = rand(600, 900); F.Q.value = 3; F.connect(b); const f = rand(120, 210); tone(F, f, f * 1.35, 1.1, .34, 'sawtooth', rand(.15)); } }); },
    breath(h) { play('br', 500, undefined, 0, 0, b => { hiss(b, 900, 1.2, .42, .06 * h, 'bandpass', 1500); hiss(b, 1100, 1, .5, .07 * h, 'bandpass', 500, .5); }); },
    horn() { play('hn', 900, undefined, 0, 0, b => { [[0, 146.8, .55], [.5, 220, 1.5]].forEach(([d, f, t]) => [1, 2, 3, 4].forEach((m, i) => tone(b, f * m * .985, f * m, t, .16 / (i + 1), 'sawtooth', d))); }); },
    drum() { play('dm', 100, undefined, 0, 0, b => [0, .42, .63, .84].forEach((d, i) => tone(b, 105, 42, .3, i ? .4 : .7, 'sine', d))); },
    ui() { play('ui', 40, undefined, 0, 0, b => { tone(b, 520, 400, .07, .12, 'triangle'); }); }
  };
})();
