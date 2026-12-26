// Небо: градиент, солнце или луна, облака, звёзды. Из него же делается освещение окружения (PMREM).
import * as THREE from 'three';
import { air } from './atmosphere';
import { GLSL_NOISE } from './noise';

export interface SkyLook {
  top: number;
  horizon: number;
  glow: number; // цвет вокруг солнца
  sun: number;
  sunSize: number; // 0.0005 — солнце, 0.0015 — луна
  clouds: number; // 0..1
  cloudDark: number;
  cloudLit: number;
  stars: number;
  /** зарево у горизонта (пожар) */
  fire?: number;
}

export class Sky {
  readonly mesh: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  constructor(look: SkyLook) {
    const c = (v: number) => ({ value: new THREE.Color(v) });
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: true,
      uniforms: {
        ...air, uTop: c(look.top), uHor: c(look.horizon), uGlow: c(look.glow), uSun: c(look.sun), uSize: { value: look.sunSize },
        uCl: { value: look.clouds }, uCd: c(look.cloudDark), uCl2: c(look.cloudLit), uStars: { value: look.stars }, uFire: c(look.fire ?? 0),
      },
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
      fragmentShader: `precision highp float; varying vec3 vD; uniform vec3 uTop,uHor,uGlow,uSun,uCd,uCl2,uSunDir,uFire; uniform float uSize,uCl,uStars,uTime; ${GLSL_NOISE}
      float fb5(vec3 p){ float a=.5,s=0.; for(int i=0;i<6;i++){ s+=a*vnoise(p); p=p*2.02+3.1; a*=.5; } return s; }
      void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); float sd=max(dot(d,uSunDir),0.);
        vec3 c=mix(uHor,uTop,pow(clamp(y*1.4,0.,1.),.55)); c=mix(c,uGlow,pow(sd,6.)*.6*(1.-y*.6)); c+=uGlow*pow(sd,40.)*.6;
        c+=uFire*exp(-y*9.)*(.6+.4*vnoise(vec3(d.xz*4.,uTime*.4)));
        if(uStars>0.){ vec3 sp=d*220.; vec3 ip=floor(sp); float s=h31(ip); float tw=.6+.4*sin(uTime*2.+s*90.); c+=uStars*tw*step(.9965,s)*smoothstep(.55,.0,length(fract(sp)-.5))*smoothstep(.02,.3,y); }
        float disc=smoothstep(1.-uSize*1.6,1.-uSize,sd); vec3 sun=uSun*disc*(uStars>0.?(.75+.35*fb5(d*26.)):1.);
        float cover=0.; vec3 cl=vec3(0.);
        if(d.y>.005){ vec2 uv=d.xz/(d.y+.13); vec3 q=vec3(uv*1.15+uTime*.006,uTime*.004); float w=fb5(q*1.7+4.); float n=fb5(q+w*.9); float n2=fb5(q+w*.9+uSunDir*.22);
          cover=smoothstep(1.-uCl-.12,1.-uCl+.28,n+.16)*smoothstep(.005,.12,d.y); float lit=clamp((n-n2)*3.2+.42,0.,1.); cl=mix(uCd,uCl2,lit); cl+=uGlow*pow(sd,5.)*.75*(1.-cover*.5); cl=mix(c,cl,smoothstep(0.,.22,d.y)*.85+.1); }
        c+=sun*(1.-cover*.92); c=mix(c,cl,cover);
        if(d.y<0.) c=mix(c,uHor*.35,smoothstep(0.,-.25,d.y));
        gl_FragColor=vec4(c,1.); }`,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 32), mat);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  /** Освещение окружения из этого неба */
  environment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
    const pm = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    const clone = this.mesh.clone();
    clone.material = this.mesh.material.clone();
    // солнце из окружения убираем: его даёт направленный свет, иначе будут «светляки»
    clone.material.uniforms.uSun.value = new THREE.Color(0);
    clone.material.uniforms.uSunDir.value = air.uSunDir.value;
    s.add(clone);
    const rt = pm.fromScene(s, 0.02, 1, 2000);
    pm.dispose();
    clone.material.dispose();
    return rt;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
