/* Oyun döngüsü, modlar, arayüz, girişler */
'use strict';
const $ = i => document.getElementById(i);
const DIFF = { kolay: { dmg: .5, wind: .8, att: 1, block: .25, cd: 1.7, spread: .055 }, normal: { dmg: .8, wind: .6, att: 2, block: .45, cd: 1.1, spread: .035 }, zor: { dmg: 1.1, wind: .46, att: 3, block: .68, cd: .75, spread: .022 } };
const DEF = { team: 0, mode: 'dom', size: 60, diff: 'normal', weapon: 'long', sens: 1, assist: false, blood: true, gfx: 'high', bob: 1, mblur: true, mark: true, gem: 0, own: ['long'], vol: 1, mute: false };
const G = { state: 'menu', opt: { ...DEF }, diff: DIFF.normal, time: 0, slow: 0, respawn: 7, score: [0, 0], goal: 500, camera: null };
window.G = G; G.has = k => G.opt.own.includes(k);
try { Object.assign(G.opt, JSON.parse(localStorage.getItem('demiryemin') || '{}')); } catch { }
const save = () => { try { localStorage.setItem('demiryemin', JSON.stringify(G.opt)); } catch { } };
if (!Array.isArray(G.opt.own)) G.opt.own = ['long']; if (!G.has(G.opt.weapon)) G.opt.weapon = 'long';
const PRICE = { sword: 300, spear: 450, axe: 700 }, PERK = { p_band: ['Sargı kesesi', 'Savaşa 2 fazla sargıyla başla.', 250], p_ok: ['Dolu sadak', 'Yanında 16 fazla ok taşı.', 250], p_at: ['Savaş atı', 'Her doğuşta at üstünde başla.', 900] };
const TN = ['Mavi', 'Kırmızı'], touch = matchMedia('(pointer:coarse)').matches && navigator.maxTouchPoints > 0;
let headSh, renderer, scene, camera, world, px = 1, me = null, stats, tick = 0, deadT = 0, spawnAt = null, killer = null, orb = 0;

function initGfx() {
  renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.22; $('view').append(renderer.domElement);
  scene = new THREE.Scene(); G.camera = camera = new THREE.PerspectiveCamera(69, 1, .05, 700); world = World.build(scene, renderer); Motion.init(); Parts.init(scene); Decals.init(scene); FX.init(scene); Player.makeHorses(scene);
  headSh = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 10).scale(1, 1.3, 1), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); headSh.castShadow = true; headSh.frustumCulled = false; scene.add(headSh);
  Post.init(renderer, scene, camera); applyGfx(); addEventListener('resize', size);
}
function applyGfx() { const q = { low: 0, mid: 1, high: 2, ultra: 3 }[G.opt.gfx] ?? 2; px = Math.min(devicePixelRatio || 1, [.75, .95, 1.15, 2][q]); base = px; ceil = 9; Post.quality(q, G.opt.mblur ? 1 : 0); world.density([.3, .6, 1, 1][q]); const m = [1024, 2048, 4096, 4096][q], sh = world.sun.shadow; if (sh.mapSize.x !== m) { sh.mapSize.set(m, m); sh.map?.dispose(); sh.map = null; } size(); }
function size() { const w = Math.max(1, innerWidth), h = Math.max(1, innerHeight); renderer.setPixelRatio(px); renderer.setSize(w, h); Post.size(w, h, px); camera.aspect = w / h; camera.updateProjectionMatrix(); }
/* kare hızı düşerse çözünürlüğü kendiliğinden ayarla */
let fT = 0, fN = 0, good = 0, ceil = 9, base = 1;
function adapt(dt) {
  if (dt > .045 && fN < 3) return; fT += dt; if (++fN < 60) return; const f = fN / fT; fT = fN = 0; if (document.hidden || G.opt.gfx === 'ultra') return;
  if (f < 46 && px > .8) { ceil = px * .99; px = Math.max(.8, px * .9); good = 0; size(); } else if (f > 56 && ++good > 2 && px < Math.min(base, ceil)) { px = Math.min(base, ceil, px * 1.07); good = 0; size(); }
}

