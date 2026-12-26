// Частицы и огонь. Два пула: светящиеся (искры, угли) и обычные (пыль, дым). Все — один вызов отрисовки на пул.
import * as THREE from 'three';
import { air, FOG_PARS } from './atmosphere';
import { GLSL_NOISE } from './noise';

export interface Emit {
  x: number; y: number; z: number;
  vx?: number; vy?: number; vz?: number;
  life: number;
  size: number;
  grow?: number;
  color: THREE.ColorRepresentation;
  alpha?: number;
  gravity?: number;
  drag?: number;
  /** 0 — мягкий круг, 1 — клуб дыма, 2 — лист, 3 — искра (штрих вдоль полёта) */
  shape?: number;
}

const STRIDE = { pos: 3, col: 4, misc: 3 };

class Pool {
  readonly points: THREE.Points;
  private pos: Float32Array;
  private col: Float32Array;
  private misc: Float32Array;
  private vel: Float32Array;
  private dyn: Float32Array; // life, maxLife, grow, gravity, drag, alpha
  private next = 0;
  private tmp = new THREE.Color();
  private geo = new THREE.BufferGeometry();

  constructor(private max: number, additive: boolean) {
    this.pos = new Float32Array(max * STRIDE.pos);
    this.col = new Float32Array(max * STRIDE.col);
    this.misc = new Float32Array(max * STRIDE.misc);
    this.vel = new Float32Array(max * 3);
    this.dyn = new Float32Array(max * 6);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aCol', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aMisc', new THREE.BufferAttribute(this.misc, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aVel', new THREE.BufferAttribute(this.vel, 3).setUsage(THREE.DynamicDrawUsage));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { ...air, uH: { value: 800 } },
      vertexShader: `attribute vec4 aCol; attribute vec3 aMisc; attribute vec3 aVel; varying vec4 vC; varying vec3 vM; varying vec2 vDir; varying vec3 vWPos; uniform float uH;
        void main(){ vC=aCol; vM=aMisc; vWPos=position; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=aCol.a<=0.?0.:clamp(aMisc.x*uH/max(-mv.z,.2),1.,900.); vC.a*=smoothstep(.35,1.4,-mv.z);
          vDir=vec2(1.,0.); if(aMisc.z>2.5){ vec4 q=projectionMatrix*modelViewMatrix*vec4(position+aVel*.02,1.); vec2 d=q.xy/q.w-gl_Position.xy/gl_Position.w; d.x*=projectionMatrix[1][1]/projectionMatrix[0][0]; vDir=length(d)>1e-5?normalize(d):vec2(1.,0.); vDir.y=-vDir.y; } }`,
      fragmentShader: `precision highp float; varying vec4 vC; varying vec3 vM; varying vec2 vDir; varying vec3 vWPos; uniform float uTime; ${FOG_PARS} ${GLSL_NOISE}
        void main(){ vec2 p=gl_PointCoord*2.-1.; float a; if(vM.z<.5) a=pow(max(0.,1.-dot(p,p)),1.6);
          else if(vM.z<1.5){ float n=fbm3(vec3(p*1.5+vM.y*17.,vM.y*9.+uTime*.12)); a=smoothstep(1.,.15,length(p)+(.5-n)*1.1)*.9*n*1.7; }
          else if(vM.z>2.5){ vec2 r=vec2(dot(p,vDir),dot(p,vec2(-vDir.y,vDir.x))); a=pow(max(0.,1.-dot(r*vec2(1.,9.),r*vec2(1.,9.))),1.2)*(.55+.45*r.x); }
          else { float s=sin(vM.y*6.28+uTime*3.),c=cos(vM.y*6.28+uTime*3.); p=mat2(c,-s,s,c)*p; a=smoothstep(1.,.6,length(p*vec2(1.,2.6))); }
          vec3 fc; float f=fogAmount(vWPos,fc); ${additive ? 'gl_FragColor=vec4(vC.rgb*a*vC.a*(1.-f),1.);' : 'gl_FragColor=vec4(mix(vC.rgb,fc,f),clamp(a*vC.a,0.,1.));'} if(a*vC.a<.004) discard; }`,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 5 : 4;
  }

  setHeight(h: number, fov: number) {
    (this.points.material as THREE.ShaderMaterial).uniforms.uH.value = h / (2 * Math.tan((fov * Math.PI) / 360));
  }

  emit(e: Emit) {
    const i = this.next;
    this.next = (this.next + 1) % this.max;
    this.pos.set([e.x, e.y, e.z], i * 3);
    this.vel.set([e.vx ?? 0, e.vy ?? 0, e.vz ?? 0], i * 3);
    this.tmp.set(e.color);
    this.col.set([this.tmp.r, this.tmp.g, this.tmp.b, 0], i * 4);
    this.misc.set([e.size, Math.random(), e.shape ?? 0], i * 3);
    this.dyn.set([e.life, e.life, e.grow ?? 0, e.gravity ?? 0, e.drag ?? 0, e.alpha ?? 1], i * 6);
  }

  /** Усилить цвет последней частицы (для свечения ярче белого) */
  boost(k: number) {
    const i = ((this.next - 1 + this.max) % this.max) * 4;
    this.col[i] *= k;
    this.col[i + 1] *= k;
    this.col[i + 2] *= k;
  }

  update(dt: number) {
    const { pos, vel, col, misc, dyn } = this;
    const wx = air.uWind.value.x, wz = air.uWind.value.z;
    for (let i = 0; i < this.max; i++) {
      const d = i * 6;
      if (dyn[d] <= 0) continue;
      dyn[d] -= dt;
      const p = i * 3;
      if (dyn[d] <= 0) {
        col[i * 4 + 3] = 0;
        continue;
      }
      const k = Math.exp(-dyn[d + 4] * dt);
      vel[p] = vel[p] * k + wx * dyn[d + 4] * dt * 0.8;
      vel[p + 1] = vel[p + 1] * k - dyn[d + 3] * dt;
      vel[p + 2] = vel[p + 2] * k + wz * dyn[d + 4] * dt * 0.8;
      pos[p] += vel[p] * dt;
      pos[p + 1] += vel[p + 1] * dt;
      pos[p + 2] += vel[p + 2] * dt;
      misc[p] += dyn[d + 2] * dt;
      const t = dyn[d] / dyn[d + 1];
      col[i * 4 + 3] = dyn[d + 5] * Math.min(1, t * 2.2) * Math.min(1, (1 - t) * 9);
    }
    for (const n of ['position', 'aCol', 'aMisc', 'aVel']) this.geo.attributes[n].needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    (this.points.material as THREE.Material).dispose();
  }
}

export class Particles {
  readonly glow: Pool;
  readonly soft: Pool;
  readonly group = new THREE.Group();

