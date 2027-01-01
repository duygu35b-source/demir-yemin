/* Zırhlı asker parçaları: taranmış plaka, zincir, kumaş, deri dokularıyla; silahlar, at, parçacıklar */
'use strict';
const TL = { plate: 0, mail: 1, cloth: 2, leather: 3, rust: 4, plain: 5 };
/* paint: renk çarpanı + (doku katmanı, metal, takım rengi maskesi) */
function paint(g, hex, layer = 5, metal = 0, team = 0) {
  g = g.index ? g.toNonIndexed() : g.clone(); for (const n in g.attributes) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  const n = g.attributes.position.count, c = new THREE.Color(hex), C = new Float32Array(n * 3), M = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { C.set([c.r, c.g, c.b], i * 3); M.set([layer, metal, team], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('aMat', new THREE.BufferAttribute(M, 3)); return g;
}
const steel = (g, c = 0xd2d4d8) => paint(g, c, 0, 1), mail = g => paint(g, 0xb4b6bb, 1, .85), leather = (g, c = 0xb9a08a) => paint(g, c, 3), brass = g => paint(g, 0xa98a55, 0, 1), wood = g => paint(g, 0xa98a66, 3), cloth = g => paint(g, 0xffffff, 2, 0, 1), linen = (g, c = 0xcfc4ac) => paint(g, c, 2), skin = g => paint(g, 0x8a5b42), dark = g => paint(g, 0x050505);
let Q = 1; const sg = (n, m) => Math.max(m, Math.round(n * Q));
const lathe = (pts, sz = 1, seg = 22) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), sg(seg, 7)).scale(1, 1, sz);
const bx = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const sp = (r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, a = 18, b = 12) => new THREE.SphereGeometry(r, sg(a, 6), sg(b, 4)).scale(sx, sy, sz).translate(x, y, z);
const cy = (r1, r0, h, y = 0, n = 14) => new THREE.CylinderGeometry(r1, r0, h, sg(n, 5)).translate(0, y + h / 2, 0);
/* uzak sürümlerde gözle seçilmeyen küçük parçalar atılır */
const join = a => THREE.mergeGeometries((Q >= .5 ? a : (b => b.length ? b : a)(a.filter(g => { g.computeBoundingSphere(); return g.boundingSphere.radius > (Q < .3 ? .055 : .024); }))).map(g => g.index ? g.toNonIndexed() : g));
/* kumaş kıvrımı: çevresel dalga */
const folds = (g, k, amp, y0, y1) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), w = smooth(y0, y1, y), a = Math.atan2(z, x), f = 1 + w * amp * (Math.sin(a * k) + .5 * Math.sin(a * (k * 2 + 1) + 1.3) + .4 * Math.sin(y * 23 + a * 3)); p.setX(i, x * f); p.setZ(i, z * f); } g.computeVertexNormals(); return g; };
/* plakada hafif yassılık ve göçük */
const dent = (g, s, a) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), f = 1 + (noise(x * s + 9, y * s + z * s + 5) - .5) * a; p.setXYZ(i, x * f, y, z * f); } g.computeVertexNormals(); return g; };
const coif = (o = 0, low) => mail(folds(lathe(low ? [[.205, -.045], [.175, .0], [.125, .05], [.1, .075]] : [[.205, -.045], [.175, .0], [.128, .05], [.115, .11], [.118, .2]], 1.04, 28).translate(0, 0, .018 + o), 7, .03, .1, -.03));
const face = () => [skin(sp(.093, 0, .17, -.012, 1, 1.2, 1.05)), skin(sp(.016, 0, .158, -.112, .9, 1.6, 1.2)), dark(sp(.014, -.034, .184, -.095, 1.3, .7, .6)), dark(sp(.014, .034, .184, -.095, 1.3, .7, .6)), mail(sp(.1, 0, .095, -.022, 1.02, .78, 1.02))];