/* ---- savaş kurulumu ---- */
function battle(menu) {
  G.diff = DIFF[G.opt.diff]; G.score = [0, 0]; G.goal = G.opt.mode === 'dom' ? 500 : Math.round(G.opt.size * 1.6 / 10) * 10; for (const f of FLAGS) { f.val = 0; f.own = -1; f.cont = false; } Decals.clear(); me = Army.setup(menu ? 80 : G.opt.size, menu ? -1 : G.opt.team); stats = { k: 0, d: 0, cap: 0, head: 0, gem: 0 }; $('feed').textContent = ''; Player.makeHorses(scene); Army.cavalry(Math.max(1, Math.round((menu ? 80 : G.opt.size) / 30))); spawnAt = null;
}
function start() {
  Snd.init(); save(); battle(false); G.state = 'play'; if (G.opt.gfx !== 'ultra' && px < base) { px = Math.min(base, px * 1.15); ceil = 9; size(); } Player.spawn(me, null, G.opt.weapon); { const sg = me.team ? -1 : 1; me.x = 1; me.z = sg * 64.5; me.y = World.height(me.x, me.z); } steed(); Army.hero = null; Post.P.dof = 0; document.body.className = 'play' + (touch ? ' touch' : ''); lock(); Snd.horn(); Snd.drum(); toast(G.opt.mode === 'dom' ? 'Bayrakları ele geçir ve tut. Ordunla birlikte koş!' : `İlk ${G.goal} leşe ulaşan ordu kazanır`, 5); tips = TIPS.slice(); tipT = 7;
}
const TIPS = ['Sol tuşu basılı tut, fareyi yana savur: kılıç elini izler', 'Ne kadar hızlı savurursan o kadar derin keser', 'Sağ tuşla savun. Kılıcı darbenin geldiği yana kaydır', 'Savunan düşmana F ile tekme at, sonra vur', 'Kanaman varsa 3 tuşunu basılı tutup yaranı sar']; let tips = [], tipT = 0;
function toMenu() { G.state = 'menu'; document.body.className = 'menu'; hero(); page(); document.exitPointerLock?.(); battle(true); syncMenu(); }
function over(w) { G.state = 'over'; orb = Player.cam.yaw; if (!me.dead) camera.position.set(me.x + Math.sin(orb) * 4, me.y + 2.4, me.z + Math.cos(orb) * 4); headSh.visible = false; document.exitPointerLock?.(); document.body.className = 'over'; const win = w === G.opt.team; $('oT').textContent = win ? 'Zafer senin' : 'Savaş kaybedildi'; $('oS').textContent = `Mavi ${Math.floor(G.score[0])}, Kırmızı ${Math.floor(G.score[1])}`; gem(win ? 300 : 100); $('oG').textContent = `${stats.gem} elmas kazandın. Toplam: ${G.opt.gem}`; $('oK').textContent = stats.k; $('oH').textContent = stats.head; $('oC').textContent = stats.cap; $('oD').textContent = stats.d; Snd.horn(); }
function pause(p) { if (p && G.state === 'play') { G.state = 'pause'; document.body.classList.add('paused'); Player.M.l = Player.M.r = false; for (const k in Player.K) delete Player.K[k]; Snd.whoosh(0); document.exitPointerLock?.(); } else if (!p && G.state === 'pause') { G.state = me.dead ? 'dead' : 'play'; document.body.classList.remove('paused'); lock(); } }
let lockOK = false; function lock() { if (touch) return; try { const r = renderer.domElement.requestPointerLock?.(); r?.catch?.(() => { }); } catch { } }
document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; if (on) lockOK = true; else if (lockOK && G.state === 'play') pause(true); });

