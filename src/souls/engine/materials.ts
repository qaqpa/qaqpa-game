// Библиотека материалов: камень, кирпич, земля, ткань, доспех, мех, кожа. Все — процедурные.
import * as THREE from 'three';
import { patch } from './atmosphere';
import { GLSL_NOISE } from './noise';
import { bakeSurface, ornamentTexture, type OrnamentId, type Surface, type SurfaceId } from './textures';

const TRI = /* glsl */ `
struct Tri { vec4 a; vec3 n; float h; };
vec3 triW(vec3 n){ vec3 w=pow(abs(n),vec3(5.)); return w/(w.x+w.y+w.z); }
Tri tri(sampler2D A, sampler2D N, vec3 p, vec3 n, float s){
  vec3 w=triW(n); p*=s; Tri t;
  vec4 ax=texture2D(A,p.zy), ay=texture2D(A,p.xz), az=texture2D(A,p.xy);
  vec4 nx=texture2D(N,p.zy), ny=texture2D(N,p.xz), nz=texture2D(N,p.xy);
  t.a=ax*w.x+ay*w.y+az*w.z; t.a.rgb*=t.a.rgb;
  vec2 tx=nx.xy*2.-1., ty=ny.xy*2.-1., tz=nz.xy*2.-1.;
  t.n=normalize(vec3(0.,tx.y,tx.x)*w.x+vec3(ty.x,0.,ty.y)*w.y+vec3(tz.x,tz.y,0.)*w.z+n);
  t.h=nx.a*w.x+ny.a*w.y+nz.a*w.z; return t; }
`;

export interface Swatch {
  surface: SurfaceId;
  scale: number;
  tint?: THREE.ColorRepresentation;
  /** снег/копоть сверху: цвет и сила 0..1 */
  top?: THREE.ColorRepresentation;
  topAmount?: number;
}

export class Materials {
  private ornaments = new Map<OrnamentId, THREE.Texture>();
  private style: OrnamentId = 'steppe';
  private surfaces = new Map<SurfaceId, Surface>();
  private cache = new Map<string, THREE.Material>();

  constructor(private renderer: THREE.WebGLRenderer, private size: number) {}

  /** Чей узор на тканях и щитах: задаёт уровень до постройки */
  setStyle(id: OrnamentId) {
    this.style = id;
  }

  get ornament() {
    let t = this.ornaments.get(this.style);
    if (!t) this.ornaments.set(this.style, (t = ornamentTexture(this.renderer, this.style)));
    return t;
  }

  surface(id: SurfaceId): Surface {
    let s = this.surfaces.get(id);
    if (!s) this.surfaces.set(id, (s = bakeSurface(this.renderer, id, this.size)));
    return s;
  }

  private cached<T extends THREE.Material>(key: string, make: () => T): T {
    let m = this.cache.get(key) as T | undefined;
    if (!m) this.cache.set(key, (m = make()));
    return m;
  }

  /** Камень, кирпич, дерево: текстура ложится по мировым координатам, развёртка не нужна */
  world(o: Swatch): THREE.MeshStandardMaterial {
    const key = `w:${JSON.stringify(o)}`;
    return this.cached(key, () => {
      const s = this.surface(o.surface);
      const m = new THREE.MeshStandardMaterial({ color: o.tint ?? 0xffffff, roughness: 1 });
      return patch(m, {
        key: `world${o.top !== undefined}`,
        uniforms: {
          tA: { value: s.a }, tN: { value: s.n }, uS: { value: 1 / o.scale },
          uTop: { value: new THREE.Color(o.top ?? 0) }, uTopK: { value: o.topAmount ?? 0 },
        },
        fragPars: `uniform sampler2D tA,tN; uniform float uS,uTopK; uniform vec3 uTop; ${GLSL_NOISE} ${TRI} Tri T_; float top_;`,
        color: `T_=tri(tA,tN,vWPos,normalize(vWNor),uS); float mac_=vnoise(vWPos*.21); diffuseColor.rgb*=T_.a.rgb*(.72+.56*mac_);
          top_=${o.top !== undefined ? 'uTopK*smoothstep(.35,.8,T_.n.y+(mac_-.5)*.6+T_.h*.2)' : '0.'}; diffuseColor.rgb=mix(diffuseColor.rgb,uTop,top_);
          diffuseColor.rgb*=mix(.45,1.,smoothstep(0.,.5,T_.h));`,
        rough: `roughnessFactor=clamp(roughnessFactor*T_.a.a,.05,1.);`,
        normal: `normal=normalize((viewMatrix*vec4(T_.n,0.)).xyz);`,
      });
    });
  }

