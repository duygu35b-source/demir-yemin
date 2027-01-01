/* Görüntü işleme: derinlikten temas gölgesi, hava perspektifi, hareket bulanıklığı, alan derinliği, film tonu */
'use strict';
const Post = (() => {
  let R, scene, cam, rt, ao, comp, bloom, grade, cmp, aoM, quad, W = 1, H = 1; const prev = new THREE.Matrix4(), inv = new THREE.Matrix4(), vp = new THREE.Matrix4(); const P = { q: 2, mb: 1, dof: 0, focus: 3 };
  const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const REC = `uniform sampler2D tD;uniform mat4 iP;uniform vec2 px;varying vec2 u;
    vec3 vp(vec2 c){float z=texture2D(tD,c).r;vec4 p=iP*vec4(vec3(c,z)*2.-1.,1.);return p.xyz/p.w;}`;
  function init(r, s, c) {
    R = r; scene = s; cam = c; rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); rt.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType); ao = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false });
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; P.qs = new THREE.Scene(); P.qs.add(quad); P.qc = new THREE.Camera();
    aoM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: rt.depthTexture }, iP: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, vertexShader: VS, fragmentShader: REC + `uniform float k;
      void main(){vec3 p=vp(u);if(-p.z>90.){gl_FragColor=vec4(1.);return;}
      vec3 a=vp(u+vec2(px.x,0.))-p,b=p-vp(u-vec2(px.x,0.)),c=vp(u+vec2(0.,px.y))-p,d=p-vp(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));
      float near=smoothstep(.25,1.2,-p.z),rad=mix(.10,.75,near)*(1.+max(0.,-p.z-14.)*.05);float sr=min(.16,rad*k/-p.z);float an=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283,o=0.;
      for(int i=0;i<10;i++){float f=(float(i)+.5)/10.,t=an+float(i)*2.39996;vec2 q=vec2(cos(t),sin(t)*px.y/px.x)*f*sr;vec3 v=vp(u+q)-p;float l=length(v);o+=max(0.,dot(v/max(l,1e-4),n)-.08)*smoothstep(rad*1.6,rad*.2,l);}
      gl_FragColor=vec4(pow(clamp(1.-o/10.*2.1,0.,1.),1.5));}` });
    comp = new THREE.EffectComposer(R, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
    cmp = new THREE.ShaderPass(new THREE.ShaderMaterial({ uniforms: { tC: { value: rt.texture }, tD: { value: rt.depthTexture }, tA: { value: ao.texture }, iP: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, pV: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, sun: { value: SUN }, eye: { value: new THREE.Vector3() }, mb: { value: 1 }, dof: { value: 0 }, fo: { value: 3 }, useA: { value: 1 }, asp: { value: 1 } }, vertexShader: VS, fragmentShader: REC + `uniform sampler2D tC,tA;uniform mat4 iV,pV;uniform vec3 sun,eye;uniform float mb,dof,fo,useA,asp;
      float aoB(vec2 c,float z){if(useA<.5)return 1.;float s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 o=c+(vec2(x,y)+.5)*px*2.;float d=abs(vp(o).z-z),k=1./(.02+d*6./max(1.,-z*.2));s+=texture2D(tA,o).r*k;w+=k;}return s/w;}
      float coc(float z){return dof*clamp(abs(1./fo-1./-z)*1.6-.03,0.,1.);}
      void main(){vec3 p=vp(u);float far=-p.z;vec3 w=(iV*vec4(p,1.)).xyz;vec3 c=texture2D(tC,u).rgb;float n=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
      if(mb>.01&&far>1.3){vec4 q=pV*vec4(w,1.);vec2 v=(u-(q.xy/q.w*.5+.5))*mb;float l=length(v);if(l>.0012){v*=min(1.,.045/l);float s=1.;for(int i=1;i<7;i++){vec2 o=u-v*((float(i)+n-.5)/6.);float k=step(1.2,-vp(o).z);c+=texture2D(tC,o).rgb*k;s+=k;}c/=s;}}
      if(dof>.01){float r=coc(p.z);vec3 s=c;float t=1.;for(int i=0;i<20;i++){float f=sqrt((float(i)+n)/20.),a=float(i)*2.39996;vec2 o=u+vec2(cos(a),sin(a)*asp)*f*.017*dof;float z=vp(o).z,k=clamp(max(-z<far-.3?coc(z):r,0.)*9.-f*8.*.0,0.,1.);k=-z<far-.3?coc(z):r;k=smoothstep(f*.9,f*.9+.15,k*1.4+.02);s+=min(texture2D(tC,o).rgb,vec3(6.))*k;t+=k;}c=s/t;}
      float A=aoB(u,p.z);c*=mix(1.,A,smoothstep(45.,12.,far)*.8);
      vec3 r=normalize(w-eye);if(far<600.){float d=length(w-eye),hf=exp(-max(0.,(w.y+eye.y)*.5-2.)*.022);float f=1.-exp(-d*.0021*hf-pow(d*.0021,2.4));float s=max(0.,dot(r,sun));vec3 fc=mix(vec3(.50,.57,.66),vec3(1.05,.92,.72),pow(s,5.)*.75);c=mix(c,fc*.92,clamp(f,0.,.9));}
      gl_FragColor=vec4(c,1.);}` }), 'none');
    comp.addPass(cmp); bloom = new THREE.UnrealBloomPass(new THREE.Vector2(256, 256), .16, .7, 1.25); comp.addPass(bloom); comp.addPass(new THREE.OutputPass());
    grade = new THREE.ShaderPass({ uniforms: { tDiffuse: { value: null }, hurt: { value: 0 }, low: { value: 0 }, t: { value: 0 }, px: { value: new THREE.Vector2() }, vig: { value: 1 } }, vertexShader: VS.replace('vec4(position.xy,0.,1.)', 'projectionMatrix*modelViewMatrix*vec4(position,1.)'), fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 px;uniform float hurt,low,t,vig;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){vec2 d=u-.5;float r=dot(d,d);vec2 ab=d*r*(.006+low*.03);vec3 c=vec3(texture2D(tDiffuse,u+ab).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u-ab).b);
      vec3 bl=(texture2D(tDiffuse,u+vec2(px.x,0.)).rgb+texture2D(tDiffuse,u-vec2(px.x,0.)).rgb+texture2D(tDiffuse,u+vec2(0.,px.y)).rgb+texture2D(tDiffuse,u-vec2(0.,px.y)).rgb)*.25;c=max(vec3(0.),c+(c-bl)*.38);
      float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.16-low*.8);c=mix(c,c*c*(3.-2.*c),.62);c*=mix(vec3(.94,.98,1.05),vec3(1.045,1.,.94),smoothstep(.1,.75,l));c*=1.-r*(.62*vig+low*.9);
      float e=smoothstep(.10,.42,r+.16*(n(u*7.)-.5)+.06*(n(u*26.)-.5));c=mix(c,c*vec3(.55,.05,.03)+vec3(.05,.0,.0),clamp(max(hurt,low*.75)*e*1.25,0.,1.));c+=(h(u+t)-.5)*.032*(1.-l*.6);gl_FragColor=vec4(c,1.);}` }); comp.addPass(grade);
  }
  function size(w, h, px) {
    W = Math.max(2, w * px | 0); H = Math.max(2, h * px | 0); rt.setSize(W, H); ao.setSize(W >> 1, H >> 1); comp.setPixelRatio(1); comp.setSize(W, H); bloom.setSize(W >> 1, H >> 1); for (const m of [aoM, cmp.material]) m.uniforms.px.value.set(1 / W, 1 / H); grade.uniforms.px.value.set(1 / W, 1 / H); cmp.uniforms.asp.value = W / H;
  }
  function render(blur) {
    R.shadowMap.autoUpdate = P.q > 2 || (P.fr = !P.fr); R.setRenderTarget(rt); R.render(scene, cam); inv.copy(cam.projectionMatrixInverse); aoM.uniforms.iP.value.copy(inv); aoM.uniforms.k.value = cam.projectionMatrix.elements[0] * .5;
    if (P.q > 0) { quad.material = aoM; R.setRenderTarget(ao); R.render(P.qs, P.qc); } const U = cmp.uniforms; U.useA.value = P.q > 0 ? 1 : 0; U.iP.value.copy(inv); U.iV.value.copy(cam.matrixWorld); U.eye.value.copy(cam.position); U.pV.value.copy(blur ? prev : vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); U.mb.value = P.q > 0 && blur ? P.mb * .6 : 0; U.dof.value = P.dof; U.fo.value = P.focus; bloom.enabled = P.q > 0;
    R.setRenderTarget(null); comp.render(); prev.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
  }
  function quality(q, blur) { P.q = q; P.mb = blur; const s = q > 1 ? 4 : q ? 2 : 0; if (rt.samples !== s) { rt.samples = s; rt.dispose(); } }
  return { init, size, render, quality, P, get grade() { return grade; } };
})();