/* ---- olaylar ---- */
G.onKill = (a, t, o) => { if (a) { a.kills++; if (G.opt.mode === 'tdm' && a.team !== t.team) G.score[a.team]++; } if (me && (a === me || t === me || Math.random() < .05)) { const e = document.createElement('div'), b = (n, k) => { const x = document.createElement('b'); x.className = 't' + k; x.textContent = n; return x; }; if (a === me) { stats.k++; if (o.zone === 'head') stats.head++; gem(o.zone === 'head' ? 15 : 10); } e.append(a ? b(a === me ? 'Sen' : a.name, a.team) : 'Kan kaybı', document.createTextNode(o.arrow === 'bow' ? ' okla vurdu ' : o.zone === 'head' ? ' kafadan indirdi ' : ' yere serdi '), b(t === me ? 'Sen' : t.name, t.team)); if (a === me) e.className = 'me'; $('feed').prepend(e); setTimeout(() => e.remove(), 5200); while ($('feed').children.length > 5) $('feed').lastChild.remove(); } };
G.hitMark = head => { if (!G.opt.mark) return; const h = $('hit'); h.className = ''; void h.offsetWidth; h.className = head ? 'on head' : 'on'; };
G.hurtDir = a => { const e = $('hd'); e.style.transform = `rotate(${a}rad)`; e.className = ''; void e.offsetWidth; e.className = 'on'; };
let toT = 0, hiT = 0; function toast(t, s = 2.6) { $('toast').textContent = t; $('toast').classList.add('on'); toT = s; } G.toast = toast; G.hint = t => { $('hint').textContent = t; $('hint').classList.add('on'); hiT = 1.5; };
G.playerDied = a => { stats.d++; killer = a; G.state = 'dead'; deadT = G.respawn; orb = Player.cam.yaw; document.body.classList.add('dead'); $('dK').textContent = a ? `${a.name} seni yere serdi` : 'Kan kaybından düştün'; document.exitPointerLock?.(); drawSpawns(); };
function drawSpawns() { const L = FLAGS.filter(f => f.own === G.opt.team); if (spawnAt && !L.includes(spawnAt)) spawnAt = null; $('spawns').replaceChildren(...[null, ...L].map(f => { const b = document.createElement('button'); b.textContent = f ? `${f.n} bayrağı` : 'Kale'; b.className = f === spawnAt ? 'on' : ''; b.onclick = () => { spawnAt = f; Snd.ui(); drawSpawns(); }; return b; })); }
function steed() { if (!G.has('p_at')) return; const old = me.horse; const h = old && !old.rider ? old : me.horse = Player.addHorse(me.x, me.z, me.yaw, 3, me.team); h.x = me.x; h.z = me.z; h.y = World.height(h.x, h.z); h.yaw = me.yaw; h.speed = 0; me.mount = h; }
/* elmas: leş 10, kafa +5, bayrak 40, zafer 300, yenilgi 100 */
function gem(n) { G.opt.gem += n; stats.gem += n; save(); }
function respawn() { if (G.state !== 'dead' || deadT > 0) return; G.state = 'play'; document.body.classList.remove('dead'); Player.spawn(me, spawnAt, G.opt.weapon); steed(); lock(); }

function flags(dt) {
  const hold = [0, 0]; for (const f of FLAGS) { const n = [0, 0]; for (const s of Army.S) if (!s.dead && !s.wall && (s.x - f.x) ** 2 + (s.z - f.z) ** 2 < 90) n[s.team]++; f.cont = n[0] > 0 && n[1] > 0; const d = clamp(n[1] - n[0], -5, 5), was = f.own; f.val = clamp(f.val + d * dt * .035, -1, 1); if (f.own === 0 && f.val > 0 || f.own === 1 && f.val < 0) f.own = -1; if (f.val <= -1) f.own = 0; if (f.val >= 1) f.own = 1;
    if (f.own !== was && f.own >= 0 && me) { const mine = f.own === G.opt.team; toast(mine ? `${f.n} bayrağı bizim!` : `${f.n} bayrağını kaybettik`); if (mine) { Snd.horn(); if (!me.dead && Math.hypot(me.x - f.x, me.z - f.z) < 10) { stats.cap++; gem(40); } } else Snd.drum(); if (G.opt.mode === 'tdm') G.score[f.own] += 5; if (G.state === 'dead') drawSpawns(); }
    const c = f.cloth.material.color; c.set(0xd8d0bd).lerp(TEAM_COLORS[f.val > 0 ? 1 : 0], Math.abs(f.val)); f.cloth.position.y = f.y + 4.4 + 3.4 * Math.abs(f.val); if (f.own >= 0) hold[f.own]++; }
  if (G.opt.mode === 'dom') for (const t of [0, 1]) G.score[t] += hold[t] * dt * .8; if (me) for (const t of [0, 1]) if (G.score[t] >= G.goal && G.state !== 'over') { over(t); break; }
}

