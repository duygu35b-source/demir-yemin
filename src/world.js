/* Ortak matematik + savaş alanı: arazi, gökyüzü, kaleler, köy, ağaçlar, çim */
'use strict';
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };

/* Sabit tohumlu rastgele: harita her seferinde aynı */
let _seed = 7321;
const srand = (a = 1, b) => { _seed = (_seed * 1664525 + 1013904223) >>> 0; const r = _seed / 4294967296; return b === undefined ? r * a : a + r * (b - a); };
const hash2 = (x, y) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function noise(x, y, per = 0) {
  const xi = Math.floor(x), yi = Math.floor(y); let u = x - xi, v = y - yi;
  u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
  const w = n => per ? ((n % per) + per) % per : n;
  return lerp(lerp(hash2(w(xi), w(yi)), hash2(w(xi + 1), w(yi)), u), lerp(hash2(w(xi), w(yi + 1)), hash2(w(xi + 1), w(yi + 1)), u), v);
}
function fbm(x, y, oct = 4, per = 0) { let s = 0, a = .5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y, per); n += a; a *= .5; x *= 2; y *= 2; per *= 2; } return s / n; }

const TEAM_COLORS = [new THREE.Color(0x1f3a63), new THREE.Color(0x6e1a17)];
const SUN = new THREE.Vector3(-.627, .616, .476).normalize();
const FLAGS = [{ n: 'A', x: 0, z: -46 }, { n: 'B', x: -46, z: 2 }, { n: 'C', x: 46, z: -2 }, { n: 'D', x: 0, z: 46 }];

