/* Askerler: iskelet, hareket, yapay zekâ, hasar, ragdoll, oklar */
'use strict';
const WEAPONS = {
  long: { n: 'Uzun kılıç', d: 'İki elli. Dengeli ve uzun menzilli.', part: 'long', len: 1.24, reach: 2.25, dmg: 70, k: 13.5, grip: -.115, spread: 1, th: 1 },
  sword: { n: 'Kılıç ve kalkan', d: 'Hızlı. Kalkan her yönü kapatır, ok da durdurur.', part: 'sword', len: 1.03, reach: 1.95, dmg: 54, k: 17, shield: 1, spread: 1, th: 1 },
  axe: { n: 'Savaş baltası', d: 'Ağır ve yavaş. Savunmayı tek vuruşta kırar.', part: 'axe', len: .94, reach: 2.05, dmg: 98, k: 10, grip: -.3, spread: 1, th: .5, heavy: 1 },
  spear: { n: 'Mızrak', d: 'Düşman yaklaşmadan dürt. Savurması zayıf.', part: 'spear', len: 1.62, reach: 2.9, dmg: 58, k: 12, grip: -.42, spread: .55, th: 1.7 },
  bow: { n: 'Yay', part: 'bow', len: .1, reach: 50, dmg: 0, k: 15 }
};
const NAMES = 'Alp,Bora,Tuğrul,Sungur,Baybars,Kaya,Demir,Ertuğ,Gökhan,Batu,Aral,Korkut,Turgut,Orhun,Yaman,Çağrı,Doruk,Ilgaz,Mert,Savaş,Edric,Roland,Godwin,Aldric,Bertran,Hugo,Osric,Leofric,Gawain,Percival'.split(',');
/* dir: 0 sağdan, 1 soldan, 2 tepeden, 3 dürtme. [el konumu, namlu yönü] yerel uzayda, ileri = -z */
const KEY = [
  { w: [[.5, 1.5, .06], [.6, .62, .5]], m: [[.1, 1.3, -.52], [.1, .02, -1]], e: [[-.34, 1.08, -.34], [-.92, -.2, -.3]] },
  { w: [[-.32, 1.5, -.12], [-.6, .6, .5]], m: [[.05, 1.3, -.52], [-.1, .02, -1]], e: [[.48, 1.05, -.3], [.92, -.2, -.3]] },
  { w: [[.16, 1.86, -.02], [.1, .62, .75]], m: [[.1, 1.55, -.5], [0, .15, -1]], e: [[.02, .95, -.45], [-.1, -.7, -.7]] },
  { w: [[.34, 1.25, .14], [-.05, .08, -1]], m: [[.08, 1.34, -.56], [-.03, .03, -1]], e: [[.1, 1.34, -.56], [-.03, .03, -1]] }];
const GUARD = [[[.22, 1.3, -.36], [-.12, .95, -.25]], [[-.18, 1.25, -.38], [.12, .95, -.25]], [[.26, 1.62, -.34], [-.95, .18, -.2]]];
const RAG = [[0, 1], [1, 2], [3, 4], [1, 3], [1, 4], [0, 3], [0, 4], [2, 3], [2, 4], [3, 5], [5, 7], [4, 6], [6, 8], [0, 9], [0, 10], [9, 10], [9, 11], [11, 13], [10, 12], [12, 14], [3, 9], [4, 10], [1, 9], [1, 10], [8, 15]];

