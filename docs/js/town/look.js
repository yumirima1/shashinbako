import * as T from '../vendor/three.module.min.js';
import { Town, PLACES, LAMPS } from './town.js';
import { MATS, U, makeMaterials } from './kit.js';
import { mood } from './mood.js';

// 光、空、天気、レンズ。街の形は town.js、色と明るさはここに集める。
const TIMES = { // 空の上・中・地平、日の光の色・強さ・向き、まわりの明るさ（上・下）、灯り、かすみ、露出
  asa: { sky: ['#6a9dc8', '#a9cbd8', '#f3dcbc'], sun: ['#ffdcae', 3.3, [-.75, .5, .62]], amb: ['#bcd3e6', '#8a7a68', 1.25], lamp: .22, fog: '#d8d6cb', exp: 1, star: 0 },
  hiru: { sky: ['#3a7db8', '#74abd0', '#b4d3dc'], sun: ['#fff1d8', 3.9, [-.42, .95, .62]], amb: ['#c4dcf0', '#9a8c78', 1.35], lamp: .04, fog: '#b4d0da', exp: 1.12, star: 0 },
  yugata: { sky: ['#4a5f86', '#c39c8a', '#fcc28a'], sun: ['#ffb074', 4.4, [.85, .34, .55]], amb: ['#98a0d0', '#7a5f58', 1.5], lamp: .62, fog: '#c7a096', exp: 1.18, star: .12 },
  yoru: { sky: ['#07131f', '#0f2738', '#234252'], sun: ['#93bcd6', 1.05, [-.5, .85, .5]], amb: ['#4c7796', '#2a2a30', 1.25], lamp: 1, fog: '#193543', exp: 1.3, star: 1 },
};
const TREE = { hina: 'momo', ohanami: 'mankai', koyo: 'momiji' }; // 行事の日だけの木
const SKIES = { hare: [1, 0, 0, 1], kumori: [.34, .72, 0, .55], ame: [.16, .9, 1, .3], yuki: [.26, .85, .12, .45] }; // 日の光、雲、濡れ、影の濃さ
export const TIME_NAME = { asa: '朝', hiru: '昼', yugata: '夕方', yoru: '夜' }, SKY_NAME = { hare: '晴れ', kumori: 'くもり', ame: '雨', yuki: '雪' };

// ぼけと狭い影で調べる点の並び。画素ごとに計算し直さず、先に作って渡す
const spiral = (n, step, f) => ({ value: Array.from({ length: n }, (_, i) => { const a = (i + 1) * step, r = f(i); return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, r); }) });
const FS = 'varying vec2 uv0; void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }';
const pass = (uniforms, fragmentShader) => new T.ShaderMaterial({ uniforms, vertexShader: FS, fragmentShader: 'varying vec2 uv0;\n' + fragmentShader, depthTest: false, depthWrite: false, toneMapped: false });
const DEPTH = 'uniform sampler2D tD; uniform float uN,uF; float dist(vec2 u){ float z=texture2D(tD,u).x*2.-1.; return 2.*uN*uF/(uF+uN-z*(uF-uN)); }\n';