  constructor(density: number) {
    this.glow = new Pool(Math.round(300 + 700 * density), true);
    this.soft = new Pool(Math.round(160 + 340 * density), false);
    this.group.add(this.glow.points, this.soft.points);
  }

  resize(h: number, fov: number) {
    this.glow.setHeight(h, fov);
    this.soft.setHeight(h, fov);
  }

  update(dt: number) {
    this.glow.update(dt);
    this.soft.update(dt);
  }

  /** Искры от удара металла */
  sparks(p: THREE.Vector3, dir: THREE.Vector3, n = 14, color: THREE.ColorRepresentation = 0xffb45a) {
    for (let i = 0; i < n; i++) {
      const s = 2 + Math.random() * 6;
      this.glow.emit({ x: p.x, y: p.y, z: p.z, vx: (dir.x + (Math.random() - 0.5) * 1.6) * s, vy: (dir.y + Math.random() * 1.1) * s * 0.7, vz: (dir.z + (Math.random() - 0.5) * 1.6) * s, life: 0.2 + Math.random() * 0.45, size: 0.12 + Math.random() * 0.2, color, gravity: 13, drag: 1.5, shape: 3 });
      this.glow.boost(5);
    }
    this.glow.emit({ x: p.x, y: p.y, z: p.z, life: 0.09, size: 0.45, color, alpha: 0.7 });
  }

  /** Пыль из-под ног / от удара по земле */
  dust(x: number, y: number, z: number, n: number, spread: number, color: THREE.ColorRepresentation, alpha = 0.35, size = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28, s = spread * (0.4 + Math.random() * 0.6);
      this.soft.emit({ x: x + Math.cos(a) * 0.15, y: y + 0.08, z: z + Math.sin(a) * 0.15, vx: Math.cos(a) * s, vy: 0.3 + Math.random() * 0.8, vz: Math.sin(a) * s, life: 0.6 + Math.random() * 0.9, size: size * (0.6 + Math.random() * 0.7), grow: size * 1.4, color, alpha, drag: 2.2, shape: 1 });
    }
  }