const Army = (() => {
  const S = [], corpses = [], arrows = []; let player = null;
  const T3 = [0, 0, 0];
  function make(team, arch, isP) {
    const kind = isP ? 'long' : arch ? 'bow' : pick(['long', 'sword', 'sword', 'sword', 'spear', 'axe', 'long']), c = TEAM_COLORS[team].clone(), k = rand(.72, 1.2); c.multiplyScalar(k); c.lerp(new THREE.Color(.16, .13, .09), rand(.04, .22));
    return { team, arch, kind, w: kind, col: c, helm: arch ? 'helm2' : pick(['helm0', 'helm0', 'helm3', 'helm3', 'helm1']), name: pick(NAMES), isP, x: 0, y: 0, z: 0, vx: 0, vz: 0, vy: 0, yaw: 0, hp: 100, dead: true, resp: 0, ph: rand(6), A: 0, crouch: 0, act: 'idle', t: 0, dur: 1, dir: 0, side: 0, cd: rand(1), think: rand(.5), obj: null, objT: 0, tgt: null, stuck: 0, sideT: 0, sd: 1, aim: 0, skill: rand(.25, 1), leg: 0, arm: 0, j: new Float32Array(48), h: [.28, 1.1, -.3], b: [-.15, .9, -.4], twist: 0, flinch: 0, stepS: 0, kills: 0, speed: 0, ox: 0, oz: 0, ovx: 0, ovz: 0, fp: [0, 0], tall: rand(-.5, 1) };
  }
  const fwd = s => [-Math.sin(s.yaw), -Math.cos(s.yaw)];

  /* ---- iskelet ---- */
  function W(s, i, x, y, z) { const c = s._c, n = s._s, j = s.j; i *= 3; j[i] = s.x + x * c + z * n; j[i + 1] = s.y + y; j[i + 2] = s.z - x * n + z * c; }
  function ik(j, r, m, t, l1, l2, px, py, pz) {
    r *= 3; m *= 3; t *= 3; let dx = j[t] - j[r], dy = j[t + 1] - j[r + 1], dz = j[t + 2] - j[r + 2], d = Math.hypot(dx, dy, dz) || 1e-4; const mx = (l1 + l2) * .995; dx /= d; dy /= d; dz /= d;
    if (d > mx) { d = mx; j[t] = j[r] + dx * d; j[t + 1] = j[r + 1] + dy * d; j[t + 2] = j[r + 2] + dz * d; }
    const a = clamp((l1 * l1 - l2 * l2 + d * d) / (2 * d), -l1, l1), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const l = Math.hypot(px, py, pz) || 1;
    j[m] = j[r] + dx * a + px / l * h; j[m + 1] = j[r + 1] + dy * a + py / l * h; j[m + 2] = j[r + 2] + dz * a + pz / l * h;
  }
  function pose(s, dt) {
    const c = s._c = Math.cos(s.yaw), n = s._s = Math.sin(s.yaw), j = s.j, wp = WEAPONS[s.w];
    const lx = s.vx * c - s.vz * n, lz = s.vx * n + s.vz * c, sp = Math.hypot(lx, lz); s.speed = sp;
    const moving = sp > .12 && !s.mount, mx = moving ? lx / sp : 0, mz = moving ? lz / sp : -1, run = s.mount ? 0 : smooth(1.2, 5, sp), cr = s.crouch, fl = s.flinch; s.flinch *= 1 - damp(7, dt); const br = G.time * 1.9 + s.skill * 9, cb = !s.isP && s.tgt && !s.arch ? 1 : 0; s.cb = lerp(s.cb || 0, cb, damp(5, dt));
    s.ovx += (-150 * s.ox - 13 * s.ovx) * dt; s.ovz += (-150 * s.oz - 13 * s.ovz) * dt; s.ox += s.ovx * dt; s.oz += s.ovz * dt;
    /* kayıtları karıştır: duruş, yürüyüş, koşu, saldırı */
    const wi = s.mount ? 1 : 1 - smooth(.12, 1, sp), wr = smooth(3.2, 4.6, sp), wj = smooth(1.7, 2.7, sp) * (1 - wr), ww = Math.max(0, 1 - wi - wr - wj), M = Motion, D = M.D;
    let th = moving ? Math.atan2(mx, -mz) : 0, rev = 1; if (Math.abs(th) > 1.85) { th -= Math.sign(th) * Math.PI; rev = -1; } s.th = lerp(s.th || 0, clamp(th, -1.35, 1.35), damp(8, dt));
    if (moving) { const k = ww + wj + wr + .001, nat = (ww * 1.25 + wj * 2.75 + wr * 3.6) / k, st = (ww * 1.37 + wj * 2.1 + wr * 2.64) / k * Math.sqrt(clamp(sp / nat, .45, 1.7)); s.ph += rev * sp / st * 6.2832 * dt; }
    const u = s.ph / 6.2832, atk = !s.isP && s.w !== 'bow' && (s.act === 'wind' || s.act === 'swing' || s.act === 'rec'); s.aw = lerp(s.aw || 0, atk ? 1 : 0, damp(atk ? 13 : 5, dt)); if (atk) { const a = s.dir === 3 ? .45 : .32; s.au = s.act === 'wind' ? clamp(s.t / s.dur) * a : s.act === 'swing' ? a + clamp(s.t / s.dur) * (.96 - a) : .96; s.ac = 'a' + s.dir; }
    M.begin(); { const aw = s.aw, uu = 1 - aw, al = aw * wi, ul = 1 - al, sway = .5 + .5 * Math.sin(G.time * .5 + s.skill * 20); if (aw > .01) M.add(s.ac, s.au, aw, al, 0); M.add('guard', .55 + sway * .4, uu * wi * (1 - s.cb), ul * wi * (1 - s.cb * .999), 0); M.add('a1', sway * .07, uu * wi * s.cb, ul * wi * s.cb, 0); M.add('walk', u, uu * ww, ul * ww, s.th, true); M.add('jog', u, uu * wj, ul * wj, s.th, true); M.add('run', u, uu * wr, ul * wr, s.th, true); } M.end();
    const hipY = .075 + M.y * .9, py = s.mount ? .95 : (s.isP ? .89 + (hipY - .96) * .35 : hipY + .02) - cr * .3; let lean = clamp(-lz * .038, -.1, .27) + cr * .22, ll = lx * .018;
    W(s, 0, ll * .3, py, 0); let cx, cy, cz;
    const bowAim = s.w === 'bow' && s.aim; let tw = s.isP ? s.pTwist || 0 : bowAim ? -.9 : s.act === 'block' ? -.25 : -.1; s.twist += (tw - s.twist) * damp(13, dt); const ct = Math.cos(s.twist), st = Math.sin(s.twist); let sx = ct, syy = 0, sz = -st;
    if (s.isP || s.mount) { lean += s.mount ? .06 + clamp(s.speed * .012, 0, .16) : 0; cx = ll; cy = py + .53 * Math.cos(lean); cz = -.53 * Math.sin(lean); }
    else { const dx = D[0], dy = D[1] , dz = D[2] - cr * .3 - s.cb * .05 + Math.sin(br) * .008 + fl * .05, l = .53 / Math.hypot(dx, dy, dz); cx = ll + dx * l; cy = py + dy * l; cz = dz * l; const m = bowAim || s.act === 'block' ? .15 : 1; sx = lerp(ct, D[6], m); syy = D[7] * m; sz = lerp(-st, D[8], m); const q = Math.hypot(sx, syy, sz); sx /= q; syy /= q; sz /= q; }
    W(s, 1, cx, cy, cz); if (s.isP || s.mount) W(s, 2, cx * 1.25, cy + .24 * Math.cos(lean), cz - .05 + fl * .06); else W(s, 2, cx + D[3] * .13, cy + .235, cz + D[5] * .14 - .012 + fl * .06);
    const sy = cy - .045; W(s, 3, cx - .205 * sx, sy - .205 * syy, cz - .205 * sz); W(s, 4, cx + .205 * sx, sy + .205 * syy, cz + .205 * sz);
    if (!s.isP) for (let k = 1; k < 5; k++) { const w = k === 2 ? 1.5 : 1; j[k * 3] += s.ox * w; j[k * 3 + 2] += s.oz * w; }
    { const h = s.mount ? [1, 0, 0] : [D[9], D[10], D[11]]; W(s, 9, -.1 * h[0], py - .02 - .1 * h[1], -.1 * h[2]); W(s, 10, .1 * h[0], py - .02 + .1 * h[1], .1 * h[2]); }
    if (s.mount) { W(s, 13, -.36, .2, -.08); W(s, 14, .36, .2, -.08); s.fp[0] = s.fp[1] = .12; ik(j, 9, 11, 13, .46, .44, -c * .9 - n * .6, 0, n * .9 - c * .6); ik(j, 10, 12, 14, .46, .44, c * .9 - n * .6, 0, -n * .9 - c * .6); }
    else for (let k = 0; k < 2; k++) {
      const o = (k ? 8 : 11) * 3, sd = k ? 1 : -1, kx = D[o] * .46, ky = D[o + 1] * .46, kz = D[o + 2] * .46, ax = kx + D[o + 3] * .44, ay = ky + D[o + 4] * .44, az = kz + D[o + 5] * .44, wide = s.cb * .05 * sd + cr * .05 * sd; let fy = Math.max(.075, hipY + ay); s.fp[k] = clamp(Math.asin(clamp(D[o + 7], -1, 1)) + .245, -1.15, .55) * (1 - wi * .8); fy += Math.max(0, -s.fp[k] - .25) * .05;
      if (s.air) { W(s, 13 + k, sd * .11, .32, k ? .2 : -.12); s.fp[k] = -.5; } else W(s, 13 + k, sd * .1 * D[9] + ax + wide, fy, az); const px = kx - ax * .5, pz = kz - az * .5 - .12; ik(j, 9 + k, 11 + k, 13 + k, .46, .44, (px + sd * .03) * c + pz * n, ky - ay * .5, -(px + sd * .03) * n + pz * c);
    }
    /* eller */
    if (s.isP) {
      j[24] = s.pH.x; j[25] = s.pH.y; j[26] = s.pH.z; ik(j, 4, 6, 8, .29, .3, c * .55 + n * .25, -1, -n * .55 + c * .25);
      const B = s.pB; for (let k = 0; k < 3; k++) j[45 + k] = j[24 + k] + [B.x, B.y, B.z][k] * wp.len;
      if (wp.grip && !s.pFree) for (let k = 0; k < 3; k++) j[21 + k] = j[24 + k] + [B.x, B.y, B.z][k] * wp.grip; else { j[21] = s.pL.x; j[22] = s.pL.y; j[23] = s.pL.z; }
      ik(j, 3, 5, 7, .29, .3, -c * .55 + n * .25, -1, n * .55 + c * .25); return;
    }
    const free = wp.shield && !s.mount, fk = () => [cx + .205 * sx + D[12] * .29 + D[15] * .3, sy + .205 * syy + D[13] * .29 + D[16] * .3, cz + .205 * sz + D[14] * .29 + D[17] * .3]; let abs = null;
    let H = [.24, 1.06, -.34], B = [-.2, .86, -.46], r = 7;
    if (s.w === 'spear') { H = [.2, 1.08, -.08]; B = [-.12, .5, -.9]; }
    if (run > .45 && s.act === 'idle' && s.w !== 'bow') { const q = Math.sin(s.ph) * .06; H = [.27, 1.1 + q * .4, -.2 + q]; r = 11; if (free) abs = fk(); B = free ? [.08, .72, -.5 + q * 2] : s.w === 'spear' ? [-.05, .75, -.66] : [.12, .95, .12]; }
    if (s.act === 'wind') { [H, B] = KEY[s.dir].w; r = 11; } else if (s.act === 'swing') { const q = s.t / s.dur; [H, B] = q < .42 ? KEY[s.dir].m : KEY[s.dir].e; r = 24; } else if (s.act === 'rec') { [H, B] = KEY[s.dir].e; r = 5; } else if (s.act === 'block') { [H, B] = wp.shield ? [[.3, 1.15, -.2], [-.05, .9, .2]] : GUARD[s.side]; r = 15; } else if (s.act === 'stag') { H = [.42, 1.25, .05]; B = [.6, .7, .3]; r = 12; }
    if (s.w === 'bow') { const p = s.aimP || 0; H = s.aim > .1 ? [.06, 1.44 - Math.sin(p) * .05, -.34 + .34 * s.aim] : [.24, .98, -.14]; r = 12; }
    if (free && s.aw > .5 && atk) { abs = fk(); r = Math.max(r, 17); }
    if (!abs) abs = [H[0] + cx, H[1] + cy - 1.435, H[2] + cz * .7]; if (free && s.act === 'rec') B = KEY[s.dir].e[1]; H = abs; const d = damp(r, dt); for (let k = 0; k < 3; k++) { s.h[k] += (H[k] - s.h[k]) * d; s.b[k] += (B[k] - s.b[k]) * d; }
    const yo = cy - 1.435; W(s, 8, s.h[0], s.h[1], s.h[2]); ik(j, 4, 6, 8, .29, .3, c * .7 + n * .35, -1, -n * .7 + c * .35);
    const bl = Math.hypot(...s.b) || 1, bx = s.b[0] / bl, by = s.b[1] / bl, bz = s.b[2] / bl, wx = bx * c + bz * n, wz = -bx * n + bz * c; j[45] = j[24] + wx * wp.len; j[46] = j[25] + by * wp.len; j[47] = j[26] + wz * wp.len;
    if (s.w === 'bow') { const p = s.aimP || 0; s.aim > .1 ? W(s, 7, -.08, 1.45 + yo + Math.sin(p) * .5, -.56) : W(s, 7, -.3, 1.02 + yo, -.16); }
    else if (wp.shield) { s.act === 'block' ? W(s, 7, cx - .04, 1.3 + yo, -.44 + cz * .6) : W(s, 7, cx - .25 + D[18] * .06, 1.1 + yo + D[22] * .05 * run, -.27 + cz * .6 + D[23] * .07 * run); }
    else { j[21] = j[24] + wx * wp.grip; j[22] = j[25] + by * wp.grip; j[23] = j[26] + wz * wp.grip; }
    ik(j, 3, 5, 7, .29, .3, -c * .7 + n * .35, -1, n * .7 + c * .35);
  }
  /* ---- parçalara yaz ---- */
  function draw(s, j, dead) {
    const P = Parts.put, q = (k, a, b, x, y, z, sy) => { a *= 3; b *= 3; P(k, j[a], j[a + 1], j[a + 2], j[b], j[b + 1], j[b + 2], x, y, z, s.col, sy); };
    let rx = j[12] - j[9], ry = j[13] - j[10], rz = j[14] - j[11]; const hx = j[30] - j[27], hy = j[31] - j[28], hz = j[32] - j[29];
    Parts.legs(Parts.put('torso', j[0], j[1], j[2], j[3], j[4], j[5], rx + hx, ry + hy, rz + hz, s.col), j);
    if (!s.isP || dead || G.state === 'over') { let ax = hx, ay = hy, az = hz; if (!dead) { const t = s.look ?? s.yaw; ax = Math.cos(t); ay = 0; az = -Math.sin(t); } q(s.helm, 1, 2, ax, ay, az); }
    q('uarm', 3, 5, rx, ry, rz); q('uarm', 4, 6, rx, ry, rz); q('farm', 5, 7, rx, ry, rz); q('farm', 6, 8, rx, ry, rz);
    q('thigh', 9, 11, hx, hy, hz); q('thigh', 10, 12, hx, hy, hz); q('shin', 11, 13, hx, hy, hz); q('shin', 12, 14, hx, hy, hz);
    { const hl = Math.hypot(hx, hz) || 1, fx = hz / hl, fz = -hx / hl; for (let k = 0; k < 2; k++) { const a = (13 + k) * 3, b = (11 + k) * 3; if (dead) P('foot', j[a], j[a + 1], j[a + 2], j[b], j[b + 1], j[b + 2], hx, hy, hz, s.col); else { const t = s.fp[k], m = -Math.sin(t); P('foot', j[a], j[a + 1], j[a + 2], j[a] + fx * m, j[a + 1] + Math.cos(t), j[a + 2] + fz * m, hx, hy, hz, s.col); } } }
    const hand = (h, e, x, y, z) => { h *= 3; e *= 3; const zx = j[e] - j[h], zy = j[e + 1] - j[h + 1], zz = j[e + 2] - j[h + 2]; P('hand', j[h], j[h + 1], j[h + 2], j[h] + x, j[h + 1] + y, j[h + 2] + z, y * zz - z * zy, z * zx - x * zz, x * zy - y * zx, s.col); };
    if (s.w === 'none') return;
    if (s.w === 'bow') { const b = s.isP ? s.pUp : [0, 1, 0]; hand(7, 5, ...b); hand(8, 6, ...b); } else { const x = j[45] - j[24], y = j[46] - j[25], z = j[47] - j[26]; hand(8, 6, x, y, z); WEAPONS[s.w].grip && !(s.isP && s.pFree) ? hand(7, 5, x, y, z) : hand(7, 5, j[3] - j[0], j[4] - j[1], j[5] - j[2]); }
    if (s.w === 'bow') {
      const x = j[21], y = j[22], z = j[23], c = Math.cos(s.yaw), n = Math.sin(s.yaw); if (dead) { P('bow', x, y, z, x + j[15] - j[9], y + j[16] - j[10], z + j[17] - j[11], 1, 0, .2, s.col); return; }
      const on = s.aim > .1, u = s.isP ? s.pUp : on ? [Math.sin(s.aimP || 0) * n, 1, Math.sin(s.aimP || 0) * c] : [c * .3 - n * .5, .8, -n * .3 - c * .5], R = s.isP ? s.pR : [c, 0, -n]; P('bow', x, y, z, x + u[0], y + u[1], z + u[2], R[0], R[1], R[2], s.col);
      const l = Math.hypot(...u), U = u.map(v => v / l); let bk = [R[1] * U[2] - R[2] * U[1], R[2] * U[0] - R[0] * U[2], R[0] * U[1] - R[1] * U[0]]; const bl = Math.hypot(...bk) || 1; bk = bk.map(v => v / bl);
      const t1 = [x + U[0] * .77 + bk[0] * .2, y + U[1] * .77 + bk[1] * .2, z + U[2] * .77 + bk[2] * .2], t2 = [x - U[0] * .77 + bk[0] * .2, y - U[1] * .77 + bk[1] * .2, z - U[2] * .77 + bk[2] * .2], m = on ? [j[24], j[25], j[26]] : t1.map((v, i) => (v + t2[i]) / 2);
      for (const t of [t1, t2]) P('string', ...m, ...t, 1, 0, .1, s.col, Math.hypot(t[0] - m[0], t[1] - m[1], t[2] - m[2]));
      if (on && !s.noArrow) P('arrow', j[24], j[25], j[26], x, y + .012, z, 1, .1, 0, s.col);
      return;
    }
    const e = s.edge || [j[45] - (s.ptx ?? j[45] - rx), j[46] - (s.pty ?? j[46]), j[47] - (s.ptz ?? j[47] - rz)], el = Math.hypot(...e); if (!s.eS) s.eS = [rx, ry, rz]; if (el > .03) for (let k = 0; k < 3; k++) s.eS[k] = lerp(s.eS[k], e[k] / el, .35); s.ptx = j[45]; s.pty = j[46]; s.ptz = j[47];
    q(WEAPONS[s.w].part, 8, 15, ...s.eS);
    if (WEAPONS[s.w].shield) { const x = j[21], y = j[22], z = j[23]; if (dead) P('shield', x, y, z, x + j[3] - j[0], y + j[4] - j[1], z + j[5] - j[2], rx, ry, rz, s.col); else { const f = s.isP ? s.pSh : fwd(s), R = s.isP ? s.pR : [Math.cos(s.yaw), 0, -Math.sin(s.yaw)], up = s.isP ? s.pUp : [0, 1, 0]; P('shield', x + f[0] * .07, y - .02, z + (f[2] ?? f[1]) * .07, x + up[0] + f[0] * .07, y + up[1] - .02, z + up[2] + (f[2] ?? f[1]) * .07, ...R, s.col); } }
  }
  /* ---- ragdoll ---- */
  function corpse(s, ix, iy, iz, head) {
    const j = new Float32Array(s.j), p = new Float32Array(s.j), d = 1 / 60; for (let i = 0; i < 16; i++) { const k = i * 3, h = j[k + 1] - s.y, w = (head ? (i === 2 ? 2.6 : i < 7 ? .9 : .3) : clamp(h / 1.3, .2, 1.3)); p[k] -= (s.vx * .8 + ix * w + rand(-.3, .3)) * d; p[k + 1] -= (iy * w) * d; p[k + 2] -= (s.vz * .8 + iz * w + rand(-.3, .3)) * d; }
    const r = RAG.map(([a, b]) => Math.hypot(j[a * 3] - j[b * 3], j[a * 3 + 1] - j[b * 3 + 1], j[a * 3 + 2] - j[b * 3 + 2])), o = { team: s.team, col: s.col, helm: s.helm, w: s.w, yaw: s.yaw, isP: s.isP, j, p, r, t: 0, eS: s.eS }; corpses.push(o); if (corpses.length > 44) corpses.shift(); return o;
  }
  function ragStep(o) {
    const { j, p, r } = o, d = 1 / 60; for (let i = 0; i < 48; i += 3) { const vx = (j[i] - p[i]) * .985, vy = (j[i + 1] - p[i + 1]) * .985, vz = (j[i + 2] - p[i + 2]) * .985; p[i] = j[i]; p[i + 1] = j[i + 1]; p[i + 2] = j[i + 2]; j[i] += vx; j[i + 1] += vy - 9.8 * d * d; j[i + 2] += vz; }
    for (let q = 0; q < 6; q++) {
      for (let c = 0; c < RAG.length; c++) { const a = RAG[c][0] * 3, b = RAG[c][1] * 3, dx = j[b] - j[a], dy = j[b + 1] - j[a + 1], dz = j[b + 2] - j[a + 2], l = Math.hypot(dx, dy, dz) || 1e-4, f = (l - r[c]) / l * .5; j[a] += dx * f; j[a + 1] += dy * f; j[a + 2] += dz * f; j[b] -= dx * f; j[b + 1] -= dy * f; j[b + 2] -= dz * f; }
      for (let i = 0; i < 16; i++) { const k = i * 3, g = World.height(j[k], j[k + 2]) + (i < 2 || i === 9 || i === 10 ? .13 : i === 2 ? .1 : i === 15 ? .03 : .06); if (j[k + 1] < g) { if (q === 0 && p[k + 1] - j[k + 1] > .06 && i < 2) { FX.dust(j[k], g, j[k + 2], 5); if (i === 1) Decals.add(j[k], j[k + 2], rand(.7, 1.2)); Snd.hit(j[k], j[k + 2], 1); } j[k + 1] = g; p[k] = lerp(p[k], j[k], .35); p[k + 2] = lerp(p[k + 2], j[k + 2], .35); p[k + 1] = j[k + 1]; } }
    }
  }
  /* ---- hasar ---- */
  function hurt(t, dmg, att, o = {}) {
    if (t.dead || G.state === 'over') return; const { zone = 'torso', dx = 0, dz = 0, arrow } = o; if (t.isP) { Player.onHurt(dmg, att, o); dmg = o.final ?? dmg; }
    t.hp -= dmg; t.flinch = 1; const im = clamp(dmg / 40, .3, 1.6); t.vx += dx * 1.7 * im; t.vz += dz * 1.7 * im; t.ovx += dx * 3.4 * im; t.ovz += dz * 3.4 * im; if (zone === 'leg') t.leg = 7; if (zone === 'arm') t.arm = 7; if (!t.isP && t.act !== 'swing' && dmg > 18) { t.act = 'stag'; t.t = 0; t.dur = .42; }
    const y = t.y + ({ head: 1.68, torso: 1.25, arm: 1.2, leg: .6 })[zone]; FX.blood(t.x, y, t.z, dx, dz, t.isP ? 0 : 10); Snd.hit(t.x, t.z, zone === 'head' || Math.random() < .6); if (Math.random() < .6) Snd.grunt(t.x, t.z, t.hp <= 0);
    if (dmg > 12) Decals.add(t.x + dx * .7 + rand(-.3, .3), t.z + dz * .7 + rand(-.3, .3), rand(.25, .6)); if (t.hp <= 0) die(t, att, o); else if (!t.isP && att && !att.dead && !arrow && Math.random() < .6) t.tgt = att;
  }
  function die(t, att, o = {}) {
    if (t.mount && !t.isP) { t.mount.rider = null; t.mount = null; }
    t.dead = true; t.hp = 0; t.tgt = null; t.resp = G.respawn + rand(0, 3); const k = (o.force || 2.2); t.body = corpse(t, (o.dx || 0) * k, .6, (o.dz || 0) * k, o.zone === 'head'); G.onKill(att, t, o); if (t.isP) Player.onDeath(att);
  }
  /* saldırı anında menzil + yön + blok kontrolü (botlar) */
  function strike(a) {
    const t = a.tgt; if (!t || t.dead) return; const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), wp = WEAPONS[a.w], f = fwd(a); if (Math.abs(t.y - a.y) > 2.4 || d > (a.mount ? 3.1 : wp.reach) || (d > .5 && (dx * f[0] + dz * f[1]) / d < .62)) return;
    const nx = dx / (d || 1), nz = dz / (d || 1), mx = (a.j[45] + a.x + t.x) / 3, mz = (a.j[47] + a.z + t.z) / 3;
    const r = t.isP ? Player.tryBlock(a, nx, nz) : botBlock(t, a, a.dir);
    if (r) { const s = WEAPONS[t.w].shield && !(t.isP && r === 2); s && Math.random() < .6 ? Snd.wood(mx, mz) : Snd.clang(mx, mz); FX.sparks(lerp(a.x, t.x, .65), t.y + 1.35, lerp(a.z, t.z, .65), 9); a.act = 'stag'; a.t = 0; a.dur = r === 2 ? 1 : .38; if (wp.heavy && !t.isP) { t.act = 'stag'; t.t = 0; t.dur = .6; } return; }
    const zone = a.dir === 2 ? (Math.random() < .6 ? 'head' : 'arm') : a.dir === 3 ? 'torso' : pick(['torso', 'torso', 'arm', 'leg', 'head']);
    hurt(t, wp.dmg * rand(.38, .62) * (zone === 'head' ? 1.4 : zone === 'torso' ? 1 : .7) * (t.isP ? G.diff.dmg : 1), a, { zone, dx: nx, dz: nz });
  }
  function botBlock(t, a, dir) { if (t.act !== 'block') return 0; const dx = a.x - t.x, dz = a.z - t.z, d = Math.hypot(dx, dz) || 1, f = fwd(t); if ((dx * f[0] + dz * f[1]) / d < .35) return 0; if (WEAPONS[t.w].shield || !a.isP) return 1; return dir === 3 ? Math.random() < .5 : t.side === (dir === 2 ? 2 : dir === 0 ? 1 : 0); }

  /* ---- bot aklı ---- */
  const inside = (x, z) => Math.abs(x) < 29 && Math.abs(z) > 78 ? Math.sign(z) : 0;
  function nearestEnemy(s, R) { let b = null, bd = R * R; for (const o of S) { if (o.team === s.team || o.dead || o.wall && !s.arch) continue; const dx = o.x - s.x, dz = o.z - s.z; let d = dx * dx + dz * dz; if (o.isP && !s.arch) d *= .8; if (d < bd) { bd = d; b = o; } } return b; }
  function startAct(s, a, d) { s.act = a; s.t = 0; s.dur = d; }
  /* atlı: hedefe dolu dizgin gir, geçerken vur, dönüp yeniden saldır */
  function cavBot(s, dt) {
    const h = s.mount; s.t += dt; s.cd -= dt; s.think -= dt; s.past = Math.max(0, (s.past || 0) - dt); if (s.think <= 0 || !s.obj) { s.think = rand(.3, .5); const e = nearestEnemy(s, 40); if (e && (!s.tgt || s.tgt.dead || Math.random() < .25)) s.tgt = e; if (s.tgt && (s.tgt.dead || Math.hypot(s.tgt.x - s.x, s.tgt.z - s.z) > 55 || inside(s.tgt.x, s.tgt.z))) s.tgt = null; if ((s.objT -= .4) < 0 || !s.obj) { s.obj = pick(FLAGS.filter(f => f.own !== s.team).concat(FLAGS[Math.random() * 4 | 0])); s.objT = rand(8, 14); s.ox = rand(-5, 5); s.oz = rand(-5, 5); } }
    const t = s.tgt; let gx = s.obj.x + s.ox, gz = s.obj.z + s.oz, want = 7, d = Math.hypot(gx - h.x, gz - h.z), td = 99; if (d < 8) want = 3; if (t) { const dx = t.x - h.x, dz = t.z - h.z; td = Math.hypot(dx, dz) || 1; gx = t.x - dz / td * 1.25 * s.sd; gz = t.z + dx / td * 1.25 * s.sd; want = 9.5; if (td < 2.9 && !s.past) s.past = rand(1.2, 2); }
    const ia = inside(h.x, h.z); if (ia) { gx = 0; gz = ia * (Math.abs(h.x) > 3 && Math.abs(h.z) > 85 ? 84 : 68); want = 5; } let df = angDiff(Math.atan2(-(gx - h.x), -(gz - h.z)), h.yaw); if (s.past > 0) { df = s.esc || 0; want = 9; } else s.esc = 0; if (Math.abs(df) > .9) want = Math.min(want, 4.6); const tr = clamp(df * 2.4, -1, 1) * lerp(2, 1.15, clamp(h.speed / 9)); h.yaw += tr * dt; h.turn = lerp(h.turn || 0, tr, damp(5, dt)); h.speed += clamp(want - h.speed, -5 * dt, 3.6 * dt);
    const nx = -Math.sin(h.yaw), nz = -Math.cos(h.yaw), ox = h.x, oz = h.z; h.x += nx * h.speed * dt; h.z += nz * h.speed * dt; World.collide(h, .75); if (Math.hypot(h.x - ox, h.z - oz) < h.speed * dt * .45) { h.speed *= .86; if ((s.stuck += dt) > .25) { s.stuck = 0; s.past = .8; s.esc = (Math.random() < .5 ? -1 : 1) * 1.2; } } h.y = lerp(h.y, World.height(h.x, h.z), damp(14, dt)); s.stepS += h.speed * dt; if (s.stepS > (h.speed > 6 ? 1.6 : 1)) { s.stepS = 0; Snd.hoof(h.x, h.z); if (h.speed > 6) FX.dust(h.x, h.y, h.z, 1, 1.3); }
    if (h.speed > 5.5) for (const o of S) { if (o.dead || o.team === s.team || o.wall || o.mount || o.tramp > G.time) continue; const ax = o.x - h.x - nx * .8, az = o.z - h.z - nz * .8; if (ax * ax + az * az > .8) continue; o.tramp = G.time + 1.5; h.speed *= .85; o.act = 'stag'; o.t = 0; o.dur = 1; hurt(o, o.isP ? 20 * G.diff.dmg : h.speed * 4.5, s, { dx: nx, dz: nz, force: h.speed * .5 }); if (o.isP) { o.vx += nx * 4; o.vz += nz * 4; } }
    s.x = h.x; s.z = h.z; s.y = h.y + .72 + (h.bob || 0); s.vx = nx * h.speed; s.vz = nz * h.speed; const ty = t && td < 9 ? Math.atan2(-(t.x - s.x), -(t.z - s.z)) : h.yaw; s.yaw = h.yaw + lerp(angDiff(s.yaw, h.yaw), clamp(angDiff(ty, h.yaw), -1.25, 1.25), damp(7, dt)); s.look = s.yaw;
    if (t && s.act === 'idle' && s.cd <= 0 && td < 3 + h.speed * .36) { const rel = angDiff(ty, h.yaw); s.dir = s.w === 'spear' ? 3 : rel > 0 ? 1 : 0; startAct(s, 'wind', t.isP ? .42 : .3); } if (s.act === 'wind' && s.t > s.dur && (td < 3.1 || s.t > s.dur + .7)) { startAct(s, 'swing', .3); s.hitDone = 0; } else if (s.act === 'swing') { if (!s.hitDone && s.t > s.dur * .4) { s.hitDone = 1; if (t) strike(s); } if (s.act === 'swing' && s.t > s.dur) { startAct(s, 'rec', .4); s.cd = rand(.8, 1.6); } } else if (s.act !== 'idle' && s.act !== 'wind' && s.t > s.dur) s.act = 'idle';
  }
  function ride(s) { let h = s.horse; if (!h || h.rider || h === (player && player.mount)) { if (Player.horses.length > 24) return; h = s.horse = Player.addHorse(s.x, s.z, s.yaw, Math.random() * 6 | 0, s.team); } h.x = s.x; h.z = s.z; h.y = World.height(s.x, s.z); h.yaw = s.yaw; h.speed = 0; h.rider = s; s.mount = h; s.past = 0; }
  function cavalry(n) { for (const t of [0, 1]) { const sg = t ? -1 : 1; S.filter(s => s.team === t && !s.isP && !s.arch).slice(-n).forEach((s, i) => { s.cav = true; s.kind = s.w = i % 2 ? 'sword' : 'spear'; s.helm = 'helm0'; s.x = (i % 2 ? 1 : -1) * (13 + i * 1.6); s.z = sg * 66; ride(s); }); } }
  function bot(s, dt) {
    if (s.mount) return cavBot(s, dt);
    s.t += dt; s.cd -= dt; s.think -= dt; s.leg = Math.max(0, s.leg - dt); s.arm = Math.max(0, s.arm - dt); let wx = 0, wz = 0, sp = 0, face = s.yaw;
    if (s.think <= 0) {
      s.think = rand(.25, .5); const e = nearestEnemy(s, s.arch ? (s.wall ? 62 : 48) : 15); if (e && (!s.tgt || s.tgt.dead || Math.random() < .5)) s.tgt = e; if (s.tgt && (s.tgt.dead || Math.hypot(s.tgt.x - s.x, s.tgt.z - s.z) > (s.arch ? 64 : 19))) s.tgt = null;
      if ((s.objT -= .4) < 0 || !s.obj) { let bs = -99; for (const f of FLAGS) { const q = -Math.hypot(f.x - s.x, f.z - s.z) / 45 + (f.own !== s.team ? 1.3 : -.2) + rand(1.1); if (q > bs) { bs = q; s.obj = f; } } s.objT = rand(5, 11); s.ox = rand(-6, 6); s.oz = rand(-6, 6); }
    }
    const t = s.tgt;
    if (s.arch) {
      const d = t ? Math.hypot(t.x - s.x, t.z - s.z) : 99; if (t && d < 3.6 && !s.wall) { s.w = 'sword'; s.noSh = 1; } else if (s.w !== 'bow' && d > 6) { s.w = 'bow'; s.act = 'idle'; }
      if (s.w === 'bow') {
        if (t) {
          face = Math.atan2(-(t.x - s.x), -(t.z - s.z)); const v = 44, hd = (t.y - s.y) + (t.mount ? .6 : 0); s.aimP = .5 * Math.asin(clamp(9.8 * d / (v * v), 0, .95)) + Math.atan2(hd, d) * .97;
          if (s.cd <= 0) { s.aim = Math.min(1, s.aim + dt / .9); s.noArrow = 0; if (s.aim >= 1 && Math.abs(angDiff(face, s.yaw)) < .15) { const e = t.isP ? G.diff.spread : .02, ya = s.yaw + rand(-e, e), pi = s.aimP + rand(-e, e) * .6, l = d / v; shoot(s, s.x - Math.sin(ya) * .5, s.y + 1.5, s.z - Math.cos(ya) * .5, -Math.sin(ya) * Math.cos(pi) * v + t.vx * .7 * (l > 0 ? 1 : 0), Math.sin(pi) * v, -Math.cos(ya) * Math.cos(pi) * v + t.vz * .7); s.cd = rand(1.6, 3.6); s.aim = 0; } }
          if (!s.wall && d > 38) { wx = t.x - s.x; wz = t.z - s.z; sp = 3; } else if (!s.wall && d < 11) { wx = s.x - t.x; wz = s.z - t.z; sp = 2.2; }
        } else s.aim = Math.max(0, s.aim - dt * 3);
      }
    }
    if (s.w !== 'bow' && t) {
      const dx = t.x - s.x, dz = t.z - s.z, d = Math.hypot(dx, dz), wp = WEAPONS[s.w], R = wp.reach; face = Math.atan2(-dx, -dz); const busy = t.isP && Player.attackers > G.diff.att && s.pTok === 0;
      if (s.act === 'idle' || s.act === 'block') {
        const keep = busy ? R + 1.6 : R - .55; if (d > keep) { wx = dx; wz = dz; sp = d > 5 ? 5 : 2.6; } else if (d < keep - .75) { wx = -dx; wz = -dz; sp = 1.5; } else { wx = -dz * s.sd; wz = dx * s.sd; sp = .9; if (Math.random() < dt * .6) s.sd *= -1; }
        if (s.act === 'idle' && s.cd <= 0 && d < R + .05 && !busy && Math.abs(t.y - s.y) < 2.5) { s.dir = s.w === 'spear' ? (Math.random() < .8 ? 3 : 2) : pick([0, 0, 1, 1, 2, 3]); startAct(s, 'wind', (t.isP ? G.diff.wind : .42) * (wp.heavy ? 1.3 : 1) * rand(.85, 1.15) * (s.arm ? 1.35 : 1)); if (!t.isP && t.act === 'idle' && Math.random() < .35 + t.skill * .2) { t.act = 'block'; t.t = 0; t.dur = .95; t.side = 0; } }
        if (s.act === 'idle' && t.isP && Player.threat > 0 && d < 3.6 && s.seen !== Player.swingId) { s.seen = Player.swingId; if (Math.random() < G.diff.block * (.6 + s.skill * .5) * (wp.shield ? 1.25 : 1)) { startAct(s, 'block', rand(.5, .95)); s.side = Player.threatSide; } }
      }
      if (s.act === 'wind') { if (d > R * .8) { wx = dx; wz = dz; sp = 2.4; } if (s.t > s.dur) { startAct(s, 'swing', .3); s.hitDone = 0; if (Math.hypot(s.x - Snd.L.x, s.z - Snd.L.z) < 5 && Math.random() < .4) Snd.grunt(s.x, s.z); } }
      else if (s.act === 'swing') { if (!s.hitDone && s.t > s.dur * .42) { s.hitDone = 1; strike(s); } if (s.act === 'swing' && s.t > s.dur) { startAct(s, 'rec', rand(.25, .45)); s.cd = rand(.5, 1.5) * (t.isP ? G.diff.cd : 1); } }
    }
    if (s.w !== 'bow' && !t && (s.act === 'wind' || s.act === 'swing')) s.act = 'idle';
    if ((s.act === 'rec' || s.act === 'stag' || s.act === 'block') && s.t > s.dur) s.act = 'idle'; if (s.act === 'stag') sp *= .2;
    if (!t && !s.wall && s.obj) { const gx = s.obj.x + s.ox, gz = s.obj.z + s.oz; wx = gx - s.x; wz = gz - s.z; const d = Math.hypot(wx, wz); sp = d > 9 ? 4.9 : d > 1.2 ? 2 : 0; if (sp) face = Math.atan2(-wx, -wz); }
    /* kaleye girip çıkarken kapıdan geç */
    const ia = inside(s.x, s.z), ib = t ? inside(t.x, t.z) : 0; if (sp && ia !== ib && !s.wall) { const g = ia || ib; if (ia) { if (Math.abs(s.x) > 3 && Math.abs(s.z) > 84) { wx = -s.x; wz = g * 84 - s.z; } else { wx = -s.x * .9; wz = -g * 6; } } else { wx = -s.x; wz = g * (Math.abs(s.x) > 3 ? 72 : 90) - s.z; } sp = Math.max(sp, 4); if (!t) face = Math.atan2(-wx, -wz); }
    if (s.wall) sp = 0; let l = Math.hypot(wx, wz); if (sp && l > .01) { wx /= l; wz /= l; if (s.sideT > 0) { s.sideT -= dt; const a = wx; wx = wx * .25 - wz * s.sd; wz = wz * .25 + a * s.sd; } } else sp = 0;
    if (s.leg) sp *= .62; sp *= .93 + s.skill * .14; const ac = damp(6, dt); s.vx += (wx * sp - s.vx) * ac; s.vz += (wz * sp - s.vz) * ac;
    const ox = s.x, oz = s.z; s.x += s.vx * dt; s.z += s.vz * dt; if (!s.wall) { World.collide(s, .34); s.y = lerp(s.y, World.height(s.x, s.z), damp(16, dt)); }
    if (sp > 1.5) { const mv = Math.hypot(s.x - ox, s.z - oz); s.stuck = mv < sp * dt * .35 ? s.stuck + dt : Math.max(0, s.stuck - dt); if (s.stuck > .5) { s.stuck = 0; s.sideT = rand(.8, 1.7); s.sd = Math.random() < .5 ? -1 : 1; } }
    s.yaw += angDiff(face, s.yaw) * damp(s.act === 'swing' ? 3 : 9, dt); s.look = face;
    s.stepS += Math.hypot(s.vx, s.vz) * dt; if (s.stepS > 1.5) { s.stepS = 0; Snd.step(s.x, s.z, 1, 1); if (Math.random() < .25 && World.dirtAt(s.x, s.z) > .5) FX.dust(s.x, s.y, s.z, 1); }
  }
  function separate() {
    for (let a = 0; a < S.length; a++) { const s = S[a]; if (s.dead || s.wall) continue; for (let b = a + 1; b < S.length; b++) { const o = S[b]; const dx = o.x - s.x; if (dx > .78 || dx < -.78) continue; const dz = o.z - s.z; if (dz > .78 || dz < -.78 || o.dead || o.wall) continue; const d = Math.hypot(dx, dz); if (d < .78 && d > 1e-3) { const k = (.78 - d) * .5 / d, sa = s.mount ? 0 : 1, sb = o.mount ? 0 : 1; s.x -= dx * k * sa; s.z -= dz * k * sa; o.x += dx * k * sb; o.z += dz * k * sb; } } }
  }
  /* ---- oklar / fırlatma baltası ---- */
  function shoot(s, x, y, z, vx, vy, vz, axe) { arrows.push({ s, team: s.team, x, y, z, vx, vy, vz, t: 0, axe, rot: 0, stuck: 0 }); if (arrows.length > 320) arrows.shift(); axe ? Snd.L : Snd.bow(x, z); }
  function segD(px, py, pz, ax, ay, az, bx, by, bz) { const dx = bx - ax, dy = by - ay, dz = bz - az, t = clamp(((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / (dx * dx + dy * dy + dz * dz + 1e-6)); return Math.hypot(px - ax - dx * t, py - ay - dy * t, pz - az - dz * t); }
  function stepArrows(dt) {
    for (let i = arrows.length - 1; i >= 0; i--) {
      const a = arrows[i]; a.t += dt; if (a.stuck) { if (a.t > 16) arrows.splice(i, 1); continue; } const ox = a.x, oy = a.y, oz = a.z; a.vy -= 9.8 * dt; a.x += a.vx * dt; a.y += a.vy * dt; a.z += a.vz * dt; a.rot += dt * 15;
      let hit = null; for (const o of S) { if (o.dead || o === a.s || o.team === a.team) continue; if (Math.abs(o.x - a.x) > 2 || Math.abs(o.z - a.z) > 2) continue; for (let q = 0; q < 4; q++) { const k = q / 3, px = lerp(ox, a.x, k), py = lerp(oy, a.y, k), pz = lerp(oz, a.z, k), h = py - o.y; if (h < 0 || h > 1.95) continue; const m = Math.hypot(px - o.x, pz - o.z); if (m < (h > 1.5 ? .17 : .3)) { hit = [o, h, px, py, pz]; break; } } if (hit) break; }
      if (hit) {
        const [o, h, px, py, pz] = hit, v = Math.hypot(a.vx, a.vz) || 1, nx = a.vx / v, nz = a.vz / v; const bl = o.isP ? Player.tryArrow(nx, nz, h) : WEAPONS[o.w].shield && o.act === 'block' && Math.random() < .8;
        if (bl) { Snd.wood(px, pz); FX.sparks(px, py, pz, 4); } else hurt(o, (a.axe ? 72 : 30 + Math.hypot(v, a.vy) * .55) * (h > 1.5 ? 2 : h < .8 ? .65 : 1) * (o.isP ? G.diff.dmg * .6 : 1), a.s, { zone: h > 1.5 ? 'head' : h < .8 ? 'leg' : 'torso', dx: nx * .7, dz: nz * .7, arrow: a.axe ? 'axe' : 'bow' });
        if (a.s.isP && !bl) Player.hitMark(h > 1.5); arrows.splice(i, 1); continue;
      }
      if (a.y < World.height(a.x, a.z) || World.solidAt(a.x, a.y, a.z)) { a.stuck = 1; a.t = 0; if (World.solidAt(a.x, a.y, a.z)) { a.x = lerp(a.x, ox, .5); a.y = lerp(a.y, oy, .5); a.z = lerp(a.z, oz, .5); } Snd.wood(a.x, a.z); if (Math.random() < .5) FX.dust(a.x, a.y, a.z, 1, .5); } else if (a.t > 7) arrows.splice(i, 1);
    }
  }
  function drawArrows() { const w = new THREE.Color(1, 1, 1); for (const a of arrows) { if (a.axe) { const v = Math.hypot(a.vx, a.vz) || 1, fx = a.vx / v, fz = a.vz / v, c = Math.cos(a.rot), s = Math.sin(a.rot); Parts.put('taxe', a.x, a.y + (a.stuck ? .1 : 0), a.z, a.x + fx * s, a.y + c + (a.stuck ? .1 : 0), a.z + fz * s, fx * c, -s, fz * c, w); } else { const v = Math.hypot(a.vx, a.vy, a.vz), q = a.stuck ? .55 : .7; Parts.put('arrow', a.x - a.vx / v * q, a.y - a.vy / v * q, a.z - a.vz / v * q, a.x, a.y, a.z, 1, .2, 0, w); } } }

  /* ---- yaşam döngüsü ---- */
  function spawn(s, at) {
    const sg = s.team ? -1 : 1; if (!at && !s.isP && Math.random() < .55) { const o = FLAGS.filter(f => f.own === s.team && !f.cont); if (o.length) { o.sort((a, b) => (a.z - b.z) * sg); at = o[Math.random() * Math.min(2, o.length) | 0]; } }
    if (at) { const a = rand(6.28), r = rand(4, 8); s.x = at.x + Math.cos(a) * r; s.z = at.z + Math.sin(a) * r + sg * 3; } else { s.x = rand(-7, 7); s.z = sg * rand(84, 99); }
    s.y = 99; const q = { x: s.x, z: s.z, y: World.height(s.x, s.z) }; World.collide(q, .5); s.x = q.x; s.z = q.z; s.y = World.height(s.x, s.z); s.vx = s.vz = s.vy = 0; s.yaw = s.team ? Math.PI : 0; s.hp = 100; s.dead = false; s.act = 'idle'; s.tgt = s.obj = null; s.leg = s.arm = 0; s.aim = 0; s.body = null; s.cd = rand(.3, 1); if (s.arch) s.w = 'bow';
  }
  function setup(size, pTeam) {
    S.length = corpses.length = arrows.length = 0; player = null; const per = size / 2 | 0;
    for (const t of [0, 1]) {
      const sg = t ? -1 : 1; for (let i = 0; i < per; i++) { if (t === pTeam && i === 0) { player = make(t, false, true); S.push(player); continue; } const s = make(t, i % 5 === 4); S.push(s); spawn(s); s.z = sg * (82 - 14 + (i / 10 | 0) * 1.7); s.x = (i % 10 - 4.5) * 1.5 + rand(-.3, .3); if (i / 10 > 5) s.z = sg * (84 + (i / 10 - 5) * 1.7); s.y = World.height(s.x, s.z); }
      for (const x of [-22, -12, 12, 22]) { const s = make(t, true); s.wall = 1; S.push(s); spawn(s); s.x = x; s.z = sg * 78.5; s.y = 9.5; s.home = [x, sg * 78.5]; }
    }
    return player;
  }
  function update(dt) {
    for (const s of S) { if (s.isP) continue; if (s.dead) { s.resp -= dt; if (s.resp <= 0 && G.state !== 'over') { spawn(s); if (s.home) { s.x = s.home[0]; s.z = s.home[1]; s.y = 9.5; } else if (s.cav) ride(s); } continue; } bot(s, dt); }
    separate(); stepArrows(dt); for (const s of S) if (!s.dead && !s.isP) pose(s, dt);
    for (const c of corpses) { c.t += dt; if (c.t < 4) { c.ac = Math.min(.05, (c.ac || 0) + dt); while (c.ac > 1 / 60) { c.ac -= 1 / 60; ragStep(c); } } }
  }
  function render() { Parts.begin(); const c = G.camera, e = c.matrixWorld.elements, px = c.position.x, pz = c.position.z, fx = -e[8], fz = -e[10];
    const see = (x, z) => { const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz); if (d > 14 && dx * fx + dz * fz < -4) return false; Parts.far = d > 12; Parts.mid = d > 4.2; Parts.faint = d > 25; Parts.near = d < 5.5; return true; };
    for (const s of S) if (!s.dead) { if (s.isP) { Parts.far = Parts.mid = Parts.faint = false; Parts.near = true; Parts.blood = s.blood; draw(s, s.j); Parts.blood = null; } else if (see(s.x, s.z)) draw(s, s.j); } for (const o of corpses) if (see(o.j[0], o.j[2])) draw(o, o.j, true); if (api.hero) { Parts.far = Parts.mid = Parts.faint = false; Parts.near = true; draw(api.hero, api.hero.j); } Parts.far = Parts.mid = Parts.near = Parts.faint = false; drawArrows(); }
  const api = { hero: null, make, cavalry, S, corpses, setup, update, render, pose, hurt, spawn, shoot, botBlock, fwd, segD, get player() { return player; } }; return api;
})();