  /** Земля: смешивает 3 поверхности по весам из геометрии (aMix: основа, тропа, скала) */
  terrain(base: SurfaceId, second: SurfaceId, rock: SurfaceId, tints: [number, number, number], wet = 0): THREE.MeshStandardMaterial {
    const s = [base, second, rock].map((i) => this.surface(i));
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
    return patch(m, {
      key: 'terrain',
      uniforms: {
        a0: { value: s[0].a }, n0: { value: s[0].n }, a1: { value: s[1].a }, n1: { value: s[1].n }, a2: { value: s[2].a }, n2: { value: s[2].n },
        c0: { value: new THREE.Color(tints[0]) }, c1: { value: new THREE.Color(tints[1]) }, c2: { value: new THREE.Color(tints[2]) }, uWet: { value: wet },
      },
      vertPars: 'attribute vec3 aMix; varying vec3 vMix;',
      vertex: 'vMix=aMix;',
      fragPars: `uniform sampler2D a0,n0,a1,n1,a2,n2; uniform vec3 c0,c1,c2; uniform float uWet; varying vec3 vMix; ${GLSL_NOISE} ${TRI} vec3 tn_; float tr_;`,
      color: `
        vec3 gn=normalize(vWNor); vec2 g_=vWPos.xz; float mac_=fbm3(vWPos*.07); float near_=smoothstep(60.,10.,distance(vWPos,cameraPosition));
        vec4 A0=texture2D(a0,g_*.29),A1=texture2D(a1,g_*.31); vec4 N0=texture2D(n0,g_*.29),N1=texture2D(n1,g_*.31);
        // второй масштаб прячет повторы
        A0=mix(texture2D(a0,g_*.083+.3),A0,.45+.2*near_); A1=mix(texture2D(a1,g_*.091+.6),A1,.45+.2*near_);
        Tri R=tri(a2,n2,vWPos,gn,.17);
        vec3 h_=vec3(N0.a,N1.a,R.h)*.5+vMix*2.2; h_+=vec3(0.,0.,smoothstep(.82,.62,gn.y)*1.6);
        float mx_=max(h_.x,max(h_.y,h_.z))-.35; vec3 w_=max(h_-mx_,0.); w_/=w_.x+w_.y+w_.z;
        vec3 al=A0.rgb*A0.rgb*c0*w_.x+A1.rgb*A1.rgb*c1*w_.y+R.a.rgb*c2*w_.z;
        diffuseColor.rgb*=al*(.6+.8*mac_);
        vec2 d_=(N0.xy*2.-1.)*w_.x+(N1.xy*2.-1.)*w_.y; tn_=normalize(mix(gn+vec3(d_.x,0.,d_.y)*mix(.32,.75,near_),R.n,w_.z));
        float hh_=dot(vec3(N0.a,N1.a,R.h),w_); float pud=uWet*smoothstep(.5,.3,hh_+.35*(mac_-.4))*smoothstep(.93,.99,gn.y);
        tr_=mix(A0.a*w_.x+A1.a*w_.y+R.a.a*w_.z,.08,pud); tn_=normalize(mix(tn_,vec3(0.,1.,0.),pud*.9)); diffuseColor.rgb*=mix(1.,.35,pud)*mix(.5,1.,smoothstep(0.,.45,hh_));`,
      rough: `roughnessFactor=clamp(tr_*mix(1.,.8,uWet),.05,1.);`,
      normal: `normal=normalize((viewMatrix*vec4(tn_,0.)).xyz);`,
    });
  }