const PARTS = {
  torso: () => join([
    cloth(folds(lathe([[.17, -.05], [.163, .03], [.172, .12], [.196, .24], [.213, .34], [.2, .42], [.15, .485], [.1, .52]], .7, 40), 6, .018, .5, 0)),
    cloth(folds(lathe([[.29, -.6], [.278, -.46], [.256, -.28], [.214, -.1], [.174, .01]], .92, 46), 9, .05, 0, -.5)),
    mail(folds(lathe([[.262, -.5], [.24, -.3], [.168, -.02]], .88, 34), 8, .03, 0, -.4)), linen(lathe([[.283, -.598], [.245, -.3], [.16, -.02]], .9, 28).scale(-1, 1, 1), 0x4a4438),
    leather(lathe([[.17, .0], [.186, .006], [.188, .05], [.172, .056]], .74, 34), 0x8f7460), brass(new THREE.TorusGeometry(.026, .005, 6, 16).translate(.015, .028, -.142)), brass(bx(.006, .05, .008, .015, .028, -.143)), leather(bx(.028, .17, .007, .05, -.07, -.147), 0x8f7460),
    leather(cy(.02, .016, .2, -.24).rotateZ(.25).translate(-.2, .02, .03), 0x7a5f4a), brass(sp(.018, -.145, .005, .035)), leather(sp(.05, .17, -.06, .05, 1, 1.15, .7), 0x94785c),
    mail(lathe([[.215, .395], [.19, .455], [.12, .52], [.085, .57]], .86, 30))]),
  helm0: () => join([ /* kazan miğfer */
    steel(dent(lathe([[.118, .005], [.124, .02], [.131, .12], [.131, .215], [.122, .275], [.1, .315], [.055, .335], [0, .34]], 1.14, 34), 22, .035)), dark(bx(.085, .011, .05, -.058, .2, -.126)), dark(bx(.085, .011, .05, .058, .2, -.126)), brass(bx(.02, .3, .012, 0, .155, -.148)), brass(bx(.2, .02, .02, 0, .222, -.134)), brass(bx(.2, .014, .02, 0, .18, -.135)), steel(lathe([[.133, .268], [.1375, .272], [.1375, .282], [.13, .286]], 1.13, 34)),
    ...[-1, 1].flatMap(s => [0, 1, 2, 3].flatMap(i => [0, 1].map(j => dark(sp(.0045, s * (.028 + i * .016), .075 + j * .03, -.144 + i * .0055, 1, 1, .6, 6, 5))))), coif(.006, 1)]),
  helm1: () => join([ /* burunluklu miğfer */
    ...face(), coif(.018), steel(dent(lathe([[.117, .195], [.119, .225], [.108, .285], [.075, .345], [.03, .385], [0, .395]], 1.14, 30), 22, .03)), steel(lathe([[.12, .192], [.126, .195], [.126, .222], [.12, .226]], 1.14, 30)), steel(bx(.02, .095, .012, 0, .175, -.14)), steel(bx(.008, .19, .008, 0, .31, -.098).rotateX(0))]),
  helm2: () => join([ /* demir şapka */
    ...face(), linen(folds(lathe([[.19, -.03], [.16, .01], [.126, .06], [.117, .22]], 1.05, 26).translate(0, 0, .02), 6, .03, .1, 0), 0x9a8a6c), steel(dent(lathe([[.2, .188], [.198, .194], [.15, .215], [.12, .232], [.113, .275], [.075, .325], [0, .345]], 1.1, 34), 20, .03)), leather(bx(.012, .16, .01, -.1, .12, -.04)), leather(bx(.012, .16, .01, .1, .12, -.04))]),
  helm3: () => join([ /* vizörlü başlık */
    coif(.012), steel(dent(lathe([[.116, .08], [.123, .13], [.123, .22], [.1, .3], [.05, .36], [0, .385]], 1.16, 32), 20, .03)), steel(new THREE.SphereGeometry(.108, sg(22, 8), sg(14, 6)).translate(0, 0, 0).applyMatrix4(new THREE.Matrix4().makeScale(1.03, 1, 1.15)).translate(0, .15, -.03)), steel(new THREE.ConeGeometry(.07, .13, sg(16, 7)).rotateX(-Math.PI / 2 - .12).translate(0, .125, -.175)), dark(bx(.075, .009, .03, -.045, .207, -.131).rotateY(.0)), dark(bx(.075, .009, .03, .045, .207, -.131)), brass(sp(.014, -.123, .2, .0)), brass(sp(.014, .123, .2, .0)), ...[-1, 1].flatMap(s => [0, 1, 2].map(i => dark(sp(.004, s * (.03 - i * .005), .12 + i * .014, -.18 + i * .012, 1, 1, 1, 6, 5))))]),
  uarm: () => join([mail(folds(lathe([[.0, -.05], [.06, -.03], [.073, .03], [.068, .15], [.06, .24], [.058, .31]], 1, 22), 5, .035, 0, .12)), steel(dent(lathe([[.0, .1], [.055, .085], [.095, .04], [.108, -.02], [.1, -.06]], .98, 24).rotateX(Math.PI).translate(0, .035, 0), 20, .04)), steel(lathe([[.081, .1], [.079, .17], [.074, .18]], 1, 20)), steel(lathe([[.076, .17], [.073, .23], [.07, .238]], 1, 20)), leather(lathe([[.071, .2], [.0735, .205], [.0735, .22], [.071, .225]], 1, 18), 0x8f7460), steel(sp(.064, 0, .292, 0, 1, .95, 1.05)), steel(lathe([[.05, 0], [.09, .01], [.05, .016]], 1, 16).rotateZ(1.57).translate(.06, .292, 0))]),
  farm: () => join([mail(cy(.05, .056, .1, -.02)), steel(dent(lathe([[.058, .03], [.063, .07], [.056, .15], [.044, .225], [.046, .235]], 1.02, 26), 26, .03)), leather(lathe([[.061, .07], [.066, .074], [.066, .09], [.061, .094]], 1.02, 22), 0x8f7460), leather(lathe([[.05, .17], [.054, .174], [.054, .188], [.049, .192]], 1.02, 22), 0x8f7460), steel(lathe([[.04, .262], [.05, .25], [.066, .2], [.069, .192], [.066, .19], [.048, .24]], 1.02, 26)), leather(cy(.034, .04, .06, .235))]),
  /* kabzayı saran el; y = kabza ekseni, +z = bileğe doğru */
  hand: () => { if (Q < 1) return join([steel(new THREE.SphereGeometry(.05, 6, 5).translate(0, 0, .015)), leather(new THREE.SphereGeometry(.038, 5, 4).translate(0, 0, -.015), 0x8f7460)]); const g = [leather(sp(.04, 0, 0, .034, .78, 1.1, .7), 0x8f7460), steel(sp(.036, 0, 0, .056, 1, 1.05, 1.05)), ...[0, 1, 2].map(i => steel(sp(.0415 - i * .001, 0, 0, .044 + i * .009, 1, 1.12, .32)))]; for (let i = 0; i < 4; i++) { const y = .034 - i * .0225, r = .029 - (i === 3 ? .003 : 0); g.push(leather(new THREE.TorusGeometry(r, .0112, sg(9, 5), sg(18, 7), 4.5).rotateX(Math.PI / 2).rotateY(-.75).translate(0, y, .002), 0x8f7460)); for (let k = 0; k < 2; k++) { const a = -.15 - k * .95; g.push(steel(sp(.0125, Math.cos(a) * (r + .005), y, Math.sin(a) * (r + .005) + .002, 1, .82, 1, 9, 7))); } } g.push(leather(new THREE.TorusGeometry(.029, .0125, sg(9, 5), sg(14, 6), 2.6).rotateX(Math.PI / 2 + .35).rotateY(2.2).translate(0, .03, .004), 0x8f7460), steel(dent(sp(.043, .006, .002, .036, .92, 1.1, .74), 30, .04))); return join(g); },
  thigh: () => join([mail(folds(lathe([[.0, -.06], [.085, -.03], [.1, .05], [.088, .25], [.066, .45], [.06, .49]], 1.05, 22), 5, .025, 0, .2)), steel(dent(lathe([[.105, .12], [.1, .2], [.084, .34], [.078, .36]], 1.06, 24).translate(0, 0, -.004), 18, .03)), steel(sp(.073, 0, .458, -.014, 1, 1.05, 1.08)), steel(lathe([[.05, 0], [.088, .01], [.05, .016]], 1, 16).rotateZ(1.57).translate(.066, .458, 0)), leather(lathe([[.096, .24], [.1, .245], [.099, .262], [.094, .266]], 1.07, 20), 0x8f7460)]),
  shin: () => join([mail(cy(.05, .062, .42, 0, 16)), steel(dent(lathe([[.06, .035], [.068, .07], [.073, .14], [.06, .26], [.047, .37], [.052, .4]], 1.1, 26), 22, .03)), leather(lathe([[.072, .1], [.077, .104], [.077, .12], [.073, .124]], 1.1, 20), 0x8f7460), leather(cy(.05, .047, .07, .385), 0x7a5f4a)]),
  /* ayak: y = bilekten yukarı, -z = parmak ucu */
  foot: () => join([leather(sp(.05, 0, -.012, .012, .88, 1, 1.15), 0x7a5f4a), leather(sp(.05, 0, -.035, -.075, .98, .62, 1.9), 0x7a5f4a), leather(lathe([[0, 0], [.05, 0], [.051, .016], [0, .016]], 2.75, 18).translate(0, -.072, -.05), 0x4c3a2c), steel(sp(.0525, 0, -.026, -.085, .97, .6, 1.72)), ...[0, 1, 2].map(i => steel(lathe([[.049, 0], [.053, .002], [.053, .012], [.05, .014]], .8, 16).rotateX(1.25).translate(0, -.03 + i * .004, -.1 + i * .035)))]),
  sword: () => blade(.84, .17, .05), long: () => blade(1.1, .3, .055),
  axe: () => { const s = new THREE.Shape(); s.moveTo(0, -.06); s.quadraticCurveTo(.12, -.07, .22, -.15); s.quadraticCurveTo(.28, 0, .22, .16); s.quadraticCurveTo(.12, .08, 0, .06); return join([wood(cy(.02, .024, 1.3, -.45, 7)), steel(new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: false }).translate(.01, .74, -.006)), steel(bx(.07, .13, .05, 0, .74))]); },
  spear: () => join([wood(cy(.016, .019, 2.15, -.85)), steel(new THREE.CylinderGeometry(.001, .036, .3, 4).scale(1, 1, .3).translate(0, 1.5, 0)), steel(new THREE.CylinderGeometry(.036, .012, .09, 4).scale(1, 1, .3).translate(0, 1.305, 0)), steel(cy(.018, .021, .14, 1.13)), leather(cy(.022, .022, .3, -.12)), linen(folds(bx(.012, .13, .03, .02, 1.08, .0), 3, .1, 0, 1), 0xa08c70)]),
  bow: () => { const c = new THREE.CatmullRomCurve3([[0, -.78, .2], [0, -.72, .09], [0, -.4, -.03], [0, 0, -.02], [0, .4, -.03], [0, .72, .09], [0, .78, .2]].map(p => new THREE.Vector3(...p))), t = new THREE.TubeGeometry(c, 40, .0145, 9); return join([wood(t), leather(cy(.02, .02, .15, -.075).translate(0, 0, -.018), 0x8f7460)]); },
  string: () => linen(cy(.0015, .0015, 1, 0, 5), 0xe8dcc0),
  arrow: () => join([wood(cy(.0045, .0045, .74, 0, 6)), steel(new THREE.ConeGeometry(.011, .06, 4).translate(0, .77, 0)), ...[0, 2.09, 4.18].map(a => linen(bx(.02, .1, .0012, .013, .07).rotateY(a), 0xe6e2d6))]),
  taxe: () => { const s = new THREE.Shape(); s.moveTo(0, -.03); s.quadraticCurveTo(.08, -.03, .14, -.1); s.quadraticCurveTo(.17, 0, .13, .08); s.lineTo(0, .03); return join([wood(cy(.013, .015, .4, -.2)), steel(new THREE.ExtrudeGeometry(s, { depth: .014, bevelEnabled: false }).translate(0, .15, -.007))]); },
  shield: () => { const s = new THREE.Shape(); s.moveTo(-.25, .38); s.quadraticCurveTo(0, .62, .25, .38); s.quadraticCurveTo(.26, -.2, 0, -.8); s.quadraticCurveTo(-.26, -.2, -.25, .38); return join([wood(new THREE.ExtrudeGeometry(s, { depth: .02, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, .0)), cloth(new THREE.ExtrudeGeometry(s, { depth: .01, bevelEnabled: false, curveSegments: 4 }).translate(0, 0, -.01))]); }
};
function blade(L, grip, w) { return join([steel(new THREE.CylinderGeometry(w * .3, w * .5, L, 4).scale(1, 1, .2).translate(0, .07 + L / 2, 0)), steel(new THREE.CylinderGeometry(.0005, w * .3, .1, 4).scale(1, 1, .2).translate(0, L + .12, 0)), brass(bx(.24, .022, .026, 0, .06)), leather(cy(.016, .018, grip, .05 - grip, 6)), brass(sp(.03, 0, .03 - grip, 0, 1, 1, .7))]); }