export class Look {
  // level：2 すべて、1 映り込みと細かい影を減らす、0 ぼけも減らす
  constructor(canvas, level = 2) {
    this.canvas = canvas; this.level = level;
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.toneMapping = T.NoToneMapping; r.outputColorSpace = T.LinearSRGBColorSpace; r.info.autoReset = true;
    r.debug.checkShaderErrors = false; // 1つずつ出来上がりを待たず、まとめて用意する
    makeMaterials();
    const s = this.scene = new T.Scene(); s.fog = new T.Fog('#fff', 22, 78);
    this.cam = new T.PerspectiveCamera(22, 1, 3, 150); this.cam.layers.enable(1);
    this.sun = new T.DirectionalLight('#fff', 3); this.sun.castShadow = true; const q = this.sun.shadow; q.mapSize.set(level ? 3072 : 1536, level ? 1536 : 1024); q.bias = -.0004; q.normalBias = .035; q.radius = 2.4;
    this.hemi = new T.HemisphereLight('#fff', '#888', 1); s.add(this.sun, this.sun.target, this.hemi);
    this.points = LAMPS.slice(0, level ? 5 : 2).map(([x, y, z, c, p, d]) => { const l = new T.PointLight(c, p, d, 1.7); l.position.set(x, y, z); l.userData.p = p; s.add(l); return l; });
    this.makeSky(); this.town = new Town(); s.add(this.town.root); this.makeFall(); this.makePost();
    this.flash = 0; this.t = 0;
  }
  makeSky() {
    this.skyU = { a: { value: new T.Color() }, b: { value: new T.Color() }, c: { value: new T.Color() }, cl: { value: 0 }, st: { value: 0 }, sd: { value: new T.Vector3() }, sc: { value: new T.Color() }, t: { value: 0 }, orb: { value: new T.Vector4() }, orbC: { value: new T.Color() }, river: { value: 0 }, met: { value: 0 } };
    this.sky = new T.Mesh(new T.SphereGeometry(100, 32, 20), new T.ShaderMaterial({ uniforms: this.skyU, side: T.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 a,b,c,sd,sc,orbC; uniform vec4 orb; uniform float cl,st,t,river,met; varying vec3 d;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);} float f4(vec2 p){return n(p)*.5+n(p*2.1+7.)*.27+n(p*4.3)*.15+n(p*9.1)*.08;}
        void main(){ vec3 v=normalize(d); float y=v.y; vec3 k=mix(c,b,smoothstep(-.03,.07,y)); k=mix(k,a,smoothstep(.04,.24,y));
          vec2 q=vec2(atan(v.x,-v.z)*7.,y*22.); float w=f4(q+vec2(t*.006,0.)); float m=smoothstep(.5-cl*.4,.95-cl*.3,w); vec3 grey=vec3(dot(k,vec3(.3,.5,.2))); k=mix(k,mix(k,grey,.65)*.86,cl*.8); vec3 lit=mix(c,vec3(1.),.35)*mix(.95,.72,cl)*mix(1.,.3,st); k=mix(k,mix(lit,grey*.78,cl),m*.72);
          vec2 g=vec2(atan(v.x,-v.z),y)*95.; vec2 id=floor(g); float r=h(id); float s=step(.965,r)*smoothstep(.42,.0,length(fract(g)-.5))*(r-.95)*24.; k+=s*st*(1.-cl)*(1.-m)*smoothstep(.02,.2,y);
          if(river>0.){ float az=atan(v.x,-v.z), f=(y-.115-.03*sin(az*5.+.6))/.045, band=exp(-f*f)*(.35+.9*f4(vec2(az*16.,y*42.))); k+=vec3(.2,.27,.36)*band*river*.62; vec2 g2=vec2(az,y)*210., i2=floor(g2); float r2=h(i2+9.); k+=vec3(.9,.95,1.)*step(.9,r2)*smoothstep(.45,.05,length(fract(g2)-.5))*band*river*(.35+.65*h(i2+3.)*(.7+.3*sin(t*1.7+r2*400.)));
            float tt=mod(t,9.)/.9, n0=floor(t/9.); if(tt<1.){ vec2 q2=vec2(az-orb.x+.05-h(vec2(n0,2.))*.1,y-.17+h(vec2(n0,5.))*.04)+vec2(tt*.09,tt*.045); float along=dot(q2,vec2(-.894,-.447)), off=dot(q2,vec2(-.447,.894)); k+=vec3(1.)*smoothstep(-.05,0.,along)*step(along,0.)*smoothstep(.0021,.0004,abs(off))*sin(tt*3.14)*.9*river; } }
          if(met>0.){ for(int i=0;i<7;i++){ float fi=float(i), tq=t*.42+fi*.373, n1=floor(tq), tt=fract(tq)/.34; if(tt<1.){ vec2 o0=vec2(orb.x-.13+h(vec2(n1,fi))*.2,orb.y-.05+h(vec2(fi,n1+4.))*.13); vec2 dr=normalize(vec2(-.86,-.36-h(vec2(n1+2.,fi))*.35)); vec2 q4=vec2(atan(v.x,-v.z),y)-o0-dr*tt*.11; float al=dot(q4,-dr), of=abs(dot(q4,vec2(-dr.y,dr.x))); float len=.07; k+=vec3(.95,.98,1.)*step(0.,al)*pow(max(0.,1.-al/len),1.6)*smoothstep(.0013,.0002,of)*sin(tt*3.14)*2.4*met*(.5+.5*h(vec2(fi,n1))); } } }
          if(orb.z>0.){ vec2 q3=vec2(atan(v.x,-v.z),y)-orb.xy; float r3=length(q3), veil=1.-m*.45; float disc=smoothstep(orb.z,orb.z*.95,r3); float spot=orb.w>1.2?1.:.72+.28*smoothstep(.3,.65,n(q3/orb.z*1.7+3.)*.7+n(q3/orb.z*4.+8.)*.3); k=mix(k,orbC*1.25*spot*orb.w,disc*veil); k+=orbC*(exp(-max(0.,r3-orb.z)*26.)*.3*orb.w*(1.-disc)); }
          gl_FragColor=vec4(k,1.); }` }));
    this.sky.layers.set(1); this.sky.renderOrder = -1; this.scene.add(this.sky);
    this.envScene = new T.Scene(); this.envScene.add(new T.Mesh(this.sky.geometry, this.sky.material)); const gd = new T.Mesh(new T.CircleGeometry(90, 20).rotateX(-Math.PI / 2), this.envFloor = new T.MeshBasicMaterial({ color: '#555' })); gd.position.y = -4; this.envScene.add(gd);
    this.pm = new T.PMREMGenerator(this.r);
  }
  // 空から降るもの。1種類だけを出す
  makeFall() {
    const n = this.level ? 760 : 380, g = new T.InstancedBufferGeometry(), b = new T.PlaneGeometry(1, 1); g.index = b.index; g.attributes.position = b.attributes.position; g.attributes.uv = b.attributes.uv; g.instanceCount = n;
    g.setAttribute('s', new T.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, Math.random), 4));
    this.fallU = { t: { value: 0 }, k: { value: 0 }, c1: { value: new T.Color() }, c2: { value: new T.Color() }, o: { value: new T.Vector3() }, a: { value: 1 }, d: { value: .13 } };
    this.fall = new T.Mesh(g, new T.ShaderMaterial({ uniforms: this.fallU, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `attribute vec4 s; uniform float t,k,d; uniform vec3 o; varying vec2 u; varying float m; varying float fade;
        void main(){ u=uv; m=s.w; vec3 box=vec3(18.,11.,12.); float sp=k<.5?13.+s.w*4.:(k<1.5?.75+s.w*.55:.55+s.w*.5);
          vec3 p=s.xyz*box; p.y=mod(p.y-t*sp,box.y); if(k>.5){p.x+=sin(t*(.5+s.w)+s.x*40.)*.5+t*.12;p.z+=cos(t*(.4+s.z)+s.y*30.)*.35;} p.x=mod(p.x-o.x,box.x)+o.x-box.x*.5; p.z=mod(p.z,box.z)-3.;
          vec4 q=modelViewMatrix*vec4(p,1.); vec2 z=position.xy; if(k<.5) z*=vec2(.012,.62); else if(k<1.5) z*=.05+s.w*.06; else { float a=t*(1.+s.w*2.)+s.x*30.; float f=cos(a*1.3+s.y*9.); z*=vec2(.12,.075)*vec2(1.,.35+.65*abs(f)); z=mat2(cos(a),-sin(a),sin(a),cos(a))*z; }
          q.xy+=z; fade=smoothstep(3.,8.,-q.z)*(k>1.5?step(s.z,d):1.); gl_Position=projectionMatrix*q; }`,
      fragmentShader: `uniform float k,a; uniform vec3 c1,c2; varying vec2 u; varying float m,fade; void main(){ vec2 p=u-.5; float al; if(k<.5) al=.4*smoothstep(.5,.1,abs(p.x))*smoothstep(.5,.2,abs(p.y)); else if(k<1.5) al=.85*smoothstep(.5,.12,length(p)); else al=smoothstep(.5,.44,length(p*vec2(1.,1.+.5*u.x))); al*=fade*a; if(al<.01) discard; gl_FragColor=vec4(mix(c1,c2,m),al); }` }));
    this.fall.frustumCulled = false; this.fall.layers.set(1); this.scene.add(this.fall);
  }
  makePost() {
    const hf = { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter };
    this.rtS = new T.WebGLRenderTarget(4, 4, { ...hf, samples: this.level ? 4 : 2 }); this.rtS.depthTexture = new T.DepthTexture(4, 4, T.UnsignedIntType);
    [this.rtH, this.rtB, this.q1, this.q2, this.rtAO] = Array.from({ length: 5 }, () => new T.WebGLRenderTarget(4, 4, { ...hf, depthBuffer: false })); this.rtR = new T.WebGLRenderTarget(4, 4, { ...hf });
    U.refl.value = this.rtR.texture;
    const cu = this.cu = { uN: { value: 3 }, uF: { value: 150 }, foc: { value: 20 }, rng: { value: 2.4 }, ap: { value: 1 }, asp: { value: 1 }, box: { value: new T.Vector4(.5, .5, 1, 1) }, edge: { value: 0 }, bleed: { value: .9 }, px: { value: new T.Vector2() } };
    // ぼけの量。奥行きのずれに加えて、ピントの枠（box）から離れるほど強くし、小さな模型を近くで撮ったように見せる
    const COC = `uniform float foc,rng,ap,asp,edge; uniform vec4 box; float coc(float d){ float e=d-foc; vec2 q=max(abs(uv0-box.xy)-box.zw,0.)*vec2(1.,1./asp);
      return max(clamp((abs(e)-rng)/(e>0.?foc*.75:foc*.28),0.,1.),smoothstep(.015,.3,length(q))*edge)*ap; }\n`;
    const tS = { value: this.rtS.texture }, tD = { value: this.rtS.depthTexture };
    // 狭いすき間の影
    this.pAO = pass({ tD, ...cu, pr: { value: new T.Vector2() }, K: spiral(10, 2.399, i => Math.sqrt((i + .5) / 10)) }, DEPTH + `uniform vec2 px,pr; uniform vec3 K[10]; float ig(vec2 p){return fract(52.98*fract(dot(p,vec2(.0671,.00584))));}
      void main(){ float d=dist(uv0); if(d>60.){gl_FragColor=vec4(1.);return;} float o=0.,a=ig(gl_FragCoord.xy)*6.283; vec2 rad=vec2(pr.x,pr.y)*.62/d; vec2 gx=vec2(px.x*2.,0.),gy=vec2(0.,px.y*2.); float dx=(dist(uv0+gx)-dist(uv0-gx))*.5,dy=(dist(uv0+gy)-dist(uv0-gy))*.5; dx=clamp(dx,-.05,.05);dy=clamp(dy,-.05,.05); float ca=cos(a),sa=sin(a);
        for(int i=0;i<10;i++){ vec2 v=vec2(ca*K[i].x-sa*K[i].y,sa*K[i].x+ca*K[i].y)*rad; float e=d+dx*v.x/gx.x+dy*v.y/gy.y-dist(uv0+v); o+=smoothstep(.03,.22,e)*smoothstep(1.3,.4,e); }
        gl_FragColor=vec4(1.-o/10.); }`);
    this.pHalf = pass({ tS, tD, tA: { value: this.rtAO.texture }, ...cu, ao: { value: 1 } }, DEPTH + COC + `uniform sampler2D tS,tA; uniform vec2 px; uniform float ao; void main(){ vec3 c=vec3(0.); float k=0.; for(int i=0;i<4;i++){ vec2 o=(vec2(i%2,i/2)-.5)*px; vec3 s=texture2D(tS,uv0+o).rgb; c+=all(greaterThanEqual(s,vec3(0.)))?min(s,vec3(9.)):vec3(0.); k=max(k,coc(dist(uv0+o))); } gl_FragColor=vec4(c*.25,k); }`);
    const N = this.level ? 34 : 16; this.pBlur = pass({ tH: { value: this.rtH.texture }, ...cu, K: spiral(N - 1, 2.39996, i => Math.sqrt((i + 1) / N) * .021) }, `uniform sampler2D tH; uniform float asp; uniform vec3 K[${N - 1}]; void main(){ vec4 m=texture2D(tH,uv0); vec3 c=m.rgb; float w=1.,k=m.a; for(int i=0;i<${N - 1};i++){ float r=K[i].z; vec4 s=texture2D(tH,uv0+vec2(K[i].x,K[i].y*asp)); float v=smoothstep(r*.55,r*1.05,s.a*.021+.0004); v*=1.+dot(s.rgb,vec3(.3))*.7; c+=s.rgb*v; w+=v; k+=s.a*v; } gl_FragColor=vec4(c/w,k/w); }`);
    this.pBright = pass({ tH: { value: this.rtH.texture } }, 'uniform sampler2D tH; void main(){ vec3 c=texture2D(tH,uv0).rgb; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.); }');
    this.pGauss = pass({ t: { value: null }, d: { value: new T.Vector2() } }, 'uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,uv0).rgb*.16; float w=.16; for(int i=1;i<9;i++){ float g=.16*exp(-float(i*i)/22.); c+=(texture2D(t,uv0+d*float(i)).rgb+texture2D(t,uv0-d*float(i)).rgb)*g; w+=g*2.; } gl_FragColor=vec4(c/w,1.); }');
    this.pOut = pass({ tS, tB: { value: this.rtB.texture }, tG: { value: this.q1.texture }, tA: { value: this.rtAO.texture }, tD, ...cu, ex: { value: 1 }, t: { value: 0 }, dark: { value: 0 }, warm: { value: 0 }, res: { value: new T.Vector2() }, aoOn: { value: 1 } }, DEPTH + COC + `uniform sampler2D tS,tB,tG,tA; uniform vec2 px,res; uniform float ex,t,dark,warm,aoOn,bleed; float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
      void main(){ vec4 b=texture2D(tB,uv0); float k=max(coc(dist(uv0)),b.a*bleed); vec2 e=(uv0-.5); vec2 ca=e*dot(e,e)*.006; vec3 s=vec3(texture2D(tS,uv0+ca).r,texture2D(tS,uv0).g,texture2D(tS,uv0-ca).b);
        vec3 c=mix(s,b.rgb,smoothstep(.06,.34,k)); if(aoOn>.5){ float o=0.; for(int i=0;i<4;i++) o+=texture2D(tA,uv0+(vec2(i%2,i/2)-.5)*px*4.).r; c*=mix(1.,o*.25,.8); }
        c+=texture2D(tG,uv0).rgb*.62; c*=ex*(1.-.42*smoothstep(.2,.75,dot(e,e)*1.5)); c=aces(c*.82);
        float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.1); c=mix(c,c*vec3(1.05,1.,.93),.8); c=mix(vec3(.011,.0125,.0145),vec3(.99,.98,.955),c);
        c=pow(max(c,vec3(0.)),vec3(1./2.2)); float g=h(floor(gl_FragCoord.xy/1.3)+fract(t)*91.)-.5; c+=g*.042*(1.-l*.55); c*=1.-dark; gl_FragColor=vec4(c,1.); }`);
    this.quad = new T.Mesh(new T.BufferGeometry().setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)).setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)), this.pOut); this.quad.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.quad); this.qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  size(w, h, dpr) {
    this.w = w; this.h = h; this.dpr = dpr; this.r.setPixelRatio(dpr); this.r.setSize(w, h, false); const W = Math.round(w * dpr), H = Math.round(h * dpr);
    this.rtS.setSize(W, H); this.rtS.depthTexture.image.width = W; this.rtS.depthTexture.image.height = H; const f = (r, d) => r.setSize(Math.max(2, Math.ceil(W / d)), Math.max(2, Math.ceil(H / d)));
    f(this.rtAO, 2); f(this.rtH, 2); f(this.rtB, 2); f(this.q1, 6); f(this.q2, 6); f(this.rtR, 2.4);
    this.cu.px.value.set(1 / W, 1 / H); this.cu.asp.value = W / H; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }
  set({ time, sky, season, event }) {
    const { a, orb, river = 0, met = 0, gap, dim } = mood(event, time, sky, TIMES[time]), [sunK, cloud, wet, shade] = dim && sky === 'kumori' ? [.8, .45, 0, .6] : SKIES[sky], changedSeason = this.now?.season !== season || this.now?.sky !== sky || TREE[this.now?.event] !== TREE[event], changedEvent = this.now?.event !== event; this.now = { time, sky, season, event };
    const grey = (c, k) => { const q = new T.Color(c), l = q.r * .3 + q.g * .5 + q.b * .2; return q.lerp(new T.Color(l, l, l * 1.06), k); };
    this.skyU.a.value.set(a.sky[0]); this.skyU.b.value.set(a.sky[1]); this.skyU.c.value.set(a.sky[2]); this.skyU.cl.value = cloud; this.skyU.st.value = a.star; this.show = { cloud, star: a.star, river, met, orb: orb?.[2] || 0, gap, was: -1 }; this.skyU.orb.value.set(0, 0, orb?.[1] || 0, orb?.[2] || 0); this.skyU.orbC.value.set(orb?.[0] || '#000'); if (cloud > .5) for (const k of 'abc') this.skyU[k].value.copy(grey(this.skyU[k].value, .55).multiplyScalar(.9));
    this.sun.color.copy(grey(a.sun[0], cloud * .6)); this.sun.intensity = a.sun[1] * sunK; const d = new T.Vector3(...a.sun[2]).normalize(); this.sun.target.position.set(1, 1, 0); this.sun.position.copy(this.sun.target.position).addScaledVector(d, 40); this.sun.shadow.intensity = shade < 1 ? .35 + shade * .5 : 1;
    const c = this.sun.shadow.camera; c.left = -20; c.right = 20; c.top = 9.5; c.bottom = -9.5; c.near = 8; c.far = 75; c.updateProjectionMatrix();
    this.hemi.color.copy(grey(a.amb[0], cloud * .5)); this.hemi.groundColor.set(a.amb[1]); this.hemi.intensity = a.amb[2] * (1 + cloud * .25);
    this.scene.fog.color.copy(grey(a.fog, cloud * .7)); this.haze = dim ? 44 : wet ? 46 : 60; this.town.hills.forEach((h, i) => h.material.color.copy(this.scene.fog.color).lerp(new T.Color(time === 'yoru' ? '#081620' : '#3d5058'), [.55, .28][i]));
    U.snow.value = sky === 'yuki' ? 1 : 0; U.wet.value = wet; this.lamp = Math.min(1, a.lamp + cloud * (time === 'yoru' ? 0 : .22)); this.town.lamps(this.lamp); this.points.forEach((l, i) => { const v = Math.max(this.lamp * this.lamp * .9 + this.lamp * .1, i === 1 ? .3 : 0); l.intensity = l.userData.p * v; l.visible = i === 1 || this.lamp > .1; }); // 写真店の窓の中は、昼も灯りをつける
    this.pOut.uniforms.ex.value = a.exp; U.reflOn.value = wet > .5 && this.level > 1 ? 1 : 0;
    this.envFloor.color.set(time === 'yoru' ? '#1a1820' : '#6d655c'); this.env?.dispose(); this.env = this.pm.fromScene(this.envScene, .03, .1, 120); this.scene.environment = this.env.texture; this.scene.environmentIntensity = time === 'yoru' ? .5 : .55;
    this.town.rain(sky === 'ame', event); this.kind = sky === 'ame' ? 0 : sky === 'yuki' ? 1 : season === 'haru' || season === 'aki' ? 2 : -1; this.fallU.d.value = event === 'ohanami' || event === 'koyo' ? .42 : .13; this.fall.visible = this.kind >= 0; this.fallU.k.value = this.kind;
    const F = { 0: ['#cfd8e2', '#b9c6d4'], 1: ['#ffffff', '#e6ecf6'], 2: season === 'haru' ? ['#f3bcc8', '#fbe3e6'] : ['#c9742e', '#d9a23c'] }[this.kind]; if (F) { this.fallU.c1.value.set(F[0]).multiplyScalar(time === 'yoru' ? .4 : .95); this.fallU.c2.value.set(F[1]).multiplyScalar(time === 'yoru' ? .4 : .95); }
    if (changedEvent) { this.town.event(event); this.town.lamps(this.lamp); } if (changedSeason) this.town.season(TREE[event] || season, sky);
    this.scene.traverse(o => { if (o.isMesh) o.matrixAutoUpdate && o.updateMatrix(); }); this.r.shadowMap.needsUpdate = true;
  }
  // 描くための準備（シェーダー）を、まとめて並行に済ませる。待つ間も画面は固まらない
  async warm() {
    const r = this.r, all = new T.Scene(); for (const m of [this.pAO, this.pHalf, this.pBlur, this.pBright, this.pGauss, this.pOut]) all.add(new T.Mesh(this.quad.geometry, m));
    r.setRenderTarget(this.rtS); const a = r.compileAsync(this.scene, this.cam); r.setRenderTarget(this.rtH); const b = r.compileAsync(all, this.qc); r.setRenderTarget(null);
    await Promise.race([Promise.all([a, b]), new Promise(ok => setTimeout(ok, 15e3))]);
  }
  // 端末がしばらく離れた間に絵の記憶を消した時、読み込み直さずに作り直す
  again() { const n = this.now; this.now = null; this.env = null; this.pm = new T.PMREMGenerator(this.r); this.set(n); }
  mirror() { // 濡れた地面に映る街
    const c = this.cam, m = this.mc ||= new T.PerspectiveCamera(), p = c.position, d = new T.Vector3(0, 0, -1).applyQuaternion(c.quaternion);
    m.position.set(p.x, -p.y, p.z); m.up.set(0, 1, 0).applyQuaternion(c.quaternion); m.up.y *= -1; m.up.negate(); m.up.set(-m.up.x, -m.up.y, -m.up.z); m.lookAt(p.x + d.x, -(p.y + d.y), p.z + d.z); m.projectionMatrix.copy(c.projectionMatrix); m.projectionMatrixInverse.copy(c.projectionMatrixInverse); m.updateMatrixWorld();
    U.reflM.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    m.layers.set(0); m.layers.enable(1); const on = U.reflOn.value; U.reflOn.value = 0; const hide = v => { this.fall.visible = v && this.kind >= 0; for (const f of this.town.floor) f.visible = v; }; hide(false); this.r.setRenderTarget(this.rtR); this.r.render(this.scene, m); U.reflOn.value = on; hide(true);
  }
  render(t, focus, { target = null, ap = 1, edge = 0 } = {}) {
    const r = this.r, q = (m, to) => { this.quad.material = m; r.setRenderTarget(to); r.render(this.qs, this.qc); };
    U.time.value = t; this.skyU.t.value = t;
    this.fallU.t.value = t; this.fallU.o.value.x = this.cam.position.x; this.town.tick(t, new Date()); this.cam.updateMatrixWorld();
    { // 月と太陽は、どの建物を見ていても画面の右上の空に置く。空の丸い天井のどこに当たるかを求める
      const C = this.cam.position, f = new T.Vector3(.5, .8, .5).unproject(this.cam).sub(C).normalize(), b = C.dot(f), P = f.multiplyScalar(-b + Math.sqrt(b * b - C.lengthSq() + 1e4)).add(C).multiplyScalar(.01), o = this.skyU.orb.value; o.x = Math.atan2(P.x, -P.z); o.y = P.y; } 
    { // 雨の合間。雨の行事では、ときどき雨が弱まって雲が切れ、月や花火が見える
      const s = this.show, u = (t + 22) % 46, S = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); }, g = s.gap ? S(23, 28, u) * (1 - S(41, 46, u)) : s.cloud > .5 ? 0 : 1, y = this.skyU; if (s.was !== g) { s.was = g; y.cl.value = s.cloud * (s.gap ? 1 - .65 * g : 1); y.st.value = s.gap ? s.star * g : s.star; y.river.value = s.river * g; y.met.value = s.met * g; y.orb.value.w = s.orb * g; this.fallU.a.value = s.gap ? 1 - .9 * g : 1; }
      this.town.view(this.cam, t, g); }
    this.scene.fog.near = focus + 1; this.scene.fog.far = focus + this.haze;
    // カメラが止まっている間、水たまりに映る街は2回に1回だけ描く
    if (U.reflOn.value) { const at = this.cam.matrixWorld, same = this.mirrored?.equals(at) && this.dressed === this.now; if (!same || (this.skip = !this.skip)) { this.mirror(); (this.mirrored ||= new T.Matrix4()).copy(at); this.dressed = this.now; } }
    r.setRenderTarget(this.rtS); r.render(this.scene, this.cam);
    this.cu.foc.value = focus; this.cu.edge.value = edge; this.cu.ap.value = ap; const ao = this.level > 0; this.pOut.uniforms.aoOn.value = +ao; if (ao) { const f = 1 / Math.tan(this.cam.fov * Math.PI / 360) / 2; this.pAO.uniforms.pr.value.set(f / this.cam.aspect, f); q(this.pAO, this.rtAO); }
    q(this.pHalf, this.rtH); q(this.pBlur, this.rtB); q(this.pBright, this.q1); const g = this.pGauss.uniforms; g.t.value = this.q1.texture; g.d.value.set(1.4 / this.q1.width, 0); q(this.pGauss, this.q2); g.t.value = this.q2.texture; g.d.value.set(0, 1.4 / this.q1.height); q(this.pGauss, this.q1);
    this.pOut.uniforms.t.value = t % 10; q(this.pOut, target);
  }
}
export { PLACES };