  /** Материал персонажей: узор и рельеф считаются по «позе привязки», поэтому не плывут при движении */
  body(kind: 'cloth' | 'lamellar' | 'mail' | 'leather' | 'fur' | 'skin' | 'metal' | 'hair', color: THREE.ColorRepresentation, trim: THREE.ColorRepresentation = 0xc9a24a, hem = 0): THREE.MeshStandardMaterial {
    const key = `b:${this.style}:${kind}:${new THREE.Color(color).getHexString()}:${new THREE.Color(trim).getHexString()}:${hem}`;
    return this.cached(key, () => {
      const P: Record<typeof kind, { r: number; m: number; h: string; amp: number; c: string }> = {
        cloth: { r: 0.92, m: 0, amp: 0.0035, h: 'fbm3(p*vec3(9.,2.5,9.))*1.4+.1*sin(p.y*700.)*sin((p.x+p.z)*700.)*fine_', c: 'c*=.55+.75*fbm3(p*5.); c=mix(c,vec3(.12,.1,.08),smoothstep(.55,.95,fbm3(p*3.+4.))*.5*smoothstep(1.1,.2,p.y));' },
        lamellar: { r: 0.42, m: 0.85, amp: 0.011, h: 'lam_(p)', c: 'float l=lam_(p); c*=mix(.18,1.15,smoothstep(.15,.8,l))*(.6+.6*fbm3(p*7.)); c=mix(c,vec3(.13,.06,.03),smoothstep(.5,.8,fbm3(p*11.))*.55);' },
        mail: { r: 0.48, m: 0.8, amp: 0.004, h: 'mail_(p)', c: 'c*=mix(.35,1.1,mail_(p))*(.65+.5*fbm3(p*7.));' },
        leather: { r: 0.62, m: 0, amp: 0.004, h: 'fbm3(p*22.)+.5*fbm3(p*70.)', c: 'c*=.5+.9*fbm3(p*8.);' },
        fur: { r: 1, m: 0, amp: 0.011, h: 'fbm3(p*vec3(60.,26.,60.))+.6*fbm3(p*vec3(140.,60.,140.))*fine_', c: 'c*=.6+.7*fbm3(p*vec3(60.,24.,60.));' },
        skin: { r: 0.55, m: 0, amp: 0.0016, h: 'fbm3(p*60.)+.5*fbm3(p*190.)', c: 'c*=.75+.45*fbm3(p*14.); c=mix(c,vec3(.45,.13,.08),.25*fbm3(p*30.));' },
        metal: { r: 0.3, m: 1, amp: 0.0018, h: 'fbm3(p*30.)+.6*fbm3(p*110.)', c: 'float w=fbm3(p*18.); c*=.55+.7*w; c=mix(c,vec3(.12,.06,.03),smoothstep(.55,.8,fbm3(p*9.+3.))*.6);' },
        hair: { r: 0.6, m: 0, amp: 0.008, h: 'fbm3(p*vec3(120.,14.,120.))', c: 'c*=.4+1.1*fbm3(p*vec3(130.,12.,130.));' },
      };
      const d = P[kind];
      const m = new THREE.MeshStandardMaterial({ color, roughness: d.r, metalness: d.m, side: THREE.DoubleSide });
      return patch(m, {
        key: `body:${kind}:${hem > 0}`,
        uniforms: { tO: { value: this.ornament }, uTrim: { value: new THREE.Color(trim) }, uHem: { value: hem } },
        fragPars: `uniform sampler2D tO; uniform vec3 uTrim; uniform float uHem; ${GLSL_NOISE} float near_,fine_,px_; float orn_;
          // пластины доспеха: ширина кромки растёт с расстоянием, поэтому вдали нет мерцающих точек
          float lam_(vec3 p){ float row=p.y*24.; float r=floor(row); float a=atan(p.x,p.z)*13.; if(abs(p.x)>.24){ a=p.z*48.; } a+=mod(r,2.)*.5; vec2 f=vec2(fract(a)-.5,fract(row)); float w=clamp(px_*26.,0.,.5);
            float e=smoothstep(.5,.4-w*.6,abs(f.x))*smoothstep(-w*.4,.16+w,f.y); float bev=.5+.5*smoothstep(1.,.25,f.y); float hole=smoothstep(.09,.05,length(vec2(f.x*.9,(f.y-.72)*1.1)))*fine_; return mix(e*bev-hole*.5,.55,smoothstep(.25,.9,px_*24.)); }
          // кольчуга: ряды колец
          float mail_(vec3 p){ vec2 q=vec2(atan(p.x,p.z)*15.,p.y*95.); if(abs(p.x)>.24) q.x=p.z*80.; q.x+=mod(floor(q.y),2.)*.5; vec2 f=fract(q)-.5; float d=abs(length(f*vec2(1.,.9))-.33); return mix(smoothstep(.2,.02,d),.55,smoothstep(.2,.6,px_*95.)); }
          float bh_(vec3 p){ return ${d.h}; }`,
        color: `px_=max(length(dFdx(vBind)),length(dFdy(vBind))); near_=smoothstep(.012,.003,px_); fine_=smoothstep(.0028,.0012,px_); vec3 p=vBind; vec3 c=diffuseColor.rgb; ${d.c}
          orn_=0.; ${hem > 0 ? `
          float ang_=atan(p.x,p.z); float hy_=(p.y-uHem)/.085; if(hy_>0.&&hy_<1.) orn_=texture2D(tO,vec2(ang_*2.2,hy_)).r*.9+.1;
          float fr_=abs(p.x-.035); if(p.z>0.&&p.y>uHem&&p.y<1.46&&fr_<.022) orn_=max(orn_,.35+.65*step(.4,fract(p.y*22.)));` : ''}
          c=mix(c,uTrim*(.6+.6*vnoise(p*60.)),orn_*.85); diffuseColor.rgb=c;`,
        rough: `roughnessFactor=clamp(roughnessFactor*(.8+.45*vnoise(vBind*40.))-orn_*.35,.08,1.); metalnessFactor=mix(metalnessFactor,.7,orn_*.7);`,
        // рельеф: высота считается в самой точке и в соседних пикселях — гладко, без блоков 2×2
        normal: `if(px_<.02){ vec3 dx_=dFdx(-vViewPosition),dy_=dFdy(-vViewPosition); float h0_=bh_(vBind); vec2 dh_=vec2(bh_(vBind+dFdx(vBind)),bh_(vBind+dFdy(vBind)))-h0_; dh_*=${d.amp.toFixed(4)}*mix(.3,1.,near_)*smoothstep(.02,.01,px_);
          vec3 r1=cross(dy_,normal),r2=cross(normal,dx_); float dt_=dot(dx_,r1)*faceDirection; vec3 g_=sign(dt_)*(dh_.x*r1+dh_.y*r2); normal=normalize(abs(dt_)*normal-g_); }`,
        // «подсветка по краю»: силуэт читается даже в темноте
        emissive: `{ float rim_=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.5); totalEmissiveRadiance+=diffuseColor.rgb*rim_*uFogSun*.35; }`,
      });
    });
  }

