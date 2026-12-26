// Постобработка: затенение в щелях (AO), свечение (bloom), лучи солнца, киношный тон и цветокоррекция.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { air } from './atmosphere';
import type { Quality } from './quality';

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

export interface Grade {
  exposure: number;
  /** оттенок теней и светов */
  shadows: THREE.ColorRepresentation;
  lights: THREE.ColorRepresentation;
  saturation: number;
  contrast: number;
  bloom: number;
  rays: number;
}

function pass(fragmentShader: string, uniforms: Record<string, THREE.IUniform>, blending: THREE.Blending = THREE.NoBlending) {
  return new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: `precision highp float; varying vec2 vUv; ${fragmentShader}`, uniforms, depthTest: false, depthWrite: false, blending, transparent: blending !== THREE.NoBlending });
}

export class Post {
  private scene!: THREE.WebGLRenderTarget;
  private aoRT: THREE.WebGLRenderTarget | null = null;
  private mips: THREE.WebGLRenderTarget[] = [];
  private quad = new FullScreenQuad();
  /** 0..1: красная вспышка при ранении */
  hurt = 0;
  /** 0..1: обесцвечивание при низком здоровье и смерти */
  fade = 0;
  /** 0..1: чёрный экран */
  black = 0;
  private time = 0;

  private bright = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 s=vec3(0.); float n=0.;
      for(int y=0;y<2;y++)for(int x=0;x<2;x++){ vec3 c=min(texture2D(t,vUv+px*(vec2(x,y)*2.-1.)).rgb,vec3(24.)); float w=1./(1.+max(c.r,max(c.g,c.b))); s+=c*w; n+=w; }
      vec3 c=s/n; float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.75,1.9,l); gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  private down = pass(`uniform sampler2D t; uniform vec2 px; void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv-vec2(px.x,-px.y)).rgb; gl_FragColor=vec4(c/8.,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
  private up = pass(`uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); vec2 p=px;
      c+=texture2D(t,vUv+vec2(-2.*p.x,0.)).rgb+texture2D(t,vUv+vec2(2.*p.x,0.)).rgb+texture2D(t,vUv+vec2(0.,2.*p.y)).rgb+texture2D(t,vUv+vec2(0.,-2.*p.y)).rgb;
      c+=2.*(texture2D(t,vUv+p).rgb+texture2D(t,vUv-p).rgb+texture2D(t,vUv+vec2(p.x,-p.y)).rgb+texture2D(t,vUv+vec2(-p.x,p.y)).rgb); gl_FragColor=vec4(c/12.*k,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, THREE.AdditiveBlending);
  private ao = pass(`uniform sampler2D d; uniform mat4 ip; uniform vec2 px; uniform float pr;
      vec3 vp(vec2 u){ vec4 p=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.); return p.xyz/p.w; }
      void main(){ vec2 vUv=(floor(gl_FragCoord.xy*2.)+.5)*px; vec3 p=vp(vUv); if(p.z<-70.){ gl_FragColor=vec4(1.,70.,0.,1.); return; }
        vec3 r=vp(vUv+vec2(px.x,0.))-p,l=p-vp(vUv-vec2(px.x,0.)),t=vp(vUv+vec2(0.,px.y))-p,b=p-vp(vUv-vec2(0.,px.y));
        vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
        float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2831; float o=0.; float R=clamp(pr/-p.z,.004,.16);
        for(int i=0;i<12;i++){ float f=(float(i)+.5)/12.; float an=a+float(i)*2.39996; vec2 q=vUv+vec2(cos(an),sin(an)*(px.y/px.x))*R*sqrt(f)*vec2(1.,1.);
          vec3 v=vp(q)-p; float dd=dot(v,v); o+=max(0.,dot(v,n)-.02-.0015*-p.z)/(dd+.05)*max(0.,1.-dd*.9); }
        gl_FragColor=vec4(clamp(1.-o*.2,0.,1.),-p.z,0.,1.); }`, { d: { value: null }, ip: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, pr: { value: 0.35 } });

  private final = pass(`uniform sampler2D t,b,ao,rs; uniform vec2 apx,res; uniform float uAO,uB,uR,uE,uSat,uCon,uHurt,uFade,uBlack,uTime; uniform vec3 uS,uL; uniform vec4 sun; uniform vec3 uFogSun;
      vec3 aces(vec3 x){ x=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*x; x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081); return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*x,0.,1.); }
      float hs(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
      void main(){ vec2 u=vUv; vec2 c0=u-.5; vec2 ca=c0*dot(c0,c0)*(.004+.012*uHurt); vec3 c=vec3(texture2D(t,u+ca).r,texture2D(t,u).g,texture2D(t,u-ca).b);
        if(uAO>0.){ vec2 c00=texture2D(ao,u).rg; float s=c00.r*1.,w=1.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ if(x==0&&y==0) continue; vec2 v=texture2D(ao,u+vec2(x,y)*apx*1.5).rg; float k=exp(-abs(v.g-c00.g)*6.); s+=v.r*k; w+=k; } float a=s/w; a=mix(a,1.,smoothstep(25.,65.,c00.g)); c*=mix(vec3(1.),vec3(a*a,a*a*.98+.02*a,a),uAO); }
        vec3 bl=texture2D(b,u).rgb; c+=bl*uB;
        if(uR>0.&&sun.z>0.){ vec2 dl=(sun.xy-u)/28.; vec2 q=u+dl*hs(gl_FragCoord.xy+fract(uTime)*61.); vec3 s=vec3(0.); float k=1.; for(int i=0;i<28;i++){ s+=min(texture2D(rs,q).rgb,vec3(3.))*k; k*=.945; q+=dl; } c+=s*uFogSun*uR*sun.z/28.; }
        c*=uE; c=aces(c); c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114)); c+=uS*.45*(1.-smoothstep(0.,.55,l))*smoothstep(0.,.1,l); c+=uL*.4*smoothstep(.3,1.,l);
        c=mix(vec3(l),c,uSat*(1.-uFade*.85)); c=mix(c,c*c*(3.-2.*c),uCon);
        float v=smoothstep(.95,.25,length(c0*vec2(1.,.85))); c*=mix(.42,1.,v); c=mix(c,vec3(.45,.02,.02)*(.3+l),uHurt*(1.-v)*.9);
        c+=(hs(gl_FragCoord.xy+fract(uTime*7.)*317.)-.5)*.028; c*=1.-uBlack; gl_FragColor=vec4(c,1.); }`,
    {
      t: { value: null }, b: { value: null }, ao: { value: null }, rs: { value: null }, apx: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2() }, uAO: { value: 0 }, uB: { value: 0.6 }, uR: { value: 0 }, uE: { value: 1 },
      uSat: { value: 1 }, uCon: { value: 0.3 }, uHurt: { value: 0 }, uFade: { value: 0 }, uBlack: { value: 0 }, uTime: { value: 0 }, uS: { value: new THREE.Color() }, uL: { value: new THREE.Color() }, sun: { value: new THREE.Vector4() }, uFogSun: air.uFogSun,
    });

  constructor(private renderer: THREE.WebGLRenderer, private q: Quality) {}

  setGrade(g: Grade) {
    const u = this.final.uniforms;
    u.uE.value = g.exposure;
    // оттенок = отклонение цвета от серого той же яркости (яркость картинки не меняется)
    const tint = (c: THREE.ColorRepresentation, out: THREE.Color) => {
      const x = new THREE.Color(c).convertLinearToSRGB();
      const l = x.r * 0.299 + x.g * 0.587 + x.b * 0.114;
      out.setRGB(x.r - l, x.g - l, x.b - l, THREE.LinearSRGBColorSpace);
    };
    tint(g.shadows, u.uS.value);
    tint(g.lights, u.uL.value);
    u.uSat.value = g.saturation;
    u.uCon.value = g.contrast;
    u.uB.value = g.bloom;
    u.uR.value = this.q.rays ? g.rays : 0;
  }

  resize(w: number, h: number, q: Quality) {
    this.q = q;
    this.release();
    const half = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.scene = new THREE.WebGLRenderTarget(w, h, { ...half, samples: q.msaa });
    if (q.ao) {
      this.scene.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType);
      this.aoRT = new THREE.WebGLRenderTarget(w >> 1, h >> 1, { ...half, depthBuffer: false });
    }
    let mw = w >> 1, mh = h >> 1;
    for (let i = 0; i < q.bloomMips && mw > 8 && mh > 8; i++) {
      this.mips.push(new THREE.WebGLRenderTarget(mw, mh, { ...half, depthBuffer: false }));
      mw >>= 1;
      mh >>= 1;
    }
  }

  private draw(mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) {
    this.quad.material = mat;
    this.renderer.setRenderTarget(to);
    this.quad.render(this.renderer);
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, dt: number) {
    const r = this.renderer;
    this.time = (this.time + dt) % 1000;
    r.setRenderTarget(this.scene);
    r.clear();
    r.render(scene, camera);
    const auto = r.autoClear;
    r.autoClear = false;

    if (this.aoRT && this.scene.depthTexture) {
      const u = this.ao.uniforms;
      u.d.value = this.scene.depthTexture;
      u.ip.value.copy(camera.projectionMatrixInverse);
      u.px.value.set(1 / this.scene.width, 1 / this.scene.height);
      this.draw(this.ao, this.aoRT);
    }

    // bloom: уменьшаем картинку «лесенкой» и собираем обратно
    this.bright.uniforms.t.value = this.scene.texture;
    this.bright.uniforms.px.value.set(0.5 / this.scene.width, 0.5 / this.scene.height);
    this.draw(this.bright, this.mips[0]);
    for (let i = 1; i < this.mips.length; i++) {
      this.down.uniforms.t.value = this.mips[i - 1].texture;
      this.down.uniforms.px.value.set(1 / this.mips[i - 1].width, 1 / this.mips[i - 1].height);
      this.draw(this.down, this.mips[i]);
    }
    for (let i = this.mips.length - 1; i > 0; i--) {
      this.up.uniforms.t.value = this.mips[i].texture;
      this.up.uniforms.px.value.set(0.5 / this.mips[i].width, 0.5 / this.mips[i].height);
      this.up.uniforms.k.value = 0.85;
      this.draw(this.up, this.mips[i - 1]);
    }

    const u = this.final.uniforms;
    u.t.value = this.scene.texture;
    u.b.value = this.mips[0].texture;
    u.rs.value = this.mips[Math.min(1, this.mips.length - 1)].texture;
    u.ao.value = this.aoRT?.texture ?? null;
    u.uAO.value = this.aoRT ? 0.9 : 0;
    if (this.aoRT) u.apx.value.set(1 / this.aoRT.width, 1 / this.aoRT.height);
    const s = new THREE.Vector3().copy(camera.position).addScaledVector(air.uSunDir.value, 500).project(camera);
    const facing = camera.getWorldDirection(new THREE.Vector3()).dot(air.uSunDir.value);
    const edge = Math.max(0, 1 - Math.max(0, Math.max(Math.abs(s.x), Math.abs(s.y)) - 1) * 1.6);
    u.sun.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5, facing > 0 ? edge * Math.min(1, facing * 2) : 0, 0);
    u.uHurt.value = this.hurt;
    u.uFade.value = this.fade;
    u.uBlack.value = this.black;
    u.uTime.value = this.time;
    this.draw(this.final, null);
    r.autoClear = auto;
  }

  private release() {
    this.scene?.depthTexture?.dispose();
    this.scene?.dispose();
    this.aoRT?.dispose();
    this.aoRT = null;
    this.mips.forEach((m) => m.dispose());
    this.mips = [];
  }

  dispose() {
    this.release();
    this.quad.dispose();
    [this.bright, this.down, this.up, this.ao, this.final].forEach((m) => m.dispose());
  }
}