/* Parça havuzu: her karede matrisler yeniden yazılır */
const Parts = (() => {
  const P = {}; let T;
  const CAP = { arrow: 420, string: 260, taxe: 60, uarm: 540, farm: 540, thigh: 540, shin: 540, foot: 540, hand: 540 };
  function material(skirt) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: skirt ? THREE.DoubleSide : THREE.FrontSide });
    m.onBeforeCompile = s => {
      s.uniforms.tA = { value: T[0] }; s.uniforms.tN = { value: T[1] };
      s.vertexShader = (skirt ? 'attribute vec4 aLeg;\n' : '') + 'attribute vec3 aMat;varying vec3 vMat,vOn;varying vec4 vO;varying mat3 vM;\n' + s.vertexShader.replace('#include <color_vertex>', 'vColor=mix(color,instanceColor*1.12+.008,aMat.z);vMat=aMat;vOn=normal;vO=vec4(position,fract(instanceColor.r*37.+instanceColor.b*91.)*2.);vM=mat3(normalize(normalMatrix*instanceMatrix[0].xyz),normalize(normalMatrix*instanceMatrix[1].xyz),normalize(normalMatrix*instanceMatrix[2].xyz));')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (skirt ? 'if(position.y<0.){float w=smoothstep(.02,-.32,position.y);transformed.xz+=mix(aLeg.xy,aLeg.zw,smoothstep(-.13,.13,position.x))*w;transformed.y+=dot(aLeg,aLeg)*.16*w;}' : ''));
      s.fragmentShader = `\n#define CREST ${skirt ? '1.' : '0.'}\nprecision highp sampler2DArray;uniform sampler2DArray tA,tN;varying vec3 vMat,vOn;varying vec4 vO;varying mat3 vM;float gR,gL;vec3 gN;
        /* gürültü, normal dizisinin alfa kanalından tek örnekle okunur */
        float nn(vec3 x){return texture(tN,vec3((x.xy+x.z*vec2(.737,.413))/32.,0.)).a;}\n` + s.fragmentShader
        .replace('#include <color_fragment>', `gL=floor(vMat.x+.5);vec3 on=normalize(vOn),bw=pow(abs(on),vec3(5.));bw/=bw.x+bw.y+bw.z;vec3 bc=vColor.rgb,vp=vO.xyz,vS=vec3(vO.w,0.,0.);gN=on;gR=.62;
          float g1=nn(vp*9.+vS*7.),g2=nn(vp*55.);
          if(gL<4.5){float k=gL<.5?2.1:gL<1.5?7.2:gL<2.5?5.5:3.2;vec3 q=vp*k,dx=dFdx(q),dy=dFdy(q);vec4 a=vec4(0.);vec3 nx=vec3(0.),ny=nx,nz=nx;bw=max(bw-.07,0.);bw/=bw.x+bw.y+bw.z;if(bw.x>0.){a+=textureGrad(tA,vec3(q.zy,gL),dx.zy,dy.zy)*bw.x;nx=textureGrad(tN,vec3(q.zy,gL),dx.zy,dy.zy).xyz*2.-1.;}if(bw.y>0.){a+=textureGrad(tA,vec3(q.xz,gL),dx.xz,dy.xz)*bw.y;ny=textureGrad(tN,vec3(q.xz,gL),dx.xz,dy.xz).xyz*2.-1.;}if(bw.z>0.){a+=textureGrad(tA,vec3(q.xy,gL),dx.xy,dy.xy)*bw.z;nz=textureGrad(tN,vec3(q.xy,gL),dx.xy,dy.xy).xyz*2.-1.;}
            float ns=gL<.5?.55:gL<1.5?1.15:.8;
            gN=normalize(on+(vec3(0.,nx.y,nx.x)*bw.x+vec3(ny.x,0.,ny.y)*bw.y+vec3(nz.x,nz.y,0.)*bw.z)*ns);
            if(vMat.z>.5&&vOn.z<-.1){float cx=max(step(abs(vp.x),.021)*step(vp.y,.40)*step(.12,vp.y),step(abs(vp.y-.315),.021)*step(abs(vp.x),.095));bc=mix(bc,vec3(.60,.55,.44),cx*CREST);}bc*=a.rgb;gR=a.a;if(gL<.5)gR=clamp(.2+a.a*.42+g1*.18,.17,.85);else if(gL<1.5)gR=.42+a.a*.2;else if(gL<2.5)gR=.95;else gR=.45+a.a*.4;
            if(gL>1.5&&gL<2.5){vec3 w=vec3(17.,3.2,17.),e=vec3(.07,0.,0.);vec3 wp=vp*w+vS*9.+nn(vp*6.)*1.4;float c0=nn(wp);vec3 gr=vec3(nn(wp+vec3(.3,0.,0.))-c0,(nn(wp+vec3(0.,.3,0.))-c0)*.4,nn(wp+vec3(0.,0.,.3))-c0);gN=normalize(gN-gr*1.5);bc*=.72+.5*c0;bc=mix(bc,vec3(.10,.075,.05),smoothstep(-.22,-.62,vp.y+(g1-.5)*.35)*.72*CREST);}
            float sc=smoothstep(.90,.97,nn(vec3(vp.x*160.+vp.y*35.,vp.y*18.,vp.z*120.)))*(1.-step(.5,gL));gR=mix(gR,.6,sc);bc*=1.-sc*.25;
            float rs=smoothstep(.56,.82,g1*.72+g2*.3)*(gL<1.5?1.:0.);bc=mix(bc,vec3(.13,.075,.042),rs*.6);gR=mix(gR,.86,rs);}
          float di=smoothstep(.45,.85,g1*.6+nn(vp*19.+3.)*.45);bc=mix(bc,bc*vec3(.42,.35,.27),di*.62);bc*=.86+.22*g2;diffuseColor.rgb=bc;`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=gR;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=vMat.y*(1.-smoothstep(.6,.86,gR)*.55);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nvec3 fd=normal;').replace('#include <normal_fragment_maps>', `vec3 on0=normalize(vOn);normal=normalize(fd+vM*(gN-on0));`);
    };
    m.customProgramCacheKey = () => 'sol' + skirt; return m;
  }
  function add(k, geo, mat, cap, scene, leg) { const m = new THREE.InstancedMesh(geo, mat, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.castShadow = !/^(hand|string|S_shield1|foot_|foot~|foot=|farm=|shield=)/.test(k); m.receiveShadow = true; m.frustumCulled = false; m.count = 0; scene.add(m); const p = P[k] = { m, a: m.instanceMatrix.array, c: m.instanceColor.array, n: 0, cap }; if (leg) { p.l = new Float32Array(cap * 4); geo.setAttribute('aLeg', p.lb = new THREE.InstancedBufferAttribute(p.l, 4)); p.lb.setUsage(THREE.DynamicDrawUsage); } }
  /* taranmış silah: örnek renginin r'si kan, gbr takım (kalkan) */
  function scanned(key, kind) { const m = Lib.modelMat(key); m.onBeforeCompile = s => { s.vertexShader = 'varying vec3 vI,vP;\n' + s.vertexShader.replace('#include <color_vertex>', 'vI=instanceColor;vP=position;'); s.fragmentShader = 'varying vec3 vI,vP;\nfloat q1(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float q2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(q1(i),q1(i+vec2(1,0)),f.x),mix(q1(i+vec2(0,1)),q1(i+vec2(1,1)),f.x),f.y);}\n' + s.fragmentShader.replace('#include <color_fragment>', '').replace('#include <map_fragment>', '#include <map_fragment>\n' + (kind === 'shield' ? 'float rd=clamp((diffuseColor.r-diffuseColor.b*1.6)*9.,0.,1.)*step(vP.z,.02);diffuseColor.rgb=mix(diffuseColor.rgb,vI*(.5+diffuseColor.r*3.),rd);' : 'float bd=smoothstep(.84-vI.r*.36,.95-vI.r*.33,q2(vP.xy*vec2(70.,16.))*.6+q2(vP.xy*9.)*.5)*step(.02,vI.r)*smoothstep(.12,.45,vP.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.003,.002),bd);')).replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + (kind === 'shield' ? '' : 'metalnessFactor*=1.-bd;roughnessFactor=mix(max(.16,roughnessFactor*.8),.3,bd);')); }; m.customProgramCacheKey = () => 'sc' + kind; return m; }
  function init(scene) {
    T = Lib.arrays(); const base = material(false), skirt = material(true), list = Object.keys(PARTS).map(k => [k, k, 1]); for (const k in PARTS) if (!['arrow', 'string', 'taxe', 'bow'].includes(k)) list.push([k + '_', k, .34], [k + '~', k, .6], [k + '=', k, .2]);
    for (const [k, src, q] of list) { Q = q; add(k, PARTS[src](), src === 'torso' ? skirt : base, CAP[src] || 270, scene, src === 'torso'); Q = 1; }
    const sw = Lib.geo('m_sword').translate(0, -.05, 0), sm = scanned('m_sword', 'sword'); add('S_long', sw.clone().scale(.95, 1, .95), sm, 40, scene); add('S_sword', sw.scale(.86, .84, .86), sm, 40, scene);
    add('S_axe', Lib.geo('m_axe').rotateY(-Math.PI / 2).scale(2.05, 2.3, 2.05).translate(0, .02, 0), scanned('m_axe', 'axe'), 40, scene); const st = g => g.rotateY(Math.PI).translate(0, -.08, .02).scale(1, .92, 1); add('S_shield', st(Lib.geo('m_shield')), scanned('m_shield', 'shield'), 40, scene); add('S_shield1', st(Lib.geo('m_shield1')), scanned('m_shield1', 'trim'), 40, scene);
  }
  const no = new THREE.Color(0, 0, 0);
  /* a noktasından b'ye doğru; (rx,ry,rz) parçanın sağ yönü */
  function put(k, ax, ay, az, bx, by, bz, rx, ry, rz, col, sy = 1, sc = 1) {
    if (api.near && P['S_' + k]) { if (k === 'shield') { put('S_shield1', ax, ay, az, bx, by, bz, rx, ry, rz, no); k = 'S_shield'; } else { k = 'S_' + k; col = api.blood || no; } }
    const p = (api.faint ? P[k + '='] : api.far ? P[k + '_'] : api.mid && P[k + '~']) || P[k]; if (p.n >= p.cap) return null; let yx = bx - ax, yy = by - ay, yz = bz - az, l = Math.hypot(yx, yy, yz) || 1; yx /= l; yy /= l; yz /= l;
    let d = rx * yx + ry * yy + rz * yz; rx -= yx * d; ry -= yy * d; rz -= yz * d; l = Math.hypot(rx, ry, rz);
    if (l < 1e-4) { rx = yy; ry = -yx; rz = 0; l = Math.hypot(rx, ry) || 1; if (l < 1e-4) { rx = 1; l = 1; } } rx /= l; ry /= l; rz /= l;
    const zx = ry * yz - rz * yy, zy = rz * yx - rx * yz, zz = rx * yy - ry * yx, a = p.a, i = p.n * 16;
    a[i] = rx * sc; a[i + 1] = ry * sc; a[i + 2] = rz * sc; a[i + 3] = 0; a[i + 4] = yx * sy * sc; a[i + 5] = yy * sy * sc; a[i + 6] = yz * sy * sc; a[i + 7] = 0; a[i + 8] = zx * sc; a[i + 9] = zy * sc; a[i + 10] = zz * sc; a[i + 11] = 0; a[i + 12] = ax; a[i + 13] = ay; a[i + 14] = az; a[i + 15] = 1;
    const j = p.n * 3; p.c[j] = col.r; p.c[j + 1] = col.g; p.c[j + 2] = col.b; p.n++; return p;
  }
  /* etek dizleri takip eder */
  function legs(p, j) { if (!p) return; const n = p.n - 1, i = n * 16, a = p.a, o = n * 4; for (let k = 0; k < 2; k++) { const q = (11 + k) * 3, dx = j[q] - a[i + 12], dy = j[q + 1] - a[i + 13], dz = j[q + 2] - a[i + 14]; p.l[o + k * 2] = clamp((dx * a[i] + dy * a[i + 1] + dz * a[i + 2] - (k ? .1 : -.1)) * .95, -.3, .3); p.l[o + k * 2 + 1] = clamp((dx * a[i + 8] + dy * a[i + 9] + dz * a[i + 10] + .02) * .95, -.42, .42); } }
  const begin = () => { for (const k in P) P[k].n = 0; };
  const end = () => { for (const k in P) { const p = P[k]; p.m.count = p.n; p.m.visible = p.n > 0; p.m.instanceMatrix.needsUpdate = p.m.instanceColor.needsUpdate = true; if (p.lb) p.lb.needsUpdate = true; } };
  const api = { init, put, legs, begin, end, far: false, mid: false, faint: false, near: false, blood: null }; return api;
})();