  /** Однотонный материал с туманом (оружие, верёвки, мелочь) */
  plain(color: THREE.ColorRepresentation, roughness = 0.8, metalness = 0, emissive = 0, emissiveIntensity = 1): THREE.MeshStandardMaterial {
    return this.cached(`p:${color}:${roughness}:${metalness}:${emissive}:${emissiveIntensity}`, () =>
      patch(new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity, side: THREE.DoubleSide }), { key: 'plain' }));
  }

  /** Ряды войска вдали: цвет лежит в вершинах */
  crowd(): THREE.MeshStandardMaterial {
    return this.cached('crowd', () => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), { key: 'crowd' }));
  }

  /** Вода: ручей (uv вдоль русла) и море (flow = 0). Рябь трёх масштабов без полос, пена у берега, прозрачность по краю */
  water(tint = 0x1c3a3e, flow = 1): THREE.MeshStandardMaterial {
    return this.cached(`water${tint}${flow}`, () => {
      const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.08, metalness: 0, transparent: true, opacity: flow ? 0.82 : 0.93, envMapIntensity: 1.5 });
      return patch(m, {
        key: `water${flow > 0}`,
        vertPars: 'varying vec2 vWat;',
        vertex: 'vWat=uv;',
        fragPars: `varying vec2 vWat; ${GLSL_NOISE} float wh_(vec2 p){ float t=uTime; vec2 q=p+.35*vec2(vnoise(vec3(p*.9,t*.3)),vnoise(vec3(p*.9+9.,t*.3)));
          return vnoise(vec3(q*1.1,t*.55))*.55+vnoise(vec3(q*2.6+3.,t*.9))*.3+vnoise(vec3(q*6.1,t*1.5))*.15; }`,
        color: `vec2 wp_=${flow ? 'vec2(vWat.x*3.4,vWat.y*3.-uTime*2.2)' : 'vWPos.xz*.55+vec2(uTime*.12,uTime*.3)'}; float w0_=wh_(wp_); float sh_=${flow ? 'min(vWat.x,1.-vWat.x)' : 'vWat.x'};
          float foam_=smoothstep(${flow ? '.17,.02' : '.12,.0'},sh_+(w0_-.5)*${flow ? '.16' : '.22'})${flow ? '+smoothstep(.72,.9,w0_)*.35' : '+smoothstep(.8,.95,w0_)*.3'}; float far_=smoothstep(.02,.2,length(fwidth(wp_)));
          diffuseColor.rgb=mix(diffuseColor.rgb*(.7+.6*w0_),vec3(.72,.78,.78),clamp(foam_,0.,1.)*.7); diffuseColor.a*=smoothstep(0.,.07,sh_);`,
        rough: 'roughnessFactor=mix(roughnessFactor+far_*.18,.85,clamp(foam_,0.,1.));',
        normal: `{ float e_=.05; vec2 g_=vec2(wh_(wp_+vec2(e_,0.))-w0_,wh_(wp_+vec2(0.,e_))-w0_)/e_*(1.-far_*.8); normal=normalize((viewMatrix*vec4(normalize(vec3(-g_.x*.11,1.,-g_.y*.11)),0.)).xyz); }`,
      });
    });
  }

  /** Полотно с орнаментом: флаги, ковры, щиты (нужны uv) */
  fabric(color: THREE.ColorRepresentation, trim: THREE.ColorRepresentation, repeat: [number, number], wave = 0): THREE.MeshStandardMaterial {
    return this.cached(`f:${this.style}:${color}:${trim}:${repeat}:${wave}`, () => {
      const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, side: THREE.DoubleSide });
      mat.defines = { ...mat.defines, USE_UV: '' };
      mat.userData.uv = true;
      return patch(mat, {
        key: `fabric${wave > 0}`,
        uniforms: { tO: { value: this.ornament }, uTrim: { value: new THREE.Color(trim) }, uRep: { value: new THREE.Vector2(...repeat) }, uWave: { value: wave } },
        vertPars: 'uniform float uWave;',
        vertex: wave > 0 ? `{ float k=(1.-uv.y); float ph=uTime*3.4+uv.y*5.+uv.x*2.+modelMatrix[3].x; transformed+=normal*(sin(ph)*.6+sin(ph*2.3)*.25)*k*uWave; transformed.x+=k*k*uWave*.8*sin(uTime*1.3+modelMatrix[3].z); }` : '',
        fragPars: `uniform sampler2D tO; uniform vec3 uTrim; uniform vec2 uRep; ${GLSL_NOISE}`,
        color: `float o_=texture2D(tO,vUv*uRep).r; vec2 b_=min(vUv,1.-vUv); float ed_=1.-smoothstep(.03,.045,min(b_.x,b_.y)); float dirt=fbm3(vec3(vUv*7.,1.));
          diffuseColor.rgb=mix(diffuseColor.rgb,uTrim,max(o_,ed_)*.85)*(.45+.8*dirt);`,
      });
    });
  }

  dispose() {
    this.cache.forEach((m) => m.dispose());
    this.ornaments.forEach((o) => o.dispose());
    this.surfaces.forEach((s) => {
      s.a.dispose();
      s.n.dispose();
    });
  }
}