/* ---- arayüz ---- */
$('flags').innerHTML = FLAGS.map(f => `<i id="f${f.n}">${f.n}<u></u></i>`).join(''); $('marks').innerHTML = FLAGS.map(f => `<span id="k${f.n}">${f.n}<small></small></span>`).join('');
const mm = $('map'), mg = mm.getContext('2d'), cg = $('cmp').getContext('2d'), pv = new THREE.Vector3(), FC = f => f.own < 0 ? '#efeae0' : f.own ? '#ee7a67' : '#8fb4f5'; let calmV = 0, calmE = 0, eqK = '';
function marks() { for (const f of FLAGS) { const e = $('k' + f.n); pv.set(f.x, f.y + 10.3, f.z).project(camera); const on = pv.z < 1 && Math.abs(pv.x) < .96 && Math.abs(pv.y) < .72; e.style.display = on ? '' : 'none'; if (!on) continue; e.style.transform = `translate(${(pv.x * .5 + .5) * innerWidth}px,${(.5 - pv.y * .5) * innerHeight}px) translate(-50%,-50%)`; e.className = f.own < 0 ? '' : 't' + f.own; e.lastChild.textContent = Math.round(Math.hypot(f.x - me.x, f.z - me.z)) + ' m'; } }
function hud() {
  const P = Player.p, s = me; $('s0').textContent = Math.floor(G.score[0]); $('s1').textContent = Math.floor(G.score[1]);
  for (const f of FLAGS) { const e = $('f' + f.n), u = e.lastChild; e.className = (f.own < 0 ? '' : 't' + f.own) + (f.cont ? ' c' : ''); u.style.width = `calc(${Math.abs(f.val)} * (100% + 6px))`; u.className = f.val > 0 ? 't1' : 't0'; }
  if (!P) return; $('hp').style.width = Math.max(0, s.hp) + '%'; $('st').style.width = P.stam * 100 + '%'; const inj = P.bleed > 0 ? (touch ? 'Kanıyorsun' : 'Kanıyorsun, 3 ile sar') : s.leg ? 'Bacağın yaralı' : s.arm ? 'Kolun yaralı' : ''; $('bleed').textContent = inj; calmV = s.hp > 99 && P.stam > .97 && !inj ? calmV + 1 : 0; $('vit').className = (calmV > 20 ? 'calm ' : '') + (s.hp < 35 ? 'low' : '');
  const k = s.w + P.arrows + P.band + P.axes; if (k !== eqK) { eqK = k; calmE = 0; } $('eq').className = ++calmE > 60 && s.w !== 'bow' ? 'calm' : '';
  $('wN').textContent = WEAPONS[s.w].n; $('wA').textContent = s.w === 'bow' ? `${P.arrows} ok` : ''; $('iB').textContent = P.band; $('iX').textContent = P.axes; $('prompt').textContent = P.bandT ? 'Yaranı sarıyorsun' : Player.nearHorse() ? (touch ? 'At düğmesine dokun' : 'E ile ata bin') : s.mount && s.mount.speed < 2 && !touch ? 'E ile attan in' : ''; $('pb').style.width = P.bandT / 1.9 * 100 + '%'; $('dot').className = s.w === 'bow' && P.draw > .15 ? 'on' : '';
  /* pusula */
  const yaw = Player.cam.yaw, W = 1000, X = a => W / 2 - angDiff(a, yaw) * 330; cg.clearRect(0, 0, W, 56); cg.textAlign = 'center'; cg.fillStyle = 'rgba(239,234,224,.7)'; for (let i = 0; i < 24; i++) { const a = -i / 24 * Math.PI * 2, x = X(a); if (x < 0 || x > W) continue; const c = i % 6 === 0; if (c) { cg.font = '500 24px "Alegreya Sans",sans-serif'; cg.fillText(['K', 'D', 'G', 'B'][i / 6], x, 24); } else cg.fillRect(x - 1, i % 3 ? 14 : 9, 2, i % 3 ? 7 : 13); }
  cg.font = '600 27px Cinzel,serif'; for (const f of FLAGS) { const x = X(Math.atan2(-(f.x - s.x), -(f.z - s.z))); cg.fillStyle = FC(f); cg.fillText(f.n, x, 53); }
  if (document.body.classList.contains('map')) map(s);
}
function map(s) {
  const W = mm.width, k = W / 262; mg.clearRect(0, 0, W, W); mg.save(); mg.translate(W / 2, W / 2); mg.fillStyle = 'rgba(10,10,9,.74)'; mg.beginPath(); mg.arc(0, 0, W / 2 - 1, 0, 7); mg.fill(); mg.clip();
  mg.strokeStyle = 'rgba(200,180,140,.28)'; mg.lineWidth = 5 * k; mg.lineJoin = 'round'; mg.beginPath(); for (const l of [[0, 80, 0, 46, -46, 2, 0, -46, 0, -80], [0, 46, 46, -2, 0, -46], [0, 46, 0, -46]]) for (let i = 0; i < l.length; i += 2) mg[i ? 'lineTo' : 'moveTo'](l[i] * k, l[i + 1] * k); mg.stroke();
  for (const t of [0, 1]) { mg.strokeStyle = t ? '#ee7a67' : '#8fb4f5'; mg.lineWidth = 3; mg.strokeRect(-28 * k, (t ? -120 : 78) * k, 56 * k, 42 * k); }
  for (const o of Army.S) { if (o.dead || o === s) continue; if (o.team !== s.team && Math.hypot(o.x - s.x, o.z - s.z) > 36) continue; mg.fillStyle = o.team ? '#ee7a67' : '#8fb4f5'; mg.fillRect(o.x * k - 2.5, o.z * k - 2.5, 5, 5); }
  mg.textAlign = 'center'; mg.textBaseline = 'middle'; mg.font = '600 34px Cinzel,serif'; for (const f of FLAGS) { mg.fillStyle = 'rgba(10,10,9,.8)'; mg.beginPath(); mg.arc(f.x * k, f.z * k, 23, 0, 7); mg.fill(); mg.fillStyle = FC(f); mg.fillText(f.n, f.x * k, f.z * k + 2); }
  mg.translate(s.x * k, s.z * k); mg.rotate(-Player.cam.yaw); mg.fillStyle = '#fff'; mg.beginPath(); mg.moveTo(0, -14); mg.lineTo(9, 10); mg.lineTo(0, 5); mg.lineTo(-9, 10); mg.fill(); mg.restore();
}