/* At: taranmış dokulu, iskeletli model (Lyndon Daniels ve ChadM, CC0) */
const Horse = (() => {
  let geo = null, mats, tack; const COATS = [0xffffff, 0x8f7f78, 0xffe3c4, 0x5a4c48, 0xd8b8a0, 0x77706c];
  function prep() {
    const d = ASSETS.horse, b = (s, T) => new T(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), g = o => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(b(o.p, Float32Array), 3)); q.setAttribute('uv', new THREE.BufferAttribute(b(o.u, Float32Array), 2)); q.setAttribute('skinIndex', new THREE.BufferAttribute(b(o.si, Uint16Array), 4)); q.setAttribute('skinWeight', new THREE.BufferAttribute(b(o.sw, Float32Array), 4)); q.setIndex(new THREE.BufferAttribute(b(o.i, Uint32Array), 1)); q.computeVertexNormals();
      /* doku dikişlerinde kırılmayı önle: aynı konumdaki normalleri ortala */
      const P = q.attributes.position, N = q.attributes.normal, M = new Map(); for (let i = 0; i < P.count; i++) { const k = `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`, e = M.get(k) || [0, 0, 0, []]; e[0] += N.getX(i); e[1] += N.getY(i); e[2] += N.getZ(i); e[3].push(i); M.set(k, e); } for (const e of M.values()) { const l = Math.hypot(e[0], e[1], e[2]) || 1; for (const i of e[3]) N.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } return q; };
    geo = { body: g(d.body), hair: g(d.hair), eye: g(d.eye), bones: d.bones }; const ao = Lib.tex('hb_ao'); mats = COATS.map(c => new THREE.MeshStandardMaterial({ map: Lib.tex('hb_c', true), normalMap: Lib.tex('hb_n'), normalScale: new THREE.Vector2(.8, .8), aoMap: ao, roughness: .58, color: c })); mats.hair = COATS.map(c => new THREE.MeshStandardMaterial({ map: Lib.tex('hh_c', true), alphaTest: .45, side: THREE.DoubleSide, roughness: .7, color: new THREE.Color(c).multiplyScalar(.75) })); mats.eye = new THREE.MeshStandardMaterial({ color: 0x0c0705, roughness: .08 });
    const arc = (r, ry, z0, z1, a, cy, th) => { const q = new THREE.CylinderGeometry(1, 1, z1 - z0, 26, 4, true, -a, a * 2).rotateX(-Math.PI / 2); const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i) + (z0 + z1) / 2; p.setXYZ(i, x * (r + th), cy + Math.abs(y) * Math.sign(y) * (ry + th), z); } q.computeVertexNormals(); return q; };
    const le = (g, c = 0x3a2416) => paint(g, c), seat = arc(.2, .2, -.24, .3, 1.15, 1.39, .02), sp1 = seat.attributes.position; for (let i = 0; i < sp1.count; i++) { const z = sp1.getZ(i); sp1.setY(i, sp1.getY(i) + .42 * (z - .03) * (z - .03) + .02); } seat.computeVertexNormals();
    tack = new THREE.Mesh(join([paint(arc(.365, .43, -.42, .5, 1.75, 1.17, .02), 0xffffff, 5, 0, 1), paint(arc(.365, .43, -.45, -.41, 1.75, 1.17, .024), 0xb59a5c), paint(arc(.365, .43, .48, .52, 1.75, 1.17, .024), 0xb59a5c), le(seat), le(sp(.07, 0, 1.64, -.26, 1, 1.1, .6)), le(sp(.13, 0, 1.64, .32, 1.1, .8, .35)), le(arc(.368, .435, -.14, -.06, 3.14, 1.16, .03)), ...[-1, 1].flatMap(q => [le(bx(.016, .62, .045, q * .405, 1.1, -.04)), paint(new THREE.TorusGeometry(.065, .011, 6, 14).rotateY(1.57).translate(q * .41, .8, -.04), 0x8a8a8a)])]), undefined);
    tack.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
  }
  function make(coat, team) {
    if (!geo) prep(); const g = new THREE.Group(), B = geo.bones.map(b => { const o = new THREE.Bone(); o.name = b[0]; return o; }), v = (a, p) => new THREE.Vector3(a[0] - (p ? p[0] : 0), a[1] - (p ? p[1] : 0), a[2] - (p ? p[2] : 0)); const root = new THREE.Bone(); geo.bones.forEach((b, i) => { const p = b[1] < 0 ? null : geo.bones[b[1]]; B[i].position.copy(v(b[2], p && p[2])); (p ? B[b[1]] : root).add(B[i]); }); g.add(root); g.updateMatrixWorld(true); const sk = new THREE.Skeleton(B);
    for (const [k, m] of [['body', mats[coat]], ['hair', mats.hair[coat]], ['eye', mats.eye]]) { const q = new THREE.SkinnedMesh(geo[k], m); q.bind(sk, new THREE.Matrix4()); q.castShadow = k !== 'eye'; q.receiveShadow = true; q.frustumCulled = false; g.add(q); }
    const t = new THREE.Mesh(team === undefined ? tackG(0x6a5a44) : tackG(TEAM_COLORS[team].getHex()), tack.material); t.castShadow = t.receiveShadow = true; g.add(t); g.tack = t; const nb = new THREE.Mesh(NB ||= join([new THREE.TorusGeometry(.085, .01, 6, 16).scale(.85, 1.15, 1).rotateX(.5).translate(0, -.27, -.13), new THREE.TorusGeometry(.13, .01, 6, 16).scale(.75, 1.1, 1).rotateX(.25).translate(0, -.06, .0)].map(q => paint(q, 0x2a190f))), tack.material); B[2].add(nb); g.B = B; return g;
  }
  let NB = null; const cache = {}; function tackG(hex) { if (cache[hex]) return cache[hex]; const q = tack.geometry.clone(), c = q.attributes.color, m = q.attributes.aMat, k = new THREE.Color(hex); for (let i = 0; i < c.count; i++) if (m.getZ(i) > .5) c.setXYZ(i, k.r, k.g, k.b); return cache[hex] = q; }
  return { make, COATS };
})();
function makeHorse(coat, team) { return Horse.make(coat, team); }
/* adeta, tırıs, dörtnal: bacak evreleri gerçek yürüyüş düzeninde */
const GAIT = { walk: [0, .5, .25, .75], trot: [0, .5, .5, 0], gal: [0, .12, .48, .62] };
function animHorse(h, dt) {
  { const c = G.camera, e = c && c.matrixWorld.elements, dx = h.x - (c ? c.position.x : 0), dz = h.z - (c ? c.position.z : 0), d = Math.hypot(dx, dz); h.mesh.visible = !c || d < 15 || (-dx * e[8] - dz * e[10] > -3 && d < 170); h.mesh.children.forEach((m, i) => { if (i > 1) m.castShadow = d < 38 && i !== 3 && i !== 2; else if (i === 1) m.castShadow = d < 45; }); }
  const v = Math.abs(h.speed || 0), g = h.mesh, B = g.B, R = Math.sign(h.speed || 1), wg = smooth(5.5, 8, v), wt = smooth(2, 3.6, v) * (1 - wg), ww = 1 - wg - wt, am = smooth(.05, 1.2, v), st = ww * 1.7 + wt * 2.7 + wg * (3.2 + v * .22); h.ph = (h.ph || rand(1)) + R * v / st * dt; const A = am * (ww * .36 + wt * .46 + wg * .78), t = G.time + (h.sk ??= rand(50));
  /* sol arka, sağ arka, sol ön, sağ ön */
  const P = [[11, 12, 13, 0], [14, 15, 16, 0], [5, 6, 7, 1], [8, 9, 10, 1]];
  for (let i = 0; i < 4; i++) { const [a, b, c, front] = P[i], u = (h.ph + ww * GAIT.walk[i] + wt * GAIT.trot[i] + wg * GAIT.gal[i]) * 6.2832, s = Math.cos(u), lift = Math.max(0, -Math.sin(u)), f = lift * lift * am; if (front) { B[a].rotation.x = s * A * .62 + f * .25 * A; B[b].rotation.x = s * A * .35 - f * (.35 + A * .5); B[c].rotation.x = -f * (1 + A * .9) + Math.max(0, s) * A * .12; } else { B[a].rotation.x = s * A * .7 + f * .3; B[b].rotation.x = -f * (.55 + A * .6) + s * A * .12; B[c].rotation.x = f * (.65 + A * .5) - Math.max(0, -s) * A * .25; } }
  const bob = h.ph * 6.2832, idle = 1 - am; B[1].rotation.x = Math.sin(bob * (wg > .5 ? 1 : 2) + .6) * (.035 * am + .07 * wg) - .28 * wg - .1 * wt + Math.sin(t * .4) * .05 * idle; B[2].rotation.x = Math.sin(bob * 2) * .04 * am + .22 * wg + Math.sin(t * .7) * .04 * idle; B[1].rotation.y = Math.sin(t * .31) * .12 * idle + clamp(h.turn || 0, -1, 1) * .18; B[3].rotation.z = Math.max(0, Math.sin(t * 1.7) - .9) * 3; B[4].rotation.z = -Math.max(0, Math.sin(t * 1.3 + 2) - .9) * 3; B[17].rotation.x = -.25 * wg - .12 * wt; B[18].rotation.x = -.75 * wg - .3 * wt - Math.sin(bob * 2) * .09 * am; B[18].rotation.z = Math.sin(t * 1.9) * .16 * idle + Math.sin(bob) * .12 * am;
  h.bob = am * (ww * Math.sin(bob * 2) * .018 + wt * Math.sin(bob * 2) * .045 + wg * (Math.sin(bob + .5) * .07 - .06)); const fw = 1.1, gy = World.height(h.x - Math.sin(h.yaw) * fw, h.z - Math.cos(h.yaw) * fw) - World.height(h.x + Math.sin(h.yaw) * fw, h.z + Math.cos(h.yaw) * fw); h.pit = lerp(h.pit || 0, Math.atan2(gy, fw * 2), damp(6, dt)); g.position.set(h.x, h.y + h.bob, h.z); g.rotation.set(h.pit + wg * Math.cos(bob + .5) * .075, h.yaw, clamp(h.turn || 0, -1, 1) * .1 * smooth(3, 9, v), 'YXZ'); h.turn = (h.turn || 0) * (1 - damp(5, dt));
}