const World = (() => {
  const CELL = 2, N = 261, HALF = (N - 1) * CELL / 2;
  const H = new Float32Array(N * N), D = new Float32Array(N * N);
  const roads = [[0, 80, 0, 46], [0, 46, -46, 2], [0, 46, 46, -2], [-46, 2, 0, -46], [46, -2, 0, -46], [0, -46, 0, -80], [0, 46, 0, -46]];
  const segD = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz)); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = i * CELL - HALF, z = j * CELL - HALF, r = Math.hypot(x, z * .95);
    let h = (fbm(x * .017 + 40, z * .017 + 40, 3) - .5) * 11 + (fbm(x * .07, z * .07, 2) - .5) * 1.2 + 2;
    const castle = smooth(50, 34, Math.abs(x)) * smooth(62, 76, Math.abs(z)) * smooth(142, 126, Math.abs(z));
    h = lerp(h, 1.5, castle);
    for (const f of FLAGS) h = lerp(h, 2, .6 * smooth(20, 6, Math.hypot(x - f.x, z - f.z)));
    const m = smooth(128, 240, r);
    h += m * (18 + 75 * Math.pow(fbm(x * .014 + 9, z * .014 + 3, 5), 1.6)) * (1 - castle);
    let d = 9; for (const s of roads) d = Math.min(d, segD(x, z, s));
    d += (fbm(x * .13 + 5, z * .13, 2) - .5) * 4;
    let dirt = smooth(4.2, 1.2, d);
    for (const f of FLAGS) dirt = Math.max(dirt, smooth(10, 4, Math.hypot(x - f.x, z - f.z) + (noise(x * .3, z * .3) - .5) * 4));
    if (castle > .8 && Math.abs(x) < 29 && Math.abs(z) > 76) dirt = .85;
    H[j * N + i] = h - dirt * .12; D[j * N + i] = dirt;
  }
  function samp(A, x, z) {
    const fx = clamp((x + HALF) / CELL, 0, N - 1.001), fz = clamp((z + HALF) / CELL, 0, N - 1.001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j, k = j * N + i;
    return (A[k] * (1 - u) + A[k + 1] * u) * (1 - v) + (A[k + N] * (1 - u) + A[k + N + 1] * u) * v;
  }
  const height = (x, z) => samp(H, x, z), dirtAt = (x, z) => samp(D, x, z);

  /* ---- çarpışma ızgarası ---- */
  const GC = 8, GN = 44, grid = Array.from({ length: GN * GN }, () => []);
  const gi = v => clamp(Math.floor((v + GN * GC / 2) / GC), 0, GN - 1) | 0;
  function addCol(c) { for (let a = gi(c.x0 - 1); a <= gi(c.x1 + 1); a++) for (let b = gi(c.z0 - 1); b <= gi(c.z1 + 1); b++) grid[b * GN + a].push(c); }
  const addBoxCol = (x0, x1, z0, z1, y1, y0 = -5) => addCol({ x0, x1, z0, z1, y1, y0 });
  const addCirc = (x, z, r, y1) => addCol({ x0: x - r, x1: x + r, z0: z - r, z1: z + r, y1, y0: -5, r, cx: x, cz: z });
  function collide(o, r) {
    for (const c of grid[gi(o.z) * GN + gi(o.x)]) {
      if (o.y > c.y1 - .25 || o.y + 1.7 < c.y0) continue;
      if (c.r) { const dx = o.x - c.cx, dz = o.z - c.cz, d = Math.hypot(dx, dz), m = c.r + r; if (d < m && d > 1e-4) { o.x = c.cx + dx / d * m; o.z = c.cz + dz / d * m; } continue; }
      const px = clamp(o.x, c.x0, c.x1), pz = clamp(o.z, c.z0, c.z1), dx = o.x - px, dz = o.z - pz, d2 = dx * dx + dz * dz;
      if (d2 > r * r) continue;
      if (d2 > 1e-6) { const d = Math.sqrt(d2); o.x = px + dx / d * r; o.z = pz + dz / d * r; }
      else {
        const l = o.x - c.x0, R = c.x1 - o.x, t = o.z - c.z0, b = c.z1 - o.z, m = Math.min(l, R, t, b);
        if (m === l) o.x = c.x0 - r; else if (m === R) o.x = c.x1 + r; else if (m === t) o.z = c.z0 - r; else o.z = c.z1 + r;
      }
    }
    const L = 128, q = Math.hypot(o.x, o.z); if (q > L) { o.x *= L / q; o.z *= L / q; }
  }
  function solidAt(x, y, z) {
    for (const c of grid[gi(z) * GN + gi(x)]) { if (y > c.y1 || y < c.y0) continue; if (c.r ? Math.hypot(x - c.cx, z - c.cz) < c.r : (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)) return true; }
    return false;
  }

  function build(scene, renderer) {
    const canvasTex = (w, h, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
    const noiseTex = canvasTex(256, 256, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, u = x / w, v = y / h; im.data[k] = fbm(u * 8, v * 8, 5, 8) * 255; im.data[k + 1] = fbm(u * 24 + 5, v * 24, 3, 24) * 255; im.data[k + 2] = fbm(u * 4, v * 4 + 9, 4, 4) * 255; im.data[k + 3] = 255; } g.putImageData(im, 0, 0); }, false);
    const time = { value: 0 }, sunV = { value: SUN };

    /* fotoğraf gökyüzü (log kodlu HDR) */
    const skyT = Lib.tex('sky', false); skyT.wrapT = THREE.ClampToEdgeWrapping; skyT.generateMipmaps = false; skyT.minFilter = THREE.LinearFilter;
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { sun: sunV, T: time, s: { value: skyT } },
      vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 d;uniform vec3 sun;uniform sampler2D s;uniform float T;
      float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec3 r=normalize(d);float a=atan(r.z,r.x)/6.283185+.5-.301;vec2 u=vec2(a+T*.00005,1.-acos(clamp(r.y,-1.,1.))/3.14159*1024./552.);vec2 q=u*vec2(900.,240.);u+=(vec2(n(q),n(q+9.))-.5)*.0011;
      vec3 c=(pow(vec3(129.),texture2D(s,u).rgb)-1.)/8.;float gl=dot(c,vec3(.3,.5,.2));c=mix(vec3(gl),c,.78)*1.45;c=mix(c,vec3(.62,.68,.75),smoothstep(.16,-.01,r.y)*.8);float k=max(0.,dot(r,sun));c+=vec3(1.,.82,.58)*(pow(k,7.)*.22+pow(k,60.)*.5+pow(k,1400.)*6.);gl_FragColor=vec4(c,1.);}` });
    const sky = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), skyMat); sky.frustumCulled = false; sky.renderOrder = -1;
    const es = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); es.add(sky, new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, -1, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color(.17, .16, .09) })));
    scene.environment = pm.fromScene(es, .012).texture; scene.environmentIntensity = 1; scene.add(sky);
    const sun = new THREE.DirectionalLight(0xffe2bd, 5.2); sun.castShadow = true; const sc = sun.shadow.camera; sc.left = sc.bottom = -42; sc.right = sc.top = 42; sc.near = 1; sc.far = 190; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .035; sun.shadow.radius = 2.2; scene.add(sun, sun.target);

    /* arazi: dört taranmış zemin, ağırlıklı karışım */
    const tg = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N - 1, N - 1).rotateX(-Math.PI / 2), tp = tg.attributes.position, dirt = new Float32Array(N * N); for (let i = 0; i < N * N; i++) { tp.setY(i, H[i]); dirt[i] = D[i]; } tg.setAttribute('aDirt', new THREE.BufferAttribute(dirt, 1)); tg.computeVertexNormals();
    const gt = {}; for (const k of ['grass', 'grass2', 'mud', 'path', 'rock']) { gt[k] = { value: Lib.tex(k, true) }; gt[k + 'N'] = { value: Lib.tex(k + '_n') }; gt[k].value.anisotropy = 6; } gt.nT = { value: noiseTex };
    const tm = new THREE.MeshStandardMaterial({ roughness: 1 }); tm.onBeforeCompile = s => {
      Object.assign(s.uniforms, gt); s.vertexShader = 'attribute float aDirt;varying float vD;varying vec3 vW,vG;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvD=aDirt;vW=position;vG=normal;');
      s.fragmentShader = `varying float vD;varying vec3 vW,vG;uniform sampler2D nT,grass,grass2,mud,path,rock,grassN,grass2N,mudN,pathN,rockN;float gR;vec3 gN;
        void two(sampler2D A,sampler2D B,vec2 p,vec2 dx,vec2 dy,float m,out vec3 c,out vec3 n){mat2 R=mat2(.8,-.6,.6,.8)*.37;c=mix(textureGrad(A,p,dx,dy).rgb,textureGrad(A,R*p+.3,R*dx,R*dy).rgb,m);n=textureGrad(B,p,dx,dy).xyz*2.-1.;}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `vec3 a=texture2D(nT,vW.xz*.011).rgb,b=texture2D(nT,vW.xz*.09).rgb,e=texture2D(nT,vW.xz*.55).rgb;float ds=distance(cameraPosition,vW),m=.35+.3*smoothstep(12.,60.,ds);vec3 c1,n1,c2,n2,c3,n3,c4,n4;vec2 p=vW.xz*.38;
          vec2 dx=dFdx(p),dy=dFdy(p);c1=c2=c3=c4=vec3(.2);n1=n2=n3=n4=vec3(0.,0.,1.);float g=smoothstep(.38,.62,a.r*.55+b.g*.45);if(vD<.95){if(g<.99)two(grass,grassN,p,dx,dy,m,c1,n1);if(g>.01)two(grass2,grass2N,p*1.15,dx*1.15,dy*1.15,m,c2,n2);}if(vD>.02){two(mud,mudN,p*.9,dx*.9,dy*.9,m,c3,n3);two(path,pathN,p*.85,dx*.85,dy*.85,m,c4,n4);}vec3 col=mix(c1,c2,g),n=mix(n1,n2,g);col*=mix(vec3(.78,.86,.68),vec3(1.16,1.08,.86),smoothstep(.3,.7,a.b));
          float h3=dot(c3,vec3(.33)),w3=smoothstep(.16,.42,vD+(b.r-.5)*.4+(h3-.2)*.5);col=mix(col,c3*.82,w3);n=mix(n,n3,w3);float w4=smoothstep(.5,.88,vD+(b.g-.5)*.45+(dot(c4,vec3(.33))-.3)*.4);col=mix(col,c4*vec3(.80,.72,.62),w4);n=mix(n,n4,w4);
          float wet=w4*smoothstep(.56,.72,b.b*.6+a.g*.45);col*=1.-wet*.45;gR=mix(.94,.34,wet);n.xy*=1.-wet*.6;
          vec3 o=normalize(vG),bw=pow(abs(o),vec3(4.));bw/=bw.x+bw.y+bw.z;float k=.11;float ws=smoothstep(.84,.66,o.y+(b.r-.5)*.2);if(ws>.01){vec3 dX=dFdx(vW)*k,dY=dFdy(vW)*k;vec3 r=textureGrad(rock,vW.zy*k,dX.zy,dY.zy).rgb*bw.x+textureGrad(rock,vW.xz*k,dX.xz,dY.xz).rgb*bw.y+textureGrad(rock,vW.xy*k,dX.xy,dY.xy).rgb*bw.z;col=mix(col,r*.8,ws);}
          float far=smoothstep(70.,190.,ds);col=mix(col,mix(vec3(.055,.085,.026),vec3(.115,.125,.05),b.r),far*(1.-ws)*.75);
          gN=normalize(o+vec3(n.x,0.,-n.y)*1.15*(1.-far));diffuseColor.rgb=col;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);'); };
    const terr = new THREE.Mesh(tg, tm); terr.receiveShadow = true; scene.add(terr);

    /* yapı malzemeleri */
    const M = { stone: Lib.std('stone', { normalScale: new THREE.Vector2(1.3, 1.3) }), wood: Lib.std('wood'), thatch: Lib.std('thatch', { normalScale: new THREE.Vector2(1.4, 1.4) }), plaster: Lib.std('plaster'), slate0: Lib.std('slate', { color: 0xaebbd6 }), slate1: Lib.std('slate', { color: 0xd89a86 }), canvas: new THREE.MeshStandardMaterial({ color: 0xb9ab8c, roughness: 1, side: THREE.DoubleSide, bumpMap: noiseTex, bumpScale: 2 }), dark: new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 1 }) };
    /* taşta yağmur izi, yosun ve dip kirlenmesi */
    for (const k of ['stone', 'plaster']) M[k].onBeforeCompile = s => { s.uniforms.nT = gt.nT; s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;'); s.fragmentShader = 'varying vec3 vW;uniform sampler2D nT;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nvec2 q=vec2(vW.x+vW.z,vW.y);float s1=texture2D(nT,q*vec2(.09,.012)).r,s2=texture2D(nT,q*.03).b,s3=texture2D(nT,q*.2).g;diffuseColor.rgb*=.66+.62*s2;diffuseColor.rgb*=1.-.45*smoothstep(.48,.72,s1);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.095,.04)*(.6+s3),smoothstep(3.2,.4,vW.y+s2*3.-1.)*.55*smoothstep(.35,.6,s3));'); };
    const bag = {}, put = (m, g, x = 0, y = 0, z = 0, ry = 0) => { if (ry) g.rotateY(ry); g.translate(x, y, z); (bag[m] ||= []).push(g.index ? g.toNonIndexed() : g); };
    const box = (w, h, d, s = .36) => { const g = new THREE.BoxGeometry(w, h, d), p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, o = srand(4); for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > .5 ? u.setXY(i, p.getX(i) * s + o, p.getZ(i) * s) : Math.abs(n.getX(i)) > .5 ? u.setXY(i, p.getZ(i) * s + o, p.getY(i) * s) : u.setXY(i, p.getX(i) * s + o, p.getY(i) * s); return g; };
    const cyl = (r0, r1, h, n = 28, s = .36) => { const g = new THREE.CylinderGeometry(r0, r1, h, n), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * Math.max(1, Math.round(6.28 * r1 * s)), u.getY(i) * h * s); return g; };
    const cone = (r, h, n = 28, rep = 8) => { const g = new THREE.ConeGeometry(r, h, n, 4), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * rep, u.getY(i) * h * .45); return g; };
    const wall = (x0, x1, z0, z1, y0, y1, col = true) => { put('stone', box(x1 - x0, y1 - y0, z1 - z0), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); if (col) addBoxCol(x0, x1, z0, z1, y1, y0); };
    const merlons = (x0, x1, z0, z1, y) => { const L = Math.max(x1 - x0, z1 - z0), n = Math.round(L / 1.9), ax = x1 - x0 > z1 - z0; for (let i = 0; i < n; i++) { const t = (i + .5) / n * L, h = srand() < .07 ? srand(.3, .7) : 1.15; const px = ax ? x0 + t : (x0 + x1) / 2, pz = ax ? (z0 + z1) / 2 : z0 + t; put('stone', box(ax ? 1.05 : .55, h, ax ? .55 : 1.05), px, y + h / 2, pz); if (h > 1) put('stone', box(ax ? 1.17 : .68, .13, ax ? .68 : 1.17), px, y + h + .06, pz); } };
    const tower = (x, z, r, h, t) => {
      put('stone', cyl(r, r * 1.07, h + 3, 36), x, h / 2 - .5, z); put('stone', cyl(r * 1.07, r * 1.32, 3.4, 36), x, 1, z); put('stone', cyl(r * 1.05, r * 1.05, .28, 36), x, h * .55, z); put('stone', cyl(r * 1.18, r * 1.18, 1.1, 36), x, h + 1.5, z); addCirc(x, z, r * 1.12, h);
      for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; put('stone', box(.34, .75, .6), x + Math.sin(a) * r * 1.07, h + .65, z + Math.cos(a) * r * 1.07, a); } for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; put('stone', box(1.15, 1.15, .5), x + Math.sin(a) * r * 1.1, h + 2.6, z + Math.cos(a) * r * 1.1, a); }
      put('slate' + t, cone(r * 1.1, r * 2.1, 32, Math.round(r * 3)), x, h + 2.2 + r * 1.05, z); put('wood', cyl(.05, .07, 1.8, 6), x, h + 2.6 + r * 2.1, z); for (let i = 0; i < 6; i++) { const a = i * 1.047 + .5, y = h * (i % 2 ? .38 : .72); put('dark', new THREE.BoxGeometry(.16, 1.5, .3), x + Math.sin(a) * r * .97, y, z + Math.cos(a) * r * .97, a); put('stone', box(.7, .22, .3), x + Math.sin(a) * r * 1.0, y + .9, z + Math.cos(a) * r * 1.0, a); } };
    const banners = [];
    for (const t of [0, 1]) {
      const s = t ? -1 : 1, Z = (a, b) => s > 0 ? [a, b] : [-b, -a], f = Z(77, 79.6); wall(-28, -4.2, ...f, -1, 9.5); wall(4.2, 28, ...f, -1, 9.5); wall(-4.2, 4.2, ...f, 6.6, 9.5); merlons(-28, 28, s * 77.3 - .25, s * 77.3 + .25, 9.5);
      for (const q of [-1, 1]) {
        for (let i = 0; i < 4; i++) { const x = q * (11.2 + i * 4.1); put('stone', box(1.1, 7, .9), x, 2.6, s * 76.7); put('stone', box(1.1, 1.2, .9).rotateX(s * .7), x, 6, s * 76.95); } for (let i = 0; i < 20; i++) put('stone', box(.3, .6, .55), q * (9.6 + i * .8), 9, s * 76.8); put('stone', box(18.5, .3, .25), q * 18.2, 9.45, s * 76.75); for (let i = 0; i < 3; i++) put('dark', new THREE.BoxGeometry(.16, 1.3, .2), q * (13.2 + i * 4.1), 5.4, s * 76.98);
        const z = Z(75.6, 81); wall(q * 6.6 - 2.3, q * 6.6 + 2.3, ...z, -1, 13); put('stone', box(5.1, .5, 6), q * 6.6, 12.6, s * 78.3); merlons(q * 6.6 - 2.4, q * 6.6 + 2.4, s * 75.6 - .25, s * 75.6 + .25, 13); put('stone', box(5.2, 2.6, 6.2), q * 6.6, .3, s * 78.3);
        const sz = Z(79, 120); wall(q * 28 - 1.2, q * 28 + 1.2, ...sz, -1, 9.5); merlons(q * 28.9 - .25, q * 28.9 + .25, ...sz, 9.5); tower(q * 28, s * 78, 4, 13.5, t); tower(q * 28, s * 120, 4, 13.5, t);
        put('wood', box(4, 6.2, .22, .5), q * 4.3, 4.5, s * 83, Math.PI / 2); for (const y of [2.5, 4.5, 6.5]) put('dark', new THREE.BoxGeometry(.28, .16, 3.8), q * 4.3, y, s * 83); banners.push([q * 15.3, 8.4, s * 76.2, 1.7, 5, t, s], [q * 6.6, 11.6, s * 75.5, 1.9, 5.5, t, s]);
      }
      for (let i = 0; i < 9; i++) { const a = (i + .5) / 9 * Math.PI, r = 4.15; put('stone', box(1.42, .9, 2.9), Math.cos(a) * r * .99, 4.6 + Math.sin(a) * 2.35, s * 78.2); }
      wall(-28, 28, ...Z(119, 121), -1, 9.5); wall(-9, 9, ...Z(103, 116), -1, 17); merlons(-9, 9, s * 103.3 - .25, s * 103.3 + .25, 17); for (const q of [-1, 1]) { tower(q * 9, s * 103, 2.6, 20, t); banners.push([q * 4, 13, s * 102.9, 2, 6, t, s]); for (let i = 0; i < 3; i++) { put('dark', new THREE.BoxGeometry(.7, 1.9, .2), q * (1.8 + i * 1.9), 9 + i % 2 * 3.4, s * 102.95); } }
      put('slate' + t, cone(11.5, 7, 4, 12).rotateY(Math.PI / 4), 0, 20.8, s * 109.5); put('dark', new THREE.BoxGeometry(3, 4.4, .3), 0, 3.6, s * 102.95);
      for (const [x, z] of [[-17, 90], [18, 92], [-18, 103], [19, 105]]) tent(x, s * z, t); for (const [x, z] of [[-26, 62], [24, 60], [-31, 55]]) tent(x, s * z, t);
    }
    function tent(x, z, t) { const y = height(x, z), g = new THREE.CylinderGeometry(2.1, 2.5, 1.9, 40, 3, true), r = new THREE.ConeGeometry(2.75, 2, 40, 4); for (const q of [g, r]) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + (q === g ? .022 * Math.sin(a * 20) : -.05 * Math.pow(Math.abs(Math.sin(a * 5)), .6) * Math.hypot(p.getX(i), p.getZ(i)) / 2.75); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } q.computeVertexNormals(); } put('canvas', g, x, y + .9, z); put('tc' + t, r, x, y + 2.75, z); put('wood', cyl(.05, .06, 1.2, 6), x, y + 4, z); addCirc(x, z, 2.3, y + 3); }
    for (const t of [0, 1]) { M['tc' + t] = M.canvas.clone(); M['tc' + t].color.copy(TEAM_COLORS[t]).multiplyScalar(1.3); }
    for (const [x0, x1, z0, z1, h] of [[-58, -57, -7, 9, 5], [-57, -51, -7.5, -6.5, 3.4], [-48, -43, -7.5, -6.5, 2.1], [-57, -53, 9, 10, 4.2], [-49, -47.6, 9, 10.2, 1.4]]) { const y = height(x0, z0), ax = x1 - x0 > z1 - z0, L = ax ? x1 - x0 : z1 - z0, n = Math.ceil(L / .8); addBoxCol(x0, x1, z0, z1, y + h, y - 2); for (let i = 0; i < n; i++) { const a = i / n * L, b = (i + 1) / n * L, hh = h * (.55 + .5 * noise(i * .7 + x0, 3.3)) + srand(.25); ax ? wall(x0 + a, x0 + b, z0, z1, y - 2, y + hh, false) : wall(x0, x1, z0 + a, z0 + b, y - 2, y + hh, false); } }
    for (const [x, z, h] of [[-52, -2, 4.6], [-52, 5, 2.6], [-40, 8, 3.8], [-40, -6, 1.6]]) { const y = height(x, z); for (let i = 0; i < h / .55; i++) put('stone', cyl(.48, .5, .54, 18), x + srand(-.02, .02), y + .2 + i * .55, z); put('stone', box(1.3, .3, 1.3), x, y, z); if (h > 3) put('stone', box(1.4, .35, 1.4), x, y + h, z); addCirc(x, z, .6, y + h); }
    for (const [x, z, w, d, burnt] of [[57, -10, 7, 6, 0], [60, 6, 6, 8, 1], [40, 14, 6.5, 5.5, 0], [37, -16, 6, 6, 1]]) {
      const y = height(x, z) - .3; put('plaster', box(w, 3.4, d), x, y + 1.7, z); put('stone', box(w + .25, 1, d + .25), x, y + .3, z); addBoxCol(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y + 5);
      for (const a of [-1, 1]) { for (let b = -2; b <= 2; b++) { put('wood', box(.22, 3.4, .14, .8), x + b * w / 4, y + 1.7, z + a * (d / 2 + .03)); put('wood', box(.14, 3.4, .22, .8), x + a * (w / 2 + .03), y + 1.7, z + b * d / 4); } for (const h of [1.1, 2.2, 3.3]) { put('wood', box(w, .2, .15, .8), x, y + h, z + a * (d / 2 + .03)); put('wood', box(.15, .2, d, .8), x + a * (w / 2 + .03), y + h, z); } for (const b of [-1, 1]) put('wood', box(.17, 1.9, .12, .8).rotateZ(b * .75), x + b * w * .37, y + 1.7, z + a * (d / 2 + .02)); }
      for (const a of [-1, 1]) { const L = Math.hypot(d / 2 + .8, 3.4), g = new THREE.BoxGeometry(w + 1.1, .34, L, 14, 1, 10), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) { u.setXY(i, p.getX(i) * .35, p.getZ(i) * .35); p.setY(i, p.getY(i) + (noise(p.getX(i) * 1.1 + 9, p.getZ(i) * 1.1 + 9) - .5) * .22 - (burnt && Math.abs(p.getX(i) - .6) < 1.2 && Math.abs(p.getZ(i)) < .9 ? 1.2 : 0)); } g.computeVertexNormals(); put('thatch', g.rotateX(a * Math.atan2(3.4, d / 2 + .8)), x, y + 4.9, z + a * (d / 4 + .2)); }
      const sh = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, 3)]); for (const a of [-1, 1]) { const g = new THREE.ExtrudeGeometry(sh, { depth: .2, bevelEnabled: false }), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * .36, u.getY(i) * .36); put('plaster', g, x + a * (w / 2 - .1) - .1, y + 3.3, z, Math.PI / 2); }
      put('wood', box(1.1, 2.1, .14, .8), x + w * .12, y + 1.2, z - d / 2 - .08); put('dark', box(.7, .7, .16), x - w * .25, y + 2, z - d / 2 - .02); put('stone', box(.9, 3.4, .9), x + w * .3, y + 5.4, z + .8);
    }
    const barrels = []; for (let i = 0; i < 46; i++) {
      const f = FLAGS[srand() * 4 | 0], a = srand(6.28), r = srand(7.5, 14), x = f.x + Math.cos(a) * r, z = f.z + Math.sin(a) * r; if (dirtAt(x, z) > .75) continue; const y = height(x, z), k = srand();
      if (k < .4) { for (let q = 0; q < 1 + (srand() * 3 | 0); q++) { const bx = x + q * .8, bz = z + (q % 2) * .35; barrels.push([bx, height(bx, bz) - .03, bz, 1.05, srand(6)]); addCirc(bx, bz, .4, y + .9); } } else if (k < .6) { put('thatch', cyl(.75, .75, 1.3, 20, .6).rotateZ(1.57), x, y + .7, z, srand(6)); addCirc(x, z, .8, y + 1.3); }
      else { for (let j = -2; j < 3; j++) { const px = x + j * .55; put('wood', cyl(.015, .085, 2.3, 8, .8).rotateX((f.z > 0 ? -.7 : .7) + srand(-.08, .08)), px, y + .6, z); addCirc(px, z, .25, y + 1.3); } put('wood', cyl(.08, .09, 3.1, 8, .8).rotateZ(1.57), x, y + .5, z); } }
    for (const k in bag) { const m = new THREE.Mesh(THREE.mergeGeometries(bag[k].map(g => { for (const n in g.attributes) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); return g; })), M[k]); m.castShadow = m.receiveShadow = true; scene.add(m); }

    /* dalgalanan kumaş */
    const emblem = canvasTex(256, 512, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, v = 205 + ((x + y) % 2) * 14 + fbm(x * .03, y * .012, 4) * 70 - 35 - smooth(.7, 1, y / h) * 60 * fbm(x * .05, y * .05, 3); im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = y > h - 34 * noise(x * .09, 4) ? 0 : 255; } g.putImageData(im, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(12,8,4,.72)'; g.fillRect(w / 2 - 15, 100, 30, 270); g.fillRect(w / 2 - 70, 170, 140, 30); g.fillStyle = 'rgba(20,14,6,.4)'; g.fillRect(8, 0, 6, h); g.fillRect(w - 14, 0, 6, h); });
    const cloth = (col, hang) => { const m = new THREE.MeshStandardMaterial({ color: col, roughness: .95, side: THREE.DoubleSide, map: emblem, alphaTest: .5 }); m.onBeforeCompile = s => { s.uniforms.T = time; s.vertexShader = 'uniform float T;\n' + s.vertexShader.replace('#include <beginnormal_vertex>', hang ? 'float w=1.-uv.y,A=T*1.7+position.y*1.2+modelMatrix[3].x;vec3 objectNormal=normalize(vec3(.25*cos(position.x*7.)*w,-.14*cos(A)*w,1.));' : 'float w=uv.x,A=T*5.-position.x*2.6,B=T*3.1+position.y*3.-position.x;vec3 objectNormal=normalize(vec3(.62*cos(A)*w,-.3*cos(B)*w,1.));').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (hang ? 'transformed.z+=sin(A)*.12*w+sin(position.x*7.)*.035*w;' : 'transformed.z+=sin(A)*.24*w+sin(B)*.1*w;transformed.y-=w*w*.3;')); }; m.customProgramCacheKey = () => 'c' + hang; return m; };
    for (const [x, y, z, w, h, t, s] of banners) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 8, 18), cloth(TEAM_COLORS[t].clone().multiplyScalar(1.5), 1)); m.position.set(x, y - h / 2, z - s * .14); m.rotation.y = s > 0 ? Math.PI : 0; m.castShadow = m.receiveShadow = true; scene.add(m); }
    const gold = new THREE.MeshStandardMaterial({ color: 0xc08a35, metalness: 1, roughness: .35 }), rockM = Lib.std('rock');
    for (const f of FLAGS) { f.y = height(f.x, f.z); const p = new THREE.Mesh(cyl(.055, .085, 9, 12, .8), M.wood); p.position.set(f.x, f.y + 4.5, f.z); p.castShadow = true; const b = new THREE.Mesh(new THREE.ConeGeometry(.07, .4, 8), gold); b.position.set(f.x, f.y + 9.2, f.z); const c = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2, 30, 12).translate(1.7, 0, 0), cloth(0xd8d0bd, 0)); c.position.set(f.x, f.y + 7.8, f.z); c.castShadow = true; f.cloth = c; scene.add(p, b, c); addCirc(f.x, f.z, .9, f.y + 1.2); }

    /* ağaçlar: gerçek yaprak fotoğraflarından kümeler */
    const LN = 'vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;', leafMat = k => { const m = new THREE.MeshLambertMaterial({ map: Lib.tex(k, true, false), alphaTest: .4, side: THREE.DoubleSide }); m.onBeforeCompile = s => { s.uniforms.T = time; s.uniforms.sunW = sunV; s.vertexShader = 'uniform float T;varying vec3 vWp;varying float vH;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat P=position.x+position.y*1.7+instanceMatrix[3].x;transformed+=vec3(sin(T*1.5+P),sin(T*2.7+P*2.)*.5,cos(T*1.2+P))*.05;vWp=(instanceMatrix*vec4(transformed,1.)).xyz;vH=length(position.xz);'); s.fragmentShader = 'uniform vec3 sunW;varying vec3 vWp;varying float vH;\n' + s.fragmentShader.replace('#include <normal_fragment_begin>', LN).replace('#include <emissivemap_fragment>', 'float tr=pow(max(0.,dot(normalize(vWp-cameraPosition),sunW)),3.);totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.1,1.15,.5)*(.05+tr*.75);').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=1.25*(.42+.58*smoothstep(.1,1.9,vH));'); }; m.customProgramCacheKey = () => 'leaf'; return m; };
    /* dal kartı: kökü (x,y,z), yönü (dx,dy,dz); atlas 2x2 gerçek dal */
    const X3 = new THREE.Vector3(), Y3 = new THREE.Vector3(), Z3 = new THREE.Vector3(), M4 = new THREE.Matrix4();
    const bough = (w, l, x, y, z, dx, dy, dz, roll, nx, ny, nz, bend = 0) => { const g = new THREE.PlaneGeometry(w, l, 1, bend ? 2 : 1).translate(0, l / 2, 0), p = g.attributes.position, u = g.attributes.uv, k = srand() * 4 | 0; for (let i = 0; i < u.count; i++) { const t = u.getY(i); p.setZ(i, p.getZ(i) - bend * t * t * l); u.setXY(i, (u.getX(i) * .97 + .015 + k % 2) / 2, (t * .97 + .015 + (k >> 1)) / 2); } Y3.set(dx, dy, dz).normalize(); X3.set(0, 1, 0).cross(Y3); if (X3.lengthSq() < .01) X3.set(1, 0, 0); X3.normalize().applyAxisAngle(Y3, roll); Z3.crossVectors(X3, Y3); g.applyMatrix4(M4.makeBasis(X3, Y3, Z3).setPosition(x, y, z)); const n = g.attributes.normal, q = Math.hypot(nx, ny, nz) || 1; for (let i = 0; i < n.count; i++) n.setXYZ(i, nx / q, ny / q, nz / q); return g; };
    const brs = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, h = 2.3 + i * .36, l = 2.9 - i * .15, e = .8 + srand(.3); brs.push([a, h, l, e, Math.cos(a) * Math.sin(e) * l, h + Math.cos(e) * l, Math.sin(a) * Math.sin(e) * l]); }
    const oakC = (n, big) => { const gs = []; for (const b of brs) for (let i = 0; i < n; i++) { const t = srand(.45, 1), x0 = b[4] * t, y0 = lerp(b[1], b[5], t), z0 = b[6] * t, a = srand(6.28), c = srand(-.5, 1), q = Math.sqrt(1 - c * c), dx = Math.cos(a) * q + b[4] * .25, dy = c + .15, dz = Math.sin(a) * q + b[6] * .25; gs.push(bough(1.15 * big, 1.35 * big, x0, y0, z0, dx, dy, dz, srand(6.28), x0 + dx, y0 - 4 + dy, z0 + dz)); } for (let i = 0; i < n * 2; i++) { const a = srand(6.28), q = srand(.9); gs.push(bough(1.15 * big, 1.4 * big, Math.cos(a) * q * .5, 5.5 + srand(.9), Math.sin(a) * q * .5, Math.cos(a) * q, 1, Math.sin(a) * q, srand(6), Math.cos(a), 1.2, Math.sin(a))); } return THREE.mergeGeometries(gs); };
    const pineC = (lv, per, big) => { const gs = []; for (let i = 0; i < lv; i++) { const t = i / (lv - 1), len = (1 - t) * 2.5 + .35, y = 1.3 + t * 8.6; for (let k = 0; k < per; k++) { const a = (k + srand(.55)) / per * 6.283 + i * 1.9, L = len * srand(.72, 1.12), dx = Math.cos(a), dz = Math.sin(a), dy = lerp(-.28, .75, t * t) + srand(-.1, .1), yy = y + srand(-.18, .18); for (const r of big > 1 ? [0] : [.45, -.5]) gs.push(bough(L * .82 * big, L, dx * .04, yy, dz * .04, dx, dy, dz, r + srand(-.15, .15), dx, .75, dz, .1)); } } gs.push(bough(.5, 1, 0, 9.5, 0, 0, 1, 0, 0, 0, 1, 0), bough(.5, 1, 0, 9.5, 0, 0, 1, 0, 1.57, 0, 1, 0)); return THREE.mergeGeometries(gs); };
    const limb = (r0, r1, l) => { const g = new THREE.CylinderGeometry(r0, r1, l, 9, 3), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * l * .7); return g.translate(0, l / 2, 0); };
    const oakT = THREE.mergeGeometries([limb(.1, .34, 5.6), limb(.3, .56, .8), ...brs.map(b => limb(.025, .11, b[2]).rotateZ(-b[3]).rotateY(-b[0]).translate(0, b[1], 0))]), pineT = limb(.03, .27, 9.6), spots = [[], []], far = [[], []];
    for (let i = 0; i < 2600 && spots[0].length + spots[1].length < 250; i++) { const a = srand(6.28), r = 18 + Math.sqrt(srand()) * 125, x = Math.cos(a) * r, z = Math.sin(a) * r; if (dirtAt(x, z) > .05 || (Math.abs(x) < 42 && Math.abs(z) > 56)) continue; if (FLAGS.some(f => Math.hypot(x - f.x, z - f.z) < 17)) continue; if (r < 112 && srand() > .12 + .6 * smooth(45, 105, r) * smooth(.45, .6, fbm(x * .03 + 7, z * .03, 2))) continue; const k = srand() < (r > 100 ? .6 : .3) ? 0 : 1, s = srand(.85, 1.5); spots[k].push([x, height(x, z) - .15, z, s, srand(6.28)]); if (r < 130) addCirc(x, z, .42 * s, 12); }
    for (let i = 0; i < 9000 && far[0].length + far[1].length < 1500; i++) { const a = srand(6.28), r = srand(138, 238), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.max(Math.abs(x), Math.abs(z)) > 250 || fbm(x * .018 + 3, z * .018, 3) < .47) continue; far[srand() < .68 ? 0 : 1].push([x, height(x, z) - .3, z, srand(1, 1.8), srand(6.28)]); }
    const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color();
    const inst = (g, m, L, colf, sh = true) => { const I = new THREE.InstancedMesh(g, m, L.length); L.forEach((p, i) => { I.setMatrixAt(i, mtx.compose(new THREE.Vector3(p[0], p[1], p[2]), q.setFromAxisAngle(up, p[4]), new THREE.Vector3(p[3], p[3], p[3]))); if (colf) I.setColorAt(i, colf()); }); I.castShadow = sh; I.receiveShadow = true; I.frustumCulled = false; scene.add(I); return I; };
    const lo = leafMat('oak'), lp = leafMat('fir'), bk = k => { const m = new THREE.MeshStandardMaterial({ map: Lib.tex(k, true), roughness: .95 }); m.normalMap = Lib.tex(k === 'firbark' ? 'firbark_n' : 'bark_n'); return m; }, co = () => { const v = srand(.5, .88); return col.setRGB(v * srand(.9, 1.25), v, v * .85).clone(); }; inst(pineC(20, 6, 1), lp, spots[0], co); inst(oakC(18, 1.1), lo, spots[1], co); inst(pineT, bk('firbark'), spots[0]); inst(oakT, bk('oakbark'), spots[1]); const cf = () => co().multiplyScalar(.62); inst(pineC(9, 5, 1.35), lp, far[0], cf, false); inst(oakC(5, 1.9), lo, far[1], cf, false);
    { const m = Lib.modelMat('m_barrel'); inst(Lib.geo('m_barrel'), m, barrels); }
    /* kayalar */
    const rg = new THREE.SphereGeometry(1, 30, 20), rp = rg.attributes.position; for (let i = 0; i < rp.count; i++) { const x = rp.getX(i), y = rp.getY(i), z = rp.getZ(i), rid = 1 - Math.abs(fbm(x * 1.7 + 9, y * 1.7 + z * 1.4 + 9, 4) * 2 - 1), k = .55 + rid * .5 + (Math.round(fbm(x * 1.1 + 4, z * 1.1 + y + 4, 2) * 6) / 6 - .5) * .35; rp.setXYZ(i, x * k * 1.25, y * k * .85, z * k); } rg.computeVertexNormals();
    rockM.onBeforeCompile = s => { s.uniforms.gT = gt.grass2; s.vertexShader = 'varying vec3 vW,vO,vQ;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat sz=length(instanceMatrix[0].xyz);vO=position*sz;vQ=normal;vW=normalize(mat3(instanceMatrix)*normal);'); s.fragmentShader = 'varying vec3 vW,vO,vQ;uniform sampler2D gT;vec4 tri(sampler2D t,float k){vec3 w=pow(abs(normalize(vQ)),vec3(4.));w/=w.x+w.y+w.z;return texture2D(t,vO.zy*k)*w.x+texture2D(t,vO.xz*k)*w.y+texture2D(t,vO.xy*k)*w.z;}\n' + s.fragmentShader.replace('#include <map_fragment>', 'vec4 ta=tri(map,.55);float ms=smoothstep(.55,.9,normalize(vW).y+(ta.g-.4)*1.2);diffuseColor.rgb*=mix(ta.rgb,tri(gT,.9).rgb*vec3(.6,.75,.4),ms*.75);').replace('#include <normal_fragment_maps>', 'vec3 nq=tri(normalMap,.55).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(nq.x,0.,nq.y,0.)).xyz*.9);').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=.9;').replace('#include <aomap_fragment>', ''); };
    const rocks = []; for (const f of FLAGS) for (let i = 0; i < 11; i++) { const a = i / 11 * 6.28, s = srand(.2, .42); rocks.push([f.x + Math.cos(a) * srand(.5, 1.1), f.y + .05, f.z + Math.sin(a) * srand(.5, 1.1), s, srand(6)]); } for (let i = 0; i < 230; i++) { const a = srand(6.28), r = srand(14, 150), x = Math.cos(a) * r, z = Math.sin(a) * r; if (dirtAt(x, z) > .05 || (Math.abs(x) < 34 && Math.abs(z) > 70)) continue; const s = Math.pow(srand(), 3.4) * 2 + .13; rocks.push([x, height(x, z) - s * .15, z, s, srand(6.28)]); if (s > .55) addCirc(x, z, s * .95, height(x, z) + s * .6); } inst(rg, rockM, rocks.filter(r => r[3] > .5)); { const lo = new THREE.SphereGeometry(1, 14, 9), p = lo.attributes.position; for (let i = 0; i < p.count; i++) { const k = .62 + noise(p.getX(i) * 2.2 + 9, p.getY(i) * 2.2 + p.getZ(i) * 1.7 + 9) * .6; p.setXYZ(i, p.getX(i) * k * 1.2, p.getY(i) * k * .85, p.getZ(i) * k); } lo.computeVertexNormals(); inst(lo, rockM, rocks.filter(r => r[3] <= .5)); }

    /* çim: rengi zemindeki fotoğraftan alır, rüzgârda dalga dalga eğilir */
    const hd = new Uint16Array(N * N * 4); for (let i = 0; i < N * N; i++) { hd[i * 4] = THREE.DataUtils.toHalfFloat(H[i]); hd[i * 4 + 1] = THREE.DataUtils.toHalfFloat(D[i]); } const hT = new THREE.DataTexture(hd, N, N, THREE.RGBAFormat, THREE.HalfFloatType); hT.magFilter = hT.minFilter = THREE.LinearFilter; hT.needsUpdate = true;
    const gU = { C: { value: new THREE.Vector3() }, hT: { value: hT }, T: time, sunW: sunV, g1: gt.grass, g2: gt.grass2, nT: gt.nT }, lawns = [];
    for (const [GR, GNUM, tall, seg] of [[18, 11000, 1, 1], [70, 24000, 1.25, 0]]) {
      const gg = new THREE.InstancedBufferGeometry(), gp = [], gn = [], gix = []; for (let b = 0; b < (seg ? 6 : 4); b++) { const a = b * 2.31, rr = seg ? .12 : .2, ox = Math.cos(b * 2.4) * rr, oz = Math.sin(b * 2.4) * rr, c = Math.cos(a), s = Math.sin(a), h = .17 + (b * 37 % 5) * .045, l = .05 + (b * 13 % 4) * .035, k = gp.length / 3, W = seg ? .0048 : .010, n = seg ? 3 : 2; for (let i = 0; i <= n; i++) { const t = i / n, w = W * (1 - t * t * .96), y = h * t * (1 - t * .18), o = l * t * t; for (const q of [-1, 1]) { gp.push(ox + q * w * c - o * s, y, oz + q * w * s + o * c); gn.push(q * .55, t, 0); } if (i) { const e = k + i * 2; gix.push(e - 2, e - 1, e, e - 1, e + 1, e); } } }
      gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(gn, 3)); gg.setIndex(gix); const off = new Float32Array(GNUM * 4); for (let i = 0; i < GNUM; i++) off.set([Math.random() * GR, Math.random() * GR, Math.random() * 6.28, Math.random()], i * 4); gg.setAttribute('off', new THREE.InstancedBufferAttribute(off, 4));
      const gm = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }); gm.onBeforeCompile = s => {
        Object.assign(s.uniforms, gU); s.vertexShader = `attribute vec4 off;uniform vec3 C,sunW;uniform sampler2D hT,g1,g2,nT;uniform float T;varying vec3 vC;varying vec3 vP;varying float vY;\n` + s.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal=normalize(vec3(cos(off.z)*normal.x,1.,sin(off.z)*normal.x));').replace('#include <begin_vertex>', `
          vec2 g=off.xy+floor((C.xz-off.xy)/${GR}.+.5)*${GR}.;vec4 h=texture2D(hT,((g+${HALF}.)/${CELL}.+.5)/${N}.);float ds=distance(g,C.xz);vec3 a=textureLod(nT,g*.011,0.).rgb,b=textureLod(nT,g*.09,0.).rgb;
          float k=(1.-smoothstep(${GR}.*.32,${GR}.*.49,ds))${seg ? '' : '*smoothstep(3.,8.,ds)'}*(1.-smoothstep(.10,.42,h.g+off.w*.2))*(.45+off.w*.75+b.g*.7)*${tall.toFixed(2)}*mix(.7,1.3,a.r);float c=cos(off.z),s=sin(off.z);vec3 p=vec3(position.x*c-position.z*s,position.y,position.x*s+position.z*c);p*=k;p.xz*=${seg ? '1.' : '(1.+ds*.02)'};
          float gu=textureLod(nT,g*.012-T*vec2(.028,.015),0.).b;float w=smoothstep(.35,.75,gu)*1.15+sin(T*4.1+g.x*1.3+g.y)*.1;p.xz+=vec2(.8,.45)*w*p.y*.75;p.y*=1.-w*.16;
          vec2 aw=g+p.xz-C.xz;float ad=length(aw),pr=1.-smoothstep(.12,.7,ad);p.y*=1.-pr*.75;p.xz+=normalize(aw+.001)*pr*p.y*.8;
          vec3 transformed=vec3(g.x+p.x,h.r+p.y-.02,g.y+p.z);float gm=smoothstep(.38,.62,a.r*.55+b.g*.45);vec3 base=mix(textureLod(g1,g*.38,5.).rgb,textureLod(g2,g*.43,5.).rgb,gm)*mix(vec3(.78,.86,.68),vec3(1.16,1.08,.86),smoothstep(.3,.7,a.b));
          float dry=step(.82,off.w+b.r*.15);vC=mix(base*vec3(1.05,1.2,.8),mix(base*vec3(1.9,2.15,1.1),vec3(.44,.38,.20),dry*.75),normal.y)*(.78+off.w*.4);vY=normal.y;vP=transformed;`);
        s.fragmentShader = 'uniform vec3 sunW;varying vec3 vC,vP;varying float vY;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb=vC*mix(.55,1.,vY);').replace('#include <normal_fragment_begin>', LN).replace('#include <emissivemap_fragment>', 'float tr=pow(max(0.,dot(normalize(vP-cameraPosition),sunW)),4.);totalEmissiveRadiance+=vC*vec3(1.2,1.25,.5)*(.25+.75*vY)*(.34+tr*1.7);'); }; gm.customProgramCacheKey = () => 'gr' + seg;
      const m = new THREE.Mesh(gg, gm); gg.instanceCount = GNUM; m.frustumCulled = false; m.receiveShadow = true; scene.add(m); lawns.push([gg, GNUM]);
    }
    /* yanan köyün dumanı */
    const puff = canvasTex(128, 128, (g, w, h) => { const im = g.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4, d = Math.hypot(x - 64, y - 64) / 64, n = fbm(x * .05, y * .05, 5); im.data[k] = im.data[k + 1] = im.data[k + 2] = 130 + n * 125; im.data[k + 3] = clamp((1 - d) * 1.9 * smooth(.2, .75, n + (1 - d) * .35)) * 255; } g.putImageData(im, 0, 0); }, true), smoke = [];
    for (const [x, z, s] of [[60, 6, 1], [37, -16, .8], [-88, -70, 1.6], [95, 62, 1.7]]) for (let i = 0; i < 16; i++) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, color: 0x2c2926, rotation: srand(6) })); m.userData = { x, z, s, y: height(x, z) + 5, o: i / 16 }; smoke.push(m); scene.add(m); }

    return { sun, sky, density(k) { for (const [g, n] of lawns) g.instanceCount = n * k | 0; },
      update(t, cam) {
        time.value = t; gU.C.value.copy(cam); const s = 84 / 4096 * 8, x = Math.round(cam.x / s) * s, z = Math.round(cam.z / s) * s, y = height(cam.x, cam.z); sun.target.position.set(x, y, z); sun.position.set(x, y, z).addScaledVector(SUN, 95);
        for (const m of smoke) { const u = m.userData, a = (u.o + t * .018 / u.s) % 1; m.position.set(u.x + a * 15 * u.s + Math.sin(a * 9 + u.x) * .8, u.y + a * 30 * u.s, u.z + a * 8 * u.s); m.scale.setScalar((2 + a * 13) * u.s); m.material.opacity = smooth(0, .07, a) * (1 - a) * .62; m.material.rotation += .0012; }
      } };
  }
  return { height, dirtAt, collide, solidAt, build, addCirc };
})();