  /** Золотой «Рух»: частицы поднимаются и тянутся к цели */
  spirit(p: THREE.Vector3, n = 20, color: THREE.ColorRepresentation = 0xffd27a, spread = 0.5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.28;
      this.glow.emit({ x: p.x + Math.cos(a) * spread * Math.random(), y: p.y + Math.random() * 1.3, z: p.z + Math.sin(a) * spread * Math.random(), vx: Math.cos(a) * 0.4, vy: 0.7 + Math.random() * 1.6, vz: Math.sin(a) * 0.4, life: 0.8 + Math.random() * 1.2, size: 0.02 + Math.random() * 0.035, color, drag: 0.6 });
      this.glow.boost(3);
    }
  }

  dispose() {
    this.glow.dispose();
    this.soft.dispose();
  }
}

/** Пламя: билборды с анимированным шумом. Одна инстанс-сетка на все костры уровня */
export class Flames {
  readonly mesh: THREE.InstancedMesh;
  constructor(list: { x: number; y: number; z: number; size: number }[]) {
    const g = new THREE.PlaneGeometry(1, 1.7, 1, 1);
    g.translate(0, 0.72, 0);
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { ...air },
      vertexShader: `varying vec2 vUv; varying float vS; varying vec3 vWPos; void main(){ vUv=uv; vec4 o=modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.); float s=length(instanceMatrix[0].xyz); vS=o.x*3.1+o.z*1.7;
        vec3 r=normalize(vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0])); r.y=0.; r=normalize(r); vec3 w=o.xyz+r*position.x*s+vec3(0.,1.,0.)*position.y*s; vWPos=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `precision highp float; varying vec2 vUv; varying float vS; varying vec3 vWPos; uniform float uTime; ${FOG_PARS} ${GLSL_NOISE}
        void main(){ vec2 p=vec2(vUv.x*2.-1.,vUv.y); float t=uTime*1.7+vS; float n=fbm3(vec3(p.x*1.7,p.y*2.1-t*1.5,vS+t*.35)); float n2=fbm3(vec3(p.x*4.,p.y*4.6-t*2.9,vS));
          p.x+=(n-.5)*.9*p.y; float w=mix(.52,.04,pow(p.y,.75)); float b=smoothstep(w,w*.12,abs(p.x)); float f=b*smoothstep(0.,.07,p.y)*smoothstep(1.,.1,p.y+(n2-.45)*1.1);
          vec3 c=mix(vec3(1.,.13,.02),vec3(1.,.5,.1),smoothstep(.05,.5,f)); c=mix(c,vec3(1.,.88,.5),smoothstep(.45,.95,f)); vec3 fc; float fg=fogAmount(vWPos,fc); gl_FragColor=vec4(c*f*3.4*(1.-fg),1.); }`,
    });
    this.mesh = new THREE.InstancedMesh(g, m, Math.max(1, list.length));
    this.mesh.count = list.length;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    const mt = new THREE.Matrix4();
    list.forEach((f, i) => this.mesh.setMatrixAt(i, mt.makeScale(f.size, f.size, f.size).setPosition(f.x, f.y, f.z)));
  }

  dispose() {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}

/** След от клинка: лента между двумя точками оружия */
export class Trail {
  readonly mesh: THREE.Mesh;
  private pos: Float32Array;
  private al: Float32Array;
  private geo = new THREE.BufferGeometry();
  private pts: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = [];
  private static N = 18;
  /** клинок сейчас режет воздух */
  active = false;

  constructor(color: THREE.ColorRepresentation = 0xfff2d8) {
    const N = Trail.N;
    this.pos = new Float32Array(N * 6);
    this.al = new Float32Array(N * 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('aA', new THREE.BufferAttribute(this.al, 1).setUsage(THREE.DynamicDrawUsage));
    const idx: number[] = [];
    for (let i = 0; i < N - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(color) } },
      vertexShader: 'attribute float aA; varying float v; void main(){ v=aA; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; varying float v; void main(){ gl_FragColor=vec4(c*v*.55,1.); }',
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 7;
  }

  push(a: THREE.Vector3, b: THREE.Vector3) {
    this.pts.unshift({ a: a.clone(), b: b.clone(), t: 0 });
    if (this.pts.length > Trail.N) this.pts.pop();
  }

  update(dt: number) {
    for (const p of this.pts) p.t += dt;
    while (this.pts.length && this.pts[this.pts.length - 1].t > 0.16) this.pts.pop();
    this.mesh.visible = this.pts.length > 1;
    if (!this.mesh.visible) return;
    for (let i = 0; i < Trail.N; i++) {
      const p = this.pts[Math.min(i, this.pts.length - 1)];
      p.a.toArray(this.pos, i * 6);
      p.b.toArray(this.pos, i * 6 + 3);
      const k = i < this.pts.length ? Math.max(0, 1 - p.t / 0.16) : 0;
      this.al[i * 2] = k * 0.12;
      this.al[i * 2 + 1] = k;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.aA.needsUpdate = true;
  }

  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
