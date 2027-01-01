/* Oyuncu: fiziksel kılıç, yönlü savunma, yay, yaralanma, at */
'use strict';
const Player = (() => {
  const V = () => new THREE.Vector3(), cam = { yaw: 0, pitch: 0, roll: 0, shake: 0, fov: 69 }, K = {}, M = { l: false, r: false };
  let s = null, P = null, eye = V(), q = new THREE.Quaternion(), horses = [];
  const fresh = () => ({ ax: .45, ay: .1, vx: 0, vy: 0, tx: .45, ty: .1, en: 0, gx: 0, gy: 0, gEn: 0, gT: 9, thr: 0, thV: 0, thT: 0, auto: null, side: 1, press: 0, moved: 0, stam: 1, bleed: 0, band: 3 + (G.has('p_band') ? 2 : 0), bandT: 0, axes: 3, arrows: 24 + (G.has('p_ok') ? 16 : 0), bx: .45, by: .1, stick: 0, coast: 0, draw: 0, hold: 0, land: 0, lag: 0, lagY: 0, hitSet: new Set(), tip: V(), hilt: V(), speed: 0, step: 0, kick: 0, sw: 0, rest: 0, cry: 0, hurtT: 0 });
  const api = { attackers: 0, threat: 0, threatSide: 0, swingId: 0, cam, K, M, horses, eye, get s() { return s; }, get p() { return P; } };
  const wp = () => WEAPONS[s.w], can = () => s && !s.dead && G.state === 'play';

  api.spawn = (S0, at, main) => { s = S0; s.main = main; Army.spawn(s, at); s.w = main; P = fresh(); s.pH = V(); s.pB = V(); s.pL = V(); s.pUp = [0, 1, 0]; s.pR = [1, 0, 0]; s.pSh = [0, 0, -1]; s.edge = [1, 0, 0]; s.blood = new THREE.Color(0, 0, 0); s.mount = null; cam.yaw = s.yaw; cam.pitch = 0; M.l = M.r = false; s.kick = 0; update(.001); };
  api.makeHorses = scene => { for (const h of horses) scene.remove(h.mesh); horses.length = 0; api.scene = scene; for (const [x, z, c] of [[13, 86, 0], [-13, 86, 3], [8, 58, 2], [13, -86, 1], [-13, -86, 4], [-8, -58, 5]]) api.addHorse(x, z, z > 0 ? 0 : Math.PI, c); };
  api.addHorse = (x, z, yaw, coat, team) => { const h = { x, z, y: World.height(x, z), yaw, speed: 0, mesh: makeHorse(coat, team), rider: null }; api.scene.add(h.mesh); horses.push(h); animHorse(h, .001); return h; };

  /* ---- fare = el ---- */
  api.look = (dx, dy) => {
    if (!can()) return; const sens = .0021 * G.opt.sens, melee = s.w !== 'bow'; let k = 1;
    if (melee && M.l && !P.auto) { P.tx = clamp(P.tx + dx * .0052 * G.opt.sens, -1.1, 1.1); P.ty = clamp(P.ty - dy * .0052 * G.opt.sens, -1, 1); P.moved += Math.abs(dx) + Math.abs(dy); k = .3; }
    else if (melee && M.r) { P.gx = clamp(P.gx + dx * .006 * G.opt.sens, -1, 1); P.gy = clamp(P.gy - dy * .006 * G.opt.sens, -.3, 1); k = .55; }
    else if (!melee) k = lerp(1, .5, M.r ? 1 : P.draw * .5);
    cam.yaw -= dx * sens * k; cam.pitch = clamp(cam.pitch - dy * sens * k, -1.35, 1.35); P.lag = clamp(P.lag + dx * .0006, -.1, .1); P.lagY = clamp(P.lagY + dy * .0006, -.1, .1);
  };
  api.down = b => { if (!can() || P.bandT || P.sw > 0) return; if (b === 0) { M.l = true; P.press = 0; P.moved = 0; if (s.w !== 'bow') { P.auto = null; P.tx = P.side * .85; P.ty = .32; newSwing(); } } if (b === 2) { M.r = true; P.gT = 0; P.gx *= .2; P.gy = 0; } };
  api.up = b => { if (b === 0 && M.l) { M.l = false; if (can()) { if (s.w === 'bow') loose(); else if (P.press < .22 && P.moved < 45) swing(); else P.coast = .32; } } if (b === 2) M.r = false; };
  function newSwing() { P.hitSet.clear(); api.swingId++; }
  function swing() { if (!s.mount && !s.air) { s.vx -= Math.sin(cam.yaw) * 1.3; s.vz -= Math.cos(cam.yaw) * 1.3; } const d = P.side; P.side = -d; P.auto = { t: 0, a: [d * .95, .5], b: [-d * .95, -.3] }; newSwing(); }
  api.overhead = () => { if (can() && s.w !== 'bow') { P.auto = { t: 0, v: 1, a: [-.05, 1], b: [-.05, -.85] }; newSwing(); } };
  api.thrust = () => { if (can() && s.w !== 'bow' && P.thT <= 0 && P.stam > .06) { P.thT = .42; P.stam -= .07; newSwing(); } };
  api.equip = w => { if (can() && s.w !== w && !P.bandT) { P.sw = .5; P.next = w; M.l = M.r = false; P.auto = null; P.draw = 0; s.aim = 0; } };
  api.key = c => {
    if (!can()) return; if (c === 'Space' && !s.air && !s.mount && P.stam > .1) { s.vy = 4.3; s.air = 1; P.stam -= .09; }
    if (c === 'Digit1') api.equip(s.main); if (c === 'Digit2') api.equip('bow'); if (c === 'KeyV') api.thrust(); if (c === 'KeyQ') api.overhead(); if (c === 'KeyF') kick(); if (c === 'KeyG') throwAxe(); if (c === 'KeyR') cry(); if (c === 'KeyE') mount();
  };
  function kick() { if (P.kick > 0 || P.stam < .12 || s.mount) return; P.kick = .55; P.stam -= .12; setTimeout(() => { if (!can()) return; const f = Army.fwd(s); for (const o of Army.S) { if (o.dead || o.team === s.team) continue; const dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz); if (d < 1.75 && (dx * f[0] + dz * f[1]) / d > .7) { o.vx += f[0] * 7; o.vz += f[1] * 7; o.act = 'stag'; o.t = 0; o.dur = 1.05; o.flinch = 1; o.hp -= 6; Snd.hit(o.x, o.z); Snd.grunt(o.x, o.z); cam.shake = .25; if (o.hp <= 0) Army.hurt(o, 1, s, { dx: f[0], dz: f[1] }); break; } } }, 190); }
  function throwAxe() { if (P.axes < 1) return G.toast('Fırlatma baltası kalmadı'); if (P.rest > 0) return; P.axes--; P.rest = .7; const d = V().set(0, .06, -1).applyQuaternion(q).normalize(); Army.shoot(s, eye.x + d.x * .5, eye.y - .1 + d.y * .5, eye.z + d.z * .5, d.x * 21 + s.vx, d.y * 21, d.z * 21 + s.vz, true); P.auto = { t: .12, a: [.3, .9], b: [0, -.4] }; P.hitSet.clear(); }
  function cry() { if (P.cry > 0) return; P.cry = 20; Snd.cry(s.x, s.z); for (const o of Army.S) if (!o.dead && Math.hypot(o.x - s.x, o.z - s.z) < 16) { if (o.team === s.team) { o.hp = Math.min(100, o.hp + 20); o.cd = 0; o.skill = Math.min(1, o.skill + .15); } else if (Math.hypot(o.x - s.x, o.z - s.z) < 7) { o.act = 'stag'; o.t = 0; o.dur = .5; } } P.stam = Math.min(1, P.stam + .25); G.toast('Savaş narası: yakındaki dostların canlandı'); }
  function mount() { if (s.mount) { const h = s.mount; s.mount = null; const c = Math.cos(h.yaw), n = Math.sin(h.yaw); s.x -= c * 1.1; s.z += n * 1.1; s.vx = s.vz = 0; return; } let b = null, bd = 2.9; for (const h of horses) { if (h.rider) continue; const d = Math.hypot(h.x - s.x, h.z - s.z); if (d < bd) { bd = d; b = h; } } if (b) { s.mount = b; cam.yaw = b.yaw + angDiff(cam.yaw, b.yaw); } }
  api.nearHorse = () => s && !s.mount && horses.some(h => !h.rider && Math.hypot(h.x - s.x, h.z - s.z) < 2.9);
  function loose() { if (P.draw > .25 && P.arrows > 0) { const w = P.draw, sp = 16 + 40 * w, sway = P.sway || [0, 0], d = V().set(sway[0], sway[1] + .012, -1).applyQuaternion(q).normalize(); Army.shoot(s, eye.x + d.x * .6, eye.y - .04 + d.y * .6, eye.z + d.z * .6, d.x * sp + s.vx * .6, d.y * sp, d.z * sp + s.vz * .6); P.arrows--; P.stam -= .04; cam.shake = .12; P.rest = .45; } P.draw = 0; P.hold = 0; s.aim = 0; }

  /* ---- savunma ---- */
  const dirMatch = d => G.opt.assist || (d === 3 ? true : d === 2 ? P.gy > .3 : d === 0 ? P.gx < .3 && P.gy < .7 : P.gx > -.3 && P.gy < .7);
  api.tryBlock = (a, nx, nz) => {
    if (s.w === 'bow' || P.bandT) return 0; const f = [-Math.sin(cam.yaw), -Math.cos(cam.yaw)], front = -(nx * f[0] + nz * f[1]); if (front < .3) return 0;
    const blade = P.en > .5 && P.speed > 7 && front > .7; if (!blade && P.gEn < .45) return 0;
    const sh = wp().shield && !blade, ok = blade || sh || dirMatch(a.dir), parry = blade || (P.gT < .3 && ok); if (!ok) { P.half = 1; return 0; }
    const cost = (sh ? .1 : .14) * (WEAPONS[a.w].heavy ? 2 : 1) * (parry ? .2 : 1); P.stam -= cost; cam.shake = parry ? .22 : .38; P.gx += rand(-.15, .15); P.vx *= -.4; if (P.stam < 0) { P.stam = 0; G.toast('Nefesin tükendi, savunman kırıldı'); return 0; } if (parry) { G.hint('Savuşturdun. Karşı saldırı zamanı!'); G.slow = .07; } return parry ? 2 : 1;
  };
  api.tryArrow = (nx, nz, h) => { const f = -(nx * -Math.sin(cam.yaw) + nz * -Math.cos(cam.yaw)); if (wp().shield && f > .25 && (P.gEn > .4 || (h > .8 && h < 1.35 && f > .8))) { cam.shake = .3; P.stam -= .05; return true; } return false; };
  api.onHurt = (d, a, o) => { if (P.half) { P.half = 0; d *= .5; o.final = d; } cam.shake = Math.min(1, .4 + d / 60); P.hurtT = 1; P.bandT = 0; if (d > 14) P.bleed = Math.min(3, P.bleed + .8); if (a) { const rel = angDiff(Math.atan2(-(a.x - s.x), -(a.z - s.z)), cam.yaw); cam.roll += Math.sin(rel) * .12; G.hurtDir(-rel); } };
  api.onDeath = a => { M.l = M.r = false; if (s.mount) s.mount = null; G.playerDied(a); };
  api.hitMark = head => { G.hitMark(head); };

  /* ---- namlunun bedenlerle çarpışması ---- */
  const A = V(), B = V(), C = V(), D = V();
  function segseg(p1, q1, p2, q2) { const d1x = q1.x - p1.x, d1y = q1.y - p1.y, d1z = q1.z - p1.z, d2x = q2.x - p2.x, d2y = q2.y - p2.y, d2z = q2.z - p2.z, rx = p1.x - p2.x, ry = p1.y - p2.y, rz = p1.z - p2.z, a = d1x * d1x + d1y * d1y + d1z * d1z + 1e-6, e = d2x * d2x + d2y * d2y + d2z * d2z + 1e-6, f = d2x * rx + d2y * ry + d2z * rz, c = d1x * rx + d1y * ry + d1z * rz, b = d1x * d2x + d1y * d2y + d1z * d2z, den = a * e - b * b; let u = den > 1e-6 ? clamp((b * f - c * e) / den) : 0, t = (b * u + f) / e; if (t < 0) { t = 0; u = clamp(-c / a); } else if (t > 1) { t = 1; u = clamp((b - c) / a); } return [Math.hypot(rx + d1x * u - d2x * t, ry + d1y * u - d2y * t, rz + d1z * u - d2z * t), u]; }
  const ZONES = [['head', 1, 2, .15], ['arm', 3, 5, .085], ['arm', 5, 7, .08], ['arm', 4, 6, .085], ['arm', 6, 8, .08], ['torso', 0, 1, .235], ['leg', 9, 11, .11], ['leg', 10, 12, .11], ['leg', 11, 13, .09], ['leg', 12, 14, .09]];
  function swordHits(h0, t0, h1, t1, dt) {
    const w = wp(), th = P.thT > 0; if (P.en < .5 && !th) return; if (!th && (P.auto ? P.auto.t < .2 : M.l && P.press < .14)) return; const min = th ? 1.6 : 4.2; if (P.speed < min) { if (P.speed < 2.5 && !th) P.hitSet.clear(); return; }
    for (const o of Army.S) {
      if (o.dead || o.team === s.team || P.hitSet.has(o) || Math.abs(o.x - s.x) > 3.6 || Math.abs(o.z - s.z) > 3.6) continue; let z = null, pt = 0, sub = 0;
      for (let k = 1; k <= 5 && !z; k++) { const f = k / 5; A.lerpVectors(h0, h1, f); B.lerpVectors(t0, t1, f); for (const Z of ZONES) { C.fromArray(o.j, Z[1] * 3); D.fromArray(o.j, Z[2] * 3); if (Z[0] === 'head') C.lerp(D, .45); const [d, u] = segseg(A, B, C, D); if (d < Z[3] + .03) { z = Z[0]; pt = u; sub = f; break; } } }
      if (!z) continue; P.hitSet.add(o); const hx = lerp(A.x, B.x, pt), hy = lerp(A.y, B.y, pt), hz = lerp(A.z, B.z, pt), dx = o.x - s.x, dz = o.z - s.z, d = Math.hypot(dx, dz) || 1, dir = th ? 3 : (-P.vy > Math.abs(P.vx) * 1.2 ? 2 : P.vx < 0 ? 0 : 1);
      if (Army.botBlock(o, s, dir)) { const sh = WEAPONS[o.w].shield; sh ? Snd.wood(hx, hz) : Snd.clang(hx, hz); FX.sparks(hx, hy, hz, 14); cam.shake = .35; P.vx *= -.75; P.vy *= -.5; cam.roll -= Math.sign(P.ax || 1) * .035; cam.pitch += .012; P.tx = P.ax; P.ty = P.ay; P.auto = null; P.thT = 0; P.stam -= .05; if (w.heavy && P.speed > 9) { o.act = 'stag'; o.t = 0; o.dur = .9; G.hint('Savunmasını kırdın'); } return; }
      /* hasar = hız² payı × bölge × namlunun neresi değdi × binicilik */
      const v = clamp(P.speed * (th ? 2.1 * w.th : 1) / 11, .15, 1.65), edge = lerp(.5, 1, smooth(.1, .55, pt)), dmg = w.dmg * Math.pow(v, 1.25) * edge * ({ head: 2, torso: 1, arm: .62, leg: .62 })[z] * (o.act === 'stag' ? 1.25 : 1);
      Army.hurt(o, dmg, s, { zone: z, dx: lerp(dx / d, -(P.vx) * .05 * Math.cos(cam.yaw), .4), dz: dz / d, force: 2 + v * 1.6 }); FX.blood(hx, hy, hz, dx / d, dz / d, 8 + v * 8 | 0); G.hitMark(z === 'head', dmg, z); cam.shake = .14 + v * .22; G.slow = .018 + v * .024; P.vx *= .2; P.vy *= .2; P.stick = z === 'torso' ? .11 : .06; if (o.dead) G.slow = z === 'head' ? .11 : .07; cam.roll += Math.sign(P.ax || 1) * .018 * v; s.blood.r = Math.min(1, s.blood.r + .12 * v); cam.pitch += rand(-.008, .004) * v; Snd.impact(hx, hz, v, z === 'head');
    }
    /* namlu namluya */
    for (const o of Army.S) { if (o.dead || o.team === s.team || o.act !== 'swing' || o.hitDone || o.tgt !== s || P.hitSet.has(o)) continue; C.fromArray(o.j, 24); D.fromArray(o.j, 45); if (segseg(h1, t1, C, D)[0] < .2) { P.hitSet.add(o); o.hitDone = 1; o.act = 'stag'; o.t = 0; o.dur = .7; P.vx *= -.3; cam.shake = .3; Snd.clang(t1.x, t1.z, 1.2); FX.sparks(D.x, D.y, D.z, 16); } }
  }

  /* ---- her kare ---- */
  const up = V(), rt = V(), fw = V(), H = V(), Bd = V(), t1 = V(), h0 = V(), tp0 = V(), rest = V();
  function update(dt) {
    if (!s || s.dead) return; const w = wp(), bow = s.w === 'bow'; for (const k of ['rest', 'cry', 'kick']) P[k] = Math.max(0, P[k] - dt); s.leg = Math.max(0, s.leg - dt); s.arm = Math.max(0, s.arm - dt); P.gT += dt; P.hurtT = Math.max(0, P.hurtT - dt * 1.5); if (M.l) P.press += dt;
    if (P.sw > 0) { const o = P.sw; P.sw -= dt; if (o > .25 && P.sw <= .25) { s.w = P.next; P.draw = 0; } }
    /* sargı: 3 / H basılı tut */
    if ((K.Digit3 || K.KeyH || K.touchBand) && P.band > 0 && (s.hp < 99 || P.bleed > 0) && !s.air) { P.bandT += dt; M.l = M.r = false; if (P.bandT > 1.9) { P.bandT = 0; K.Digit3 = K.KeyH = K.touchBand = false; P.band--; s.hp = Math.min(100, s.hp + 55); P.bleed = 0; s.leg = s.arm = 0; G.toast('Yaranı sardın'); } } else P.bandT = 0;
    if (P.bleed > 0) { s.hp -= P.bleed * .9 * dt; P.bleed = Math.max(0, P.bleed - dt * .05); if (s.hp <= 0) { Army.hurt(s, 1, null, {}); return; } }
    /* yürüyüş: ivme, geri adım yavaş, nefes */
    let f = (K.KeyW || K.ArrowUp ? 1 : 0) - (K.KeyS || K.ArrowDown ? 1 : 0), r = (K.KeyD || K.ArrowRight ? 1 : 0) - (K.KeyA || K.ArrowLeft ? 1 : 0); if (K.joy) { r = K.joy[0]; f = -K.joy[1]; }
    const l = Math.hypot(f, r), sprint = (K.ShiftLeft || K.ShiftRight || (K.joy && l > .93)) && f > .5 && P.stam > .02 && !M.r && !P.bandT; if (l > 1) { f /= l; r /= l; } const cr = K.KeyZ || K.KeyC || K.touchCr; s.crouch += ((cr && !s.mount ? 1 : 0) - s.crouch) * damp(10, dt);
    if (s.mount) {
      const h = s.mount, top = sprint ? 13.5 : 7.5; h.speed += clamp((f > 0 ? top * f : 0) - h.speed, -(f < 0 ? 9 : 2.2) * dt, 4.2 * dt); if (f < 0 && h.speed < .3) h.speed = Math.max(-1.3, h.speed - 2 * dt); const turn = -r * lerp(1.9, .85, clamp(h.speed / 12)) * dt * (h.speed > .2 || f ? 1 : .6); h.yaw += turn; h.turn = lerp(h.turn || 0, turn / dt * .8, damp(5, dt)); cam.yaw += turn; cam.roll += -turn * .5;
      const nx = -Math.sin(h.yaw), nz = -Math.cos(h.yaw), ox = h.x, oz = h.z; h.x += nx * h.speed * dt; h.z += nz * h.speed * dt; World.collide(h, .75); const mv = Math.hypot(h.x - ox, h.z - oz); if (mv < Math.abs(h.speed) * dt * .5) h.speed *= .9; h.y = lerp(h.y, World.height(h.x, h.z), damp(14, dt)); P.step += Math.abs(h.speed) * dt; if (P.step > (h.speed > 6 ? 1.5 : .9)) { P.step = 0; Snd.hoof(h.x, h.z); if (h.speed > 6) FX.dust(h.x, h.y, h.z, 2, 1.3); }
      if (h.speed > 5) for (const o of Army.S) { if (o.dead || o.team === s.team || o.wall) continue; const dx = o.x - h.x - nx * .8, dz = o.z - h.z - nz * .8; if (dx * dx + dz * dz < 1.1 && !(o.tramp > G.time)) { o.tramp = G.time + 1; h.speed *= .8; cam.shake = .4; Army.hurt(o, h.speed * 8, s, { dx: nx, dz: nz, force: h.speed * .6 }); o.act = 'stag'; o.t = 0; o.dur = 1.2; } }
      s.x = h.x; s.z = h.z; s.y = h.y + .72 + (h.bob || 0); s.vx = nx * h.speed; s.vz = nz * h.speed; s.yaw = h.yaw + clamp(angDiff(cam.yaw, h.yaw), -1, 1);
    } else {
      let sp = sprint ? 5.7 : 3.1; if (f < 0) sp *= .62; else if (!f) sp *= .8; if (s.crouch > .5) sp *= .5; if (s.leg) sp *= .62; if (M.r || P.draw > .1) sp *= .62; if (P.bandT) sp *= .35; if (w.heavy) sp *= .94; sp *= .8 + .2 * smooth(0, .25, P.stam); const c = Math.cos(cam.yaw), n = Math.sin(cam.yaw), wx = (r * c - f * n) * sp, wz = (-r * n - f * c) * sp, ac = damp(s.air ? .6 : l > .1 ? 6.5 : 9, dt); s.vx += (wx - s.vx) * ac; s.vz += (wz - s.vz) * ac;
      s.x += s.vx * dt; s.z += s.vz * dt; World.collide(s, .32); for (const h of horses) { const dx = s.x - h.x, dz = s.z - h.z, d = Math.hypot(dx, dz); if (d < .85 && d > .01) { s.x = h.x + dx / d * .85; s.z = h.z + dz / d * .85; } }
      const g = World.height(s.x, s.z); if (s.air) { s.vy -= 11.5 * dt; s.y += s.vy * dt; if (s.y <= g) { s.y = g; s.air = 0; P.land = clamp(-s.vy / 6); cam.shake = .15; Snd.step(s.x, s.z, 1, 1); } } else s.y = lerp(s.y, g, damp(20, dt)); s.yaw = cam.yaw;
      P.step += Math.hypot(s.vx, s.vz) * dt; if (P.step > (sprint ? 1.75 : 1.25) && !s.air) { P.step = 0; Snd.step(s.x, s.z, sprint, 1); Snd.cloth(sprint ? 1.5 : .8); }
    }
    if (sprint && !s.mount) P.stam -= dt * .085; const eng = bow ? 0 : (M.l || P.auto || P.thT > 0 || P.coast > 0) ? 1 : 0; if (P.coast > 0) P.coast -= dt; if (!sprint && !eng) P.stam += dt * (M.r ? .05 : .17) * (l > .1 ? .75 : 1); P.stam = clamp(P.stam); if (P.stam < .35) Snd.breath(1 - P.stam * 2);

    /* kol yayları: silahın ağırlığı hissedilir */
    if (P.auto) { const a = P.auto; a.t += dt * (w.k / 14.5) * (s.arm ? .8 : 1); const go = a.t > .2; P.tx = go ? a.b[0] : a.a[0]; P.ty = go ? a.b[1] : a.a[1]; if (a.t > .5) P.auto = null; }
    P.en += (eng - P.en) * damp(eng ? 15 : 7, dt); P.gEn += ((M.r && !bow && !M.l && !P.auto ? 1 : 0) - P.gEn) * damp(16, dt);
    const k = w.k * (P.stick > 0 ? .3 : 1) * (s.arm ? .72 : 1) * (.62 + .38 * smooth(0, .35, P.stam)); for (let i = 0; i < 4; i++) { const e = dt / 4; P.vx += (k * k * (P.tx - P.ax) - 1.22 * k * P.vx) * e; P.vy += (k * k * (P.ty - P.ay) - 1.22 * k * P.vy) * e; P.ax += P.vx * e; P.ay += P.vy * e; const wl = damp(k * 2.1, e); P.bx += (P.ax - P.bx) * wl; P.by += (P.ay - P.by) * wl; } if (P.auto && P.auto.v) { P.ax = lerp(P.ax, -.05, damp(18, dt)); P.vx = 0; P.bx = P.ax; } if (P.stick > 0) P.stick -= dt;
    if (P.thT > 0) P.thT -= dt; const tg = P.thT > .3 ? -.55 : P.thT > .08 ? 1 : 0; P.thV += (700 * (tg - P.thr) - 42 * P.thV) * dt; P.thr += P.thV * dt; if (P.thT > .2 && P.thT - dt <= .28 && !s.mount && !s.air) { s.vx -= Math.sin(cam.yaw) * dt * 34; s.vz -= Math.cos(cam.yaw) * dt * 34; }
    P.lag *= 1 - damp(9, dt); P.lagY *= 1 - damp(9, dt); P.land *= 1 - damp(7, dt);

    /* kamera */
    cam.shake *= 1 - damp(7, dt); cam.roll *= 1 - damp(6, dt); const T = G.time, sh = cam.shake, br = Math.sin(T * (1.5 + (1 - P.stam) * 3)) * (.003 + (1 - P.stam) * .007), run = clamp(s.speed / 5.5) * (s.mount ? 0 : 1), sens = G.opt.bob;
    const E = new THREE.Euler(cam.pitch + br + (Math.sin(T * 61) * sh * .03 + Math.cos(s.ph * 2) * .006 * run) * sens, cam.yaw + Math.sin(T * 53) * sh * .025 * sens, cam.roll + (Math.sin(s.ph) * .009 * run - P.vx * .0021 * P.en) * sens, 'YXZ'); q.setFromEuler(E);
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), lean = -.1 - .1 * run - Math.max(0, -cam.pitch) * .06; eye.set(s.x + lean * n + Math.cos(s.yaw) * Math.sin(s.ph) * .018 * run * sens, s.y + 1.665 - s.crouch * .36 - P.land * .16 + Math.cos(s.ph * 2) * .026 * run * sens, s.z + lean * c);
    G.camera.position.copy(eye); G.camera.quaternion.copy(q); cam.fov += ((bow && M.r ? 44 : bow && P.draw > .2 ? 62 : sprint || (s.mount && s.mount.speed > 8) ? 75 : 69) - cam.fov) * damp(7, dt); G.camera.fov = cam.fov;
    up.set(0, 1, 0).applyQuaternion(q); rt.set(1, 0, 0).applyQuaternion(q); fw.set(0, 0, -1).applyQuaternion(q);

    /* el ve namlu hedefi (kamera uzayı) */
    const low = clamp(P.bandT * 4) + (P.sw > 0 ? Math.sin(P.sw / .5 * Math.PI) : 0), bobx = Math.sin(s.ph) * .014 * run, boby = Math.abs(Math.cos(s.ph)) * .02 * run; s.pFree = true;
    if (bow) {
      if (M.l && P.arrows > 0 && P.rest <= 0) { if (P.draw === 0) Snd.draw(); P.draw = Math.min(1, P.draw + dt / (s.arm ? 1.6 : 1.05)); P.hold += P.draw >= 1 ? dt : 0; P.stam = Math.max(0, P.stam - dt * .05); } else if (!M.l) P.draw = 0;
      const tr = P.draw * (.0016 + .012 * clamp((P.hold - 1.6) / 3) + .009 * (1 - P.stam) + run * .01) * ((K.ShiftLeft && P.stam > .1) ? .25 : 1); P.sway = [Math.sin(T * 1.7) * tr * 1.3 + Math.sin(T * 13) * tr * .35, Math.cos(T * 1.3) * tr + Math.sin(T * 17) * tr * .3]; const a = smooth(0, .3, P.draw);
      H.set(lerp(-.16, -.015, a) - P.lag + P.sway[0] * .5, lerp(-.34, -.075, a) + P.lagY - low * .35 + boby + P.sway[1] * .5, lerp(-.36, -.47, a)); s.pL.copy(H).applyQuaternion(q).add(eye); const u = V().set(lerp(.5, .16, a), 1, lerp(-.25, 0, a)).normalize().applyQuaternion(q); s.pUp = [u.x, u.y, u.z]; s.pR = [rt.x, rt.y, rt.z];
      H.set(lerp(.14, .085, a) + bobx, lerp(-.36, -.135, a) - low * .3, lerp(-.3, lerp(-.3, -.12, P.draw), a)); s.pH.copy(H).applyQuaternion(q).add(eye); s.pB.copy(fw); s.aim = a > .05 ? P.draw + .11 : 0; s.noArrow = P.arrows < 1; s.pTwist = -.75 * a; P.speed = 0; Snd.whoosh(0);
    } else {
      const R = Math.min(1, Math.hypot(P.ax, P.ay)), th = P.thr, sp = w.spread, spear = s.w === 'spear', e = P.en * (1 - P.gEn), g = P.gEn;
      rest.set(.23 + bobx - P.lag, -.25 + boby + P.lagY - low * .3 - .012 * Math.sin(G.time * 1.6), -.47); const br = spear ? [-.1, .42, -.9] : [-.16 - run * .1, .82, -.56 - low * .8];
      H.set(.07 + P.ax * .31, -.23 + P.ay * .25, -.36 - .09 * (1 - R)); const Rb = Math.min(1, Math.hypot(P.bx, P.by)); Bd.set(P.bx * 1.55 * sp, (P.by * 1.35 * (.35 + .65 * Math.max(Math.abs(P.bx), P.by * P.by)) - .12) * sp, -(1.02 - .8 * Rb * sp)); const tk = clamp(Math.abs(th) * 1.3); if (P.thT > 0 || tk > .05) { H.lerp(t1.set(.09, -.2, -.3 - th * .3), tk); Bd.lerp(t1.set(-.06, -.05, -1), tk); }
      H.lerpVectors(rest, H, e); Bd.normalize(); t1.set(...br).normalize(); Bd.lerpVectors(t1, Bd, e);
      if (g > .01) { const u = smooth(.15, .75, P.gy); if (w.shield) { t1.set(.3, -.28, -.25); H.lerp(t1, g); t1.set(.25, .9, -.1); Bd.lerp(t1, g); } else { t1.set(lerp(.03 + P.gx * .24, .24, u), lerp(-.24, .06, u), -.38); H.lerp(t1, g); t1.set(lerp(-P.gx * .25 - .08, -1, u), lerp(1, .2, u), -.32); Bd.lerp(t1, g); } }
      Bd.normalize().applyQuaternion(q); s.pH.copy(H).applyQuaternion(q).add(eye); s.pB.copy(Bd); s.pTwist = clamp(-P.ax * .62 * e + th * .5, -.8, .8) - .08; s.pFree = !w.grip;
      if (w.shield) { const gy = clamp(P.gy, -.2, 1); H.set(lerp(-.34, -.06 + P.gx * .16, g) - P.lag, lerp(-.56, -.36 + gy * .24, g) + P.lagY + boby, lerp(-.28, -.4, g)); s.pL.copy(H).applyQuaternion(q).add(eye); t1.set(lerp(-1.1, P.gx * .3, g), 0, -1).normalize().applyQuaternion(q); s.pSh = [t1.x, t1.y, t1.z]; const sr = V().crossVectors(t1, up).normalize(); s.pR = [sr.x, sr.y, sr.z]; s.pUp = [up.x, up.y, up.z]; } else if (P.bandT) { s.pFree = true; H.set(.05 + Math.sin(T * 9) * .06, -.34, -.3); s.pL.copy(H).applyQuaternion(q).add(eye); }
    }
    Army.pose(s, dt);
    if (P.kick > 0) { const a = Math.sin(clamp(1 - P.kick / .55) * Math.PI), j = s.j, F = Army.fwd(s); j[42] = lerp(j[42], s.x + F[0] * .95, a); j[43] = lerp(j[43], s.y + .75, a); j[44] = lerp(j[44], s.z + F[1] * .95, a); j[36] = (j[30] + j[42]) / 2; j[37] = (j[31] + j[43]) / 2 + .12 * (1 - a) + .05; j[38] = (j[32] + j[44]) / 2; }
    if (!bow) {
      h0.copy(P.hilt); tp0.copy(P.tip); P.hilt.fromArray(s.j, 24); P.tip.fromArray(s.j, 45); const v = dt > .0005 ? P.tip.distanceTo(tp0) / dt : 0; if (v < 90) { P.speed = lerp(P.speed, v, .6); const e = t1.subVectors(P.tip, tp0); if (e.length() > .02) { e.normalize(); s.edge = [lerp(s.edge[0], e.x, .5), lerp(s.edge[1], e.y, .5), lerp(s.edge[2], e.z, .5)]; } Snd.whoosh(P.en > .3 ? P.speed * .7 : 0); if (P.en > .4 && P.speed > 9 && !P.sww) { P.sww = 1; Snd.swish(P.speed); } if (P.speed < 5) P.sww = 0; if (P.en > .4 && P.speed > 6) P.stam = Math.max(0, P.stam - P.speed * dt * .016); swordHits(h0, tp0, P.hilt, P.tip, dt); }
      api.threat = eng && s.w !== 'bow' ? 1 : 0; api.threatSide = P.ty > .7 && Math.abs(P.tx) < .4 ? 2 : P.tx > 0 || (P.auto && P.auto.a[0] > 0 && P.auto.t < .2) ? 1 : 0;
    } else api.threat = 0;
    /* aynı anda saldıranları sınırla */
    let n2 = 0; for (const o of Army.S) { o.pTok = 0; if (o.tgt === s && !o.dead && (o.act === 'wind' || o.act === 'swing') && !o.arch) { n2++; o.pTok = 1; } } api.attackers = n2 + 1;
  }
  api.update = update; api.swing = swing; api.kick = kick; api.throwAxe = throwAxe; api.mount = mount; api.cry = cry;
  return api;
})();