/* Parçacıklar: kıvılcım, toz, kan */
const FX = (() => {
  const N = 900, p = new Float32Array(N * 3), c = new Float32Array(N * 4), s = new Float32Array(N), v = new Float32Array(N * 3), L = new Float32Array(N), M = new Float32Array(N), K = new Uint8Array(N); let i0 = 0, geo;
  function init(scene) {
    geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('col', new THREE.BufferAttribute(c, 4)); geo.setAttribute('size', new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 col;attribute float size;varying vec4 C;void main(){C=col;vec4 q=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*q;gl_PointSize=min(size*720./max(.3,-q.z),260.);}', fragmentShader: 'varying vec4 C;void main(){float d=length(gl_PointCoord-.5)*2.;float a=C.a*smoothstep(1.,C.r>1.5?.2:0.,d);if(a<.01)discard;gl_FragColor=vec4(C.rgb,a);}' });
    const o = new THREE.Points(geo, m); o.frustumCulled = false; scene.add(o);
  }
  function add(k, x, y, z, vx, vy, vz, life, size, r, g, b, a) { const i = i0; i0 = (i0 + 1) % N; K[i] = k; p.set([x, y, z], i * 3); v.set([vx, vy, vz], i * 3); c.set([r, g, b, a], i * 4); s[i] = size; L[i] = M[i] = life; }
  const R = k => (Math.random() - .5) * 2 * k;
  return {
    init,
    sparks(x, y, z, n = 14) { for (let i = 0; i < n; i++) add(0, x, y, z, R(3.4), 1 + R(2.6), R(3.4), rand(.15, .45), rand(.012, .03), 9, 5, 1.6, 1); },
    dust(x, y, z, n = 3, k = 1) { for (let i = 0; i < n; i++) add(1, x + R(.3), y + .05, z + R(.3), R(.5), rand(.2, .7), R(.5), rand(.7, 1.5), rand(.25, .5) * k, .34, .27, .19, .22); },
    blood(x, y, z, dx, dz, n = 10) { if (!G.opt.blood) return this.dust(x, y, z, 2, .5); for (let i = 0; i < n; i++) add(2, x, y, z, dx * rand(1, 3) + R(1), rand(0, 2), dz * rand(1, 3) + R(1), rand(.3, .7), rand(.015, .045), .2, .008, .008, .9); },
    update(dt) { for (let i = 0; i < N; i++) { if (L[i] <= 0) { s[i] = 0; continue; } L[i] -= dt; const k = K[i], g = k === 1 ? .15 : 11; v[i * 3 + 1] -= g * dt; if (k === 1) { v[i * 3] *= .97; v[i * 3 + 2] *= .97; s[i] += dt * .45; c[i * 4 + 3] = .22 * L[i] / M[i]; } p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt; if (L[i] <= 0) s[i] = 0; } for (const n in geo.attributes) geo.attributes[n].needsUpdate = true; }
  };
})();

/* Yerdeki kan ve çamur izleri */
const Decals = (() => {
  const N = 160; let m, i = 0; const o = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  return {
    init(scene) { m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, vertexShader: 'varying vec2 u;varying float s;void main(){u=uv;s=fract(instanceMatrix[3].x*7.31);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;varying float s;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=u+s*17.;float d=length(u-.5)*2.,k=n(p*5.)*.55+n(p*13.)*.3+n(p*40.)*.15;float a=smoothstep(.42,.62,k+.55-d*.85);gl_FragColor=vec4(vec3(.045,.004,.003)*(.7+k),a*.82);}' }), N); m.frustumCulled = false; m.count = 0; m.renderOrder = 1; scene.add(m); },
    clear() { m.count = i = 0; },
    add(x, z, r) { if (!G.opt.blood || !m) return; const y = World.height(x, z); n.set(World.height(x - .3, z) - World.height(x + .3, z), .6, World.height(x, z - .3) - World.height(x, z + .3)).normalize(); o.quaternion.setFromUnitVectors(up, n); o.position.set(x, y + .025, z); o.scale.set(r * 2, 1, r * 2); o.updateMatrix(); m.setMatrixAt(i % N, o.matrix); i++; m.count = Math.min(i, N); m.instanceMatrix.needsUpdate = true; }
  };
})();