/* ---- girişler ---- */
const K = Player.K, GAME = new Set('KeyW KeyA KeyS KeyD Space ArrowUp ArrowDown ArrowLeft ArrowRight Digit1 Digit2 Digit3 KeyF KeyG KeyR KeyE KeyQ KeyV KeyZ KeyC KeyH Tab'.split(' '));
addEventListener('keydown', e => { if (e.repeat) { if (G.state === 'play' && GAME.has(e.code)) e.preventDefault(); return; } if (e.code === 'KeyM') { toggleMute(); return; } if (e.code === 'KeyP' || (e.code === 'Escape' && !lockOK)) { if (G.state === 'pause') pause(false); else pause(true); return; } if (G.state === 'dead' && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); respawn(); return; } if (G.state !== 'play') return; if (GAME.has(e.code)) e.preventDefault(); if (e.code === 'Tab') document.body.classList.add('map'); K[e.code] = true; Player.key(e.code); });
addEventListener('keyup', e => { K[e.code] = false; if (e.code === 'Tab') document.body.classList.remove('map'); }); addEventListener('blur', () => { for (const k in K) delete K[k]; Player.M.l = Player.M.r = false; });
addEventListener('mousemove', e => { if (G.state === 'play' && !touch) Player.look(clamp(e.movementX, -250, 250), clamp(e.movementY, -250, 250)); });
addEventListener('mousedown', e => { if (G.state !== 'play' || touch) return; if (!document.pointerLockElement) { lock(); if (lockOK) return; } Player.down(e.button); if (e.button === 1) { e.preventDefault(); Player.throwAxe(); } });
addEventListener('mouseup', e => { if (!touch) Player.up(e.button); }); addEventListener('contextmenu', e => e.preventDefault());
let whT = 0; addEventListener('wheel', e => { if (G.state !== 'play' || G.time - whT < .35) return; whT = G.time; e.deltaY < 0 ? Player.thrust() : Player.overhead(); }, { passive: true });
/* dokunmatik: saldırı düğmesinden sürükleyerek kılıcı savur */
if (touch) {
  const T = {}; const on = (id, f, mv, up) => { const e = $(id); e.addEventListener('pointerdown', v => { v.preventDefault(); e.setPointerCapture(v.pointerId); T[v.pointerId] = [v.clientX, v.clientY]; f?.(v, e); }); e.addEventListener('pointermove', v => { const o = T[v.pointerId]; if (!o) return; mv?.(v, v.clientX - o[0], v.clientY - o[1], e); if (id !== 'joy') T[v.pointerId] = [v.clientX, v.clientY]; }); const u = v => { if (!T[v.pointerId]) return; delete T[v.pointerId]; up?.(v, e); }; e.addEventListener('pointerup', u); e.addEventListener('pointercancel', u); };
  const lk = (v, x, y) => Player.look(x * 2.6, y * 2.6); on('pad', null, lk); on('joy', null, (v, x, y, e) => { const l = Math.max(1, Math.hypot(x, y) / 46); K.joy = [x / l / 46, y / l / 46]; e.firstElementChild.style.transform = `translate(${x / l}px,${y / l}px)`; }, (v, e) => { K.joy = null; e.firstElementChild.style.transform = ''; });
  on('tA', () => Player.down(0), lk, () => Player.up(0)); on('tB', () => Player.down(2), lk, () => Player.up(2)); on('tK', () => Player.kick()); on('tJ', () => Player.key('Space')); on('tW', () => Player.key(me.w === 'bow' ? 'Digit1' : 'Digit2')); on('tH', () => K.touchBand = true, null, () => K.touchBand = false); on('tE', () => Player.mount()); on('tP', () => pause(true));
}
/* menü */
const SEL = [['mTeam', 'team'], ['mMode', 'mode'], ['mDiff', 'diff'], ['mW', 'weapon'], ['dW', 'weapon']], CK = [['assist', 'Kolay savunma, yön gerekmez'], ['mblur', 'Hareket bulanıklığı'], ['bob', 'Kamera sallantısı'], ['mark', 'Vuruş işareti'], ['blood', 'Kan']];
const WL = Object.entries(WEAPONS).filter(([k]) => k !== 'bow'), bar = (n, v) => `${n}<i style="width:${v * 100}%"></i>`; const gearRow = (k, n, d, x) => { const own = k in PERK ? G.has(k) : k === 'long' || G.has(k), p = PRICE[k] || (PERK[k] && PERK[k][2]); return `<button value="${k}" class="${own ? '' : 'lock'}"><b>${n}</b><span>${d}</span>${own ? x : `<u class="pr"><em>${p} elmas</em>${G.opt.gem >= p ? 'Satın al' : `${p - G.opt.gem} eksik`}</u>`}</button>`; };
function gear() {
  $('mW').innerHTML = WL.map(([k, w]) => gearRow(k, w.n, w.d, `<u>${bar('Hız', w.k / 18)}${bar('Erişim', w.reach / 3)}${bar('Hasar', w.dmg / 100)}</u>`)).join(''); $('mP').innerHTML = Object.entries(PERK).map(([k, p]) => gearRow(k, p[0], p[1], '<u class="pr">Sende var</u>')).join(''); $('dW').innerHTML = WL.filter(([k]) => G.has(k)).map(([k, w]) => `<button value="${k}">${w.n}</button>`).join(''); document.querySelectorAll('.gem').forEach(e => e.textContent = `${G.opt.gem} elmas`);
}
/* kilitliyse satın alır; true dönerse kullanılabilir */
function buy(k) { if (G.has(k)) return true; const p = PRICE[k] || (PERK[k] && PERK[k][2]); if (!p) return true; if (G.opt.gem < p) { const e = $('mN'); e.textContent = `Bunun için ${p - G.opt.gem} elmas daha gerekiyor. Savaşarak kazan.`; return false; } G.opt.gem -= p; G.opt.own.push(k); save(); $('mN').textContent = 'Artık senin.'; return true; }
$('mP').onclick = e => { const b = e.target.closest('button'); if (b) { Snd.init(); Snd.ui(); buy(b.value); syncMenu(); } };
document.querySelectorAll('.optbox').forEach((b, i) => { b.innerHTML = `<h3>Görüntü kalitesi</h3><div class="tabs" id="g${i}"><button value="low">Düşük</button><button value="mid">Orta</button><button value="high">Yüksek</button><button value="ultra">Ultra</button></div><label class="sl"><span>Ses seviyesi</span><output id="vo${i}"></output><input id="vl${i}" type="range" min="0" max="1" step=".05"></label><label class="sl"><span>Fare hassasiyeti</span><input id="se${i}" type="range" min=".3" max="2.5" step=".1"></label>` + CK.map(([k, t]) => `<label class="ck">${t}<input type="checkbox" id="${k}${i}"></label>`).join(''); SEL.push(['g' + i, 'gfx']); $('vl' + i).oninput = e => { G.opt.vol = +e.target.value; G.opt.mute = G.opt.vol === 0; Snd.init(); sound(); }; $('vl' + i).onchange = () => Snd.ui(); $('se' + i).oninput = e => { G.opt.sens = +e.target.value; syncMenu(); save(); }; for (const [k] of CK) $(k + i).onchange = e => { G.opt[k] = k === 'bob' ? +e.target.checked : e.target.checked; if (k === 'mblur') applyGfx(); syncMenu(); save(); }; });
for (const [id, key] of SEL) $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (key === 'weapon' && !buy(b.value)) { Snd.init(); Snd.ui(); return; } G.opt[key] = key === 'team' ? +b.value : b.value; Snd.init(); Snd.ui(); save(); syncMenu(); if (key === 'gfx') applyGfx(); if (Army.hero) hero(); });
/* ses: düğme, M tuşu ve kaydırıcı aynı ayarı değiştirir */
function sound() { Snd.volume(); save(); syncMenu(); }
function toggleMute() { if (G.opt.mute || !G.opt.vol) { G.opt.mute = false; if (!G.opt.vol) G.opt.vol = 1; } else G.opt.mute = true; Snd.init(); sound(); if (G.state === 'play') toast(G.opt.mute ? 'Ses kapalı' : 'Ses açık', 1.4); }
$('mute').onclick = e => { toggleMute(); e.currentTarget.blur(); };
function syncMenu() { $('mute').setAttribute('aria-pressed', !!G.opt.mute); $('mute').lastChild.textContent = G.opt.mute ? 'Ses kapalı' : 'Ses açık'; const o = G.opt; gear(); for (const [i, k] of SEL) for (const b of $(i).children) { const y = b.value === String(o[k]); b.classList.toggle('on', y); b.setAttribute('aria-pressed', y); } $('mSize').value = o.size; $('mSizeV').textContent = `${o.size / 2} askere karşı ${o.size / 2}`; for (const i of [0, 1]) { $('se' + i).value = o.sens; $('vl' + i).value = o.mute ? 0 : o.vol; $('vo' + i).textContent = o.mute ? 'Kapalı' : `%${Math.round(o.vol * 100)}`; for (const [k] of CK) $(k + i).checked = !!o[k]; } $('sum').textContent = `${TN[o.team]} ordu, ${WEAPONS[o.weapon].n.toLocaleLowerCase('tr')}, ${o.size} asker, ${{ kolay: 'kolay', normal: 'normal', zor: 'zor' }[o.diff]}`; }
function page(p) { $('menu').classList.toggle('sub', !!p); document.querySelectorAll('.pg').forEach(e => e.classList.toggle('on', e.id === 'p-' + p)); }
$('nav').onclick = e => { const p = e.target.dataset.p; if (p) { Snd.init(); Snd.ui(); $('mN').textContent = ''; page(p); } }; document.querySelectorAll('.back').forEach(b => b.onclick = () => { Snd.ui(); page(); });
$('mSize').oninput = e => { G.opt.size = +e.target.value; syncMenu(); save(); };
$('go').onclick = start; $('again').onclick = start; $('home').onclick = toMenu; $('quit').onclick = toMenu; $('res').onclick = () => pause(false); $('rs').onclick = respawn;
/* menüdeki şövalye: seçilen orduyu ve silahı kuşanır */
const HX = 7, HZ = 63; function hero() { const h = Army.make(G.opt.team, false, false); h.helm = 'helm0'; h.kind = h.w = G.opt.weapon; h.col = TEAM_COLORS[G.opt.team].clone(); h.x = HX; h.z = HZ; h.y = World.height(HX, HZ); h.yaw = Math.PI * .78; h.dead = false; h.skill = .5; Army.hero = h; for (let i = 0; i < 60; i++) Army.pose(h, 1 / 60); }

/* ---- döngü ---- */
function step(dt) {
  G.time += dt; if (G.state === 'play') Player.update(dt); Army.update(dt); flags(dt); for (const h of Player.horses) { if (!h.rider && (!me || me.mount !== h)) { h.speed = Math.max(0, (h.speed || 0) - dt * 4); if (h.speed) { h.x -= Math.sin(h.yaw) * h.speed * dt; h.z -= Math.cos(h.yaw) * h.speed * dt; World.collide(h, .7); h.y = World.height(h.x, h.z); } } animHorse(h, dt); } FX.update(dt);
}
const draw = () => { Post.render(G.state !== 'pause'); };
let last = 0; function frame(now) {
  requestAnimationFrame(frame); let dt = Math.min(.05, (now - last) / 1000 || .016); last = now; adapt(dt); if (G.state === 'pause' || G.hold) return draw(); if (G.slow > 0) { G.slow -= dt; dt *= .14; } sim(dt); draw();
}
function sim(dt) {
  step(dt); const pl = G.state === 'play';
  if (G.state === 'menu') { const h = Army.hero, a = Math.sin(G.time * .16) * .1, wide = innerWidth > 800; if (h) { Army.pose(h, dt); const d = wide ? 2.75 : 3.6, yw = h.yaw - .12 + a; camera.fov = 40; camera.position.set(h.x - Math.sin(yw) * d, h.y + 1.42 + Math.sin(G.time * .21) * .03, h.z - Math.cos(yw) * d); camera.lookAt(h.x, h.y + 1.3, h.z); if (wide) camera.rotateY(.3 * Math.min(1, camera.aspect / 1.7)); else camera.rotateX(-.12); camera.updateMatrixWorld(); Post.P.dof = 1; Post.P.focus = d - .1; } }
  else if (G.state === 'dead' || G.state === 'over') { const b = me?.dead && me.body, x = b ? b.j[0] : me ? me.x : 0, z = b ? b.j[2] : me ? me.z : 0; orb += dt * .18; const cx = x + Math.sin(orb) * 4.2, cz = z + Math.cos(orb) * 4.2; camera.position.lerp(new THREE.Vector3(cx, World.height(cx, cz) + 2.3, cz), damp(3, dt)); camera.lookAt(x, World.height(x, z) + (b ? .6 : 1.4), z); camera.fov = 62; if (G.state === 'dead') { deadT -= dt; $('rs').disabled = deadT > 0; $('rs').textContent = deadT > 0 ? `Savaşa dön: ${Math.ceil(deadT)}` : 'Savaşa dön'; } Snd.whoosh(0); }
  camera.updateProjectionMatrix(); Snd.L.x = camera.position.x; Snd.L.z = camera.position.z; Snd.L.yaw = pl ? Player.cam.yaw : 0; world.update(G.time, camera.position); headSh.visible = pl && !me.dead; if (pl) headSh.position.set((me.j[3] + me.j[6]) / 2, (me.j[4] + me.j[7]) / 2 + .06, (me.j[5] + me.j[8]) / 2); Army.render(); Parts.end();
  const P = Player.p, grade = Post.grade; grade.uniforms.hurt.value = pl && P ? P.hurtT : 0; grade.uniforms.low.value = pl && me ? smooth(38, 5, me.hp) * .8 : G.state === 'dead' ? .45 : 0; grade.uniforms.t.value = G.time % 7;
  if (toT > 0 && (toT -= dt) <= 0) $('toast').classList.remove('on'); if (hiT > 0 && (hiT -= dt) <= 0) $('hint').classList.remove('on'); if (pl && !touch && tips.length && (tipT -= dt) < 0) { toast(tips.shift(), 5.5); tipT = 11; } if (me && G.state !== 'over') { camera.updateMatrixWorld(); marks(); if (++tick % 4 === 0) hud(); }
}
G.sim = sim; G.render = draw;
syncMenu(); if (touch) { document.body.classList.add('touch'); if (!localStorage.getItem('demiryemin')) G.opt.gfx = 'mid'; }
(async () => {
  try { await Lib.load(p => $('lp').style.width = p * 92 + '%'); $('lt').textContent = 'Ordular toplanıyor'; await new Promise(r => setTimeout(r, 60)); initGfx(); } catch (e) { $('lt').textContent = 'Oyun açılamadı. Tarayıcının WebGL2 desteklediğinden emin olup sayfayı yenile.'; console.error(e); return; }
  battle(true); hero(); syncMenu(); G.state = 'menu'; sim(.016); draw(); $('lp').style.width = '100%'; document.body.className = 'menu' + (touch ? ' touch' : ''); requestAnimationFrame(frame);
})();
