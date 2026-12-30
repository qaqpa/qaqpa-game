// Уровень: рельеф, коридоры для ходьбы, столкновения, огонь и свет, сборка статичной геометрии.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { air } from '../engine/atmosphere';
import type { Materials } from '../engine/materials';
import type { OrnamentId } from '../engine/textures';
import { clamp, rng, smooth } from '../engine/noise';
import { Flames, type Particles } from '../engine/particles';
import type { Grade } from '../engine/post';
import type { Quality } from '../engine/quality';
import { Rain } from '../engine/rain';
import { Sky, type SkyLook } from '../engine/sky';
import { rod } from '../actors/gear';
import type { KitId } from '../actors/looks';
import { rock } from './shapes';
import { Grass, type GrassLook } from './foliage';

/** Точка коридора: x, z, радиус, высота */
export type PathPoint = [x: number, z: number, r: number, y?: number];

export interface Look {
  sky: SkyLook;
  sunDir: [number, number, number];
  sun: { color: number; power: number };
  /** заполняющий свет «с неба» */
  env: number;
  hemi: { sky: number; ground: number; power: number };
  fogColor: number;
  fogSun: number;
  /** плотность у земли, спад по высоте, высота, дымка */
  fog: [number, number, number, number];
  wind: [number, number];
  grade: Grade;
  weather: 'embers' | 'dust' | 'snow' | 'leaves' | 'rain' | 'petals';
}

export type EnemyType = 'sword' | 'spear' | 'archer' | 'heavy';
export interface Spawn {
  kit: KitId;
  type: EnemyType;
  x: number;
  z: number;
  yaw?: number;
  /** элитный: крепче и бьёт сильнее, не воскресает у костра */
  elite?: boolean;
}

export interface LevelDef {
  id: string;
  /** облик героя в этой главе (по умолчанию — сарбаз) */
  hero?: KitId;
  /** узор на тканях (по умолчанию — қошқар мүйіз) */
  style?: OrnamentId;
  look: Look;
  bounds: [x0: number, z0: number, x1: number, z1: number];
  paths: PathPoint[][];
  /** стены вплотную к коридору: камера не выходит за него */
  walled: boolean;
  /** рельеф: d — расстояние за край коридора (<0 внутри), y — высота тропы */
  height: (x: number, z: number, d: number, y: number) => number;
  /** веса поверхностей [основа, тропа, скала] */
  mix: (x: number, z: number, d: number) => [number, number, number];
  ground: { surfaces: ['ground' | 'grass' | 'path' | 'rock' | 'brick' | 'plaster' | 'snow', 'path' | 'ground' | 'stone', 'rock']; tints: [number, number, number]; wet: number };
  grass?: GrassLook & { where: (x: number, z: number, d: number) => number };
  start: [x: number, z: number, yaw: number];
  campfires: { id: string; x: number; z: number }[];
  pages: { id: string; x: number; z: number }[];
  spawns: Spawn[];
  boss?: { x: number; z: number; r: number; gate: { x: number; z: number; yaw: number; w: number; h: number } };
  build: (l: Level) => void;
}

type Collider = { x: number; z: number; r: number; hx: number; hz: number; s: number; c: number; top: number; off?: boolean };
interface Fire { x: number; y: number; z: number; size: number; power: number; color: number }

const CELL = 0.5;
const CHUNK = 36;

export class Level {
  readonly root = new THREE.Group();
  readonly colliders: Collider[] = [];
  readonly fires: Fire[] = [];
  readonly smokes: { x: number; y: number; z: number; size: number }[] = [];
  readonly campfires: { id: string; pos: THREE.Vector3 }[] = [];
  /** прочие интерактивные метки (НПС, врата) */
  readonly marks: { id: string; pos: THREE.Vector3 }[] = [];
  readonly sky: Sky;
  readonly rand = rng(77);
  private W: number;
  private H: number;
  private hgt: Float32Array;
  private dst: Float32Array;
  private buckets = new Map<string, { mat: THREE.Material; list: THREE.BufferGeometry[]; shadow: boolean }>();
  private owned: { dispose(): void }[] = [];
  private flames!: Flames;
  private lights: THREE.PointLight[] = [];
  private far: { mesh: THREE.InstancedMesh; at: THREE.Vector3; r: number; max: number; shadow: boolean }[] = [];
  private near: Fire[] = [];
  private sortT = 0;
  private gateCollider: Collider | null = null;
  private veil: THREE.Mesh | null = null;
  private emitT = 0;
  private updaters: ((dt: number, t: number) => void)[] = [];

  constructor(readonly def: LevelDef, readonly m: Materials, readonly q: Quality, renderer: THREE.WebGLRenderer, scene: THREE.Scene) {
    const L = def.look;
    m.setStyle(def.style ?? 'steppe');
    air.uSunDir.value.set(...L.sunDir).normalize();
    air.uFogColor.value.set(L.fogColor);
    air.uFogSun.value.set(L.fogSun);
    air.uFog.value.set(...L.fog);
    air.uWind.value.set(L.wind[0], 0, L.wind[1]);
    this.sky = new Sky(L.sky);
    this.root.add(this.sky.mesh);
    const env = this.sky.environment(renderer);
    this.owned.push(env, this.sky);
    scene.environment = env.texture;
    scene.environmentIntensity = L.env;

    // карта высот и расстояний до коридора
    const [x0, z0, x1, z1] = def.bounds;
    this.W = Math.ceil((x1 - x0) / CELL) + 1;
    this.H = Math.ceil((z1 - z0) / CELL) + 1;
    this.hgt = new Float32Array(this.W * this.H);
    this.dst = new Float32Array(this.W * this.H);
    for (let j = 0; j < this.H; j++)
      for (let i = 0; i < this.W; i++) {
        const x = x0 + i * CELL, z = z0 + j * CELL, w = this.walk(x, z);
        this.dst[j * this.W + i] = w.d;
        this.hgt[j * this.W + i] = def.height(x, z, w.d, w.y);
      }
    this.soften();
    this.terrain();
    if (def.grass) this.grass(def.grass);
    if (L.weather === 'rain') {
      const rain = new Rain(Math.round(2600 * this.q.density), 0xb8c8d8);
      this.owned.push(rain);
      this.root.add(rain.mesh);
    }
    for (const c of def.campfires) this.campfire(c.id, c.x, c.z);
    def.build(this);
    if (def.boss) this.fogGate(def.boss.gate);
    this.finish();
    scene.add(this.root);
  }

  /** Сгладить крутые склоны за коридором: без этого гребни выходят «пилой» (сетка рельефа крупная) */
  private soften() {
    const { W, H, dst } = this;
    for (let it = 0; it < 3; it++) {
      const a = this.hgt.slice();
      for (let j = 1; j < H - 1; j++)
        for (let i = 1; i < W - 1; i++) {
          const k = j * W + i, w = smooth(0.3, 3, dst[k]);
          if (w > 0) this.hgt[k] += ((a[k - 1] + a[k + 1] + a[k - W] + a[k + W]) * 0.17 + (a[k - W - 1] + a[k - W + 1] + a[k + W - 1] + a[k + W + 1]) * 0.08 - a[k]) * w;
        }
    }
  }

  // ───────── рельеф и ходьба ─────────
  private walk(x: number, z: number) {
    let best = 1e9, ys = 0, ws = 0;
    for (const p of this.def.paths)
      for (let i = 0; i < p.length - 1; i++) {
        const a = p[i], b = p[i + 1];
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1);
        const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - (a[2] + (b[2] - a[2]) * t);
        const y = (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * t;
        const w = Math.exp(-Math.max(d, -6) * 1.1);
        ys += y * w;
        ws += w;
        if (d < best) best = d;
      }
    return { d: best, y: ws > 0 ? ys / ws : 0 };
  }

  private grid(a: Float32Array, x: number, z: number) {
    const b = this.def.bounds;
    const fx = clamp((x - b[0]) / CELL, 0, this.W - 1.001), fz = clamp((z - b[1]) / CELL, 0, this.H - 1.001);
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, k = j * this.W + i;
    return (a[k] * (1 - u) + a[k + 1] * u) * (1 - v) + (a[k + this.W] * (1 - u) + a[k + this.W + 1] * u) * v;
  }

  heightAt(x: number, z: number) {
    return this.grid(this.hgt, x, z);
  }

  /** Расстояние за край коридора: отрицательное — внутри */
  edge(x: number, z: number) {
    return this.grid(this.dst, x, z);
  }

  /** Вытолкнуть круг из стен и предметов */
  resolve(p: THREE.Vector3, r: number) {
    for (let it = 0; it < 2; it++) {
      const d = this.edge(p.x, p.z);
      if (d > -r) {
        const e = 0.6;
        let gx = this.edge(p.x + e, p.z) - this.edge(p.x - e, p.z), gz = this.edge(p.x, p.z + e) - this.edge(p.x, p.z - e);
        const l = Math.hypot(gx, gz) || 1;
        gx /= l;
        gz /= l;
        p.x -= gx * (d + r);
        p.z -= gz * (d + r);
      }
      for (const c of this.colliders) {
        if (c.off) continue;
        const dx = p.x - c.x, dz = p.z - c.z;
        if (c.r > 0) {
          const l = Math.hypot(dx, dz), m = c.r + r;
          if (l < m && l > 1e-4) {
            p.x += (dx / l) * (m - l);
            p.z += (dz / l) * (m - l);
          }
        } else {
          const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
          const ox = c.hx + r - Math.abs(lx), oz = c.hz + r - Math.abs(lz);
          if (ox > 0 && oz > 0) {
            let mx = 0, mz = 0;
            if (ox < oz) mx = ox * Math.sign(lx || 1);
            else mz = oz * Math.sign(lz || 1);
            p.x += mx * c.c + mz * c.s;
            p.z += -mx * c.s + mz * c.c;
          }
        }
      }
    }
  }

  /** Доля пути from→to (0..1), на которой камера ещё не упирается в стену или землю */
  cameraFree(from: THREE.Vector3, to: THREE.Vector3) {
    const n = 18;
    for (let i = 3; i <= n; i++) {
      const t = i / n;
      const x = from.x + (to.x - from.x) * t, y = from.y + (to.y - from.y) * t, z = from.z + (to.z - from.z) * t;
      if (y < this.heightAt(x, z) + 0.3 || (this.def.walled && this.edge(x, z) > 0.25) || this.solid(x, y, z, 0.18)) return Math.max(0.16, (i - 1) / n);
    }
    return 1;
  }

  private solid(x: number, y: number, z: number, pad: number) {
    for (const c of this.colliders) {
      if (c.off || y > c.top) continue;
      const dx = x - c.x, dz = z - c.z;
      if (c.r > 0 ? dx * dx + dz * dz < (c.r + pad) ** 2 : Math.abs(dx * c.c - dz * c.s) < c.hx + pad && Math.abs(dx * c.s + dz * c.c) < c.hz + pad) return true;
    }
    return false;
  }

  /** Видна ли точка b из a (для лучников и захвата цели) */
  sees(a: THREE.Vector3, b: THREE.Vector3) {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 0.8);
    for (let i = 1; i < n; i++) {
      const t = i / n, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t + 1.3;
      if (this.edge(x, z) > 0.6 && (this.def.walled || y < this.heightAt(x, z))) return false;
      if (this.solid(x, y, z, 0)) return false;
    }
    return true;
  }

  private terrain() {
    const { def } = this;
    const [x0, z0, x1, z1] = def.bounds;
    const mat = this.m.terrain(...def.ground.surfaces, def.ground.tints, def.ground.wet);
    this.owned.push(mat);
    const STEP = 1;
    const n = (x: number, z: number, out: THREE.Vector3) => out.set(this.heightAt(x - 0.6, z) - this.heightAt(x + 0.6, z), 1.2, this.heightAt(x, z - 0.6) - this.heightAt(x, z + 0.6)).normalize();
    const v = new THREE.Vector3();
    for (let cz = z0; cz < z1; cz += CHUNK)
      for (let cx = x0; cx < x1; cx += CHUNK) {
        const nx = Math.round(Math.min(CHUNK, x1 - cx) / STEP), nz = Math.round(Math.min(CHUNK, z1 - cz) / STEP);
        const pos = new Float32Array((nx + 1) * (nz + 1) * 3), nor = new Float32Array(pos.length), mix = new Float32Array(pos.length), idx: number[] = [];
        for (let j = 0; j <= nz; j++)
          for (let i = 0; i <= nx; i++) {
            const x = cx + i * STEP, z = cz + j * STEP, k = (j * (nx + 1) + i) * 3;
            pos.set([x, this.heightAt(x, z), z], k);
            n(x, z, v).toArray(nor, k);
            mix.set(def.mix(x, z, this.edge(x, z)), k);
            if (i < nx && j < nz) {
              const a = j * (nx + 1) + i;
              idx.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
            }
          }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
        g.setAttribute('aMix', new THREE.BufferAttribute(mix, 3));
        g.setIndex(idx);
        const mesh = new THREE.Mesh(g, mat);
        mesh.receiveShadow = true;
        mesh.castShadow = !def.walled;
        this.owned.push(g);
        this.root.add(mesh);
      }
  }

  private grass(o: NonNullable<LevelDef['grass']>) {
    const [x0, z0] = this.def.bounds;
    const data = new Float32Array(this.W * this.H * 4);
    for (let j = 0; j < this.H; j++)
      for (let i = 0; i < this.W; i++) {
        const k = j * this.W + i, x = x0 + i * CELL, z = z0 + j * CELL;
        data[k * 4] = this.hgt[k];
        data[k * 4 + 1] = o.where(x, z, this.dst[k]);
      }
    const tex = new THREE.DataTexture(data, this.W, this.H, THREE.RGBAFormat, THREE.FloatType);
    tex.needsUpdate = true;
    const g = new Grass(o, this.q.density, tex, new THREE.Vector4(x0 - CELL / 2, z0 - CELL / 2, this.W * CELL, this.H * CELL));
    this.owned.push(tex, g.mesh.geometry, g.mesh.material as THREE.Material);
    this.root.add(g.mesh);
  }

  // ───────── сборка декораций ─────────
  /** Поставить предмет на землю. Геометрия вливается в общие сетки — мало вызовов отрисовки */
  add(g: THREE.BufferGeometry, mat: THREE.Material, x: number, z: number, o: { y?: number; ry?: number; rx?: number; rz?: number; s?: number | [number, number, number]; shadow?: boolean } = {}) {
    const s = o.s ?? 1;
    const mt = new THREE.Matrix4().compose(
      new THREE.Vector3(x, (o.y ?? 0) + this.heightAt(x, z), z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')),
      typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s),
    );
    const key = `${mat.uuid}|${Math.floor(x / CHUNK)}|${Math.floor(z / CHUNK)}|${o.shadow !== false}`;
    let b = this.buckets.get(key);
    if (!b) this.buckets.set(key, (b = { mat, list: [], shadow: o.shadow !== false }));
    const c = g.index ? g.toNonIndexed() : g.clone();
    for (const n of Object.keys(c.attributes)) if (n !== 'position' && n !== 'normal' && !(n === 'uv' && mat.userData.uv)) c.deleteAttribute(n);
    b.list.push(c.applyMatrix4(mt));
  }

  /** отладка: сколько треугольников дали россыпи */
  readonly stats: string[] = [];

  /** Много копий одного предмета */
  scatter(g: THREE.BufferGeometry, mat: THREE.Material, items: { x: number; z: number; y?: number; ry?: number; rx?: number; rz?: number; s?: number | [number, number, number] }[], shadow = true) {
    this.stats.push(`${(g.index ? g.index.count : g.attributes.position.count) / 3}×${items.length}`);
    g.computeBoundingSphere();
    const size = g.boundingSphere!.radius;
    // делим по участкам, чтобы невидимое отсекалось
    const cells = new Map<string, typeof items>();
    for (const i of items) {
      const k = `${Math.floor(i.x / 60)}|${Math.floor(i.z / 60)}`;
      (cells.get(k) ?? cells.set(k, []).get(k)!).push(i);
    }
    const mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), p = new THREE.Vector3(), sc = new THREE.Vector3();
    cells.forEach((list) => {
      const im = new THREE.InstancedMesh(g, mat, list.length);
      list.forEach((o, i) => {
        const s = o.s ?? 1;
        q.setFromEuler(e.set(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0));
        im.setMatrixAt(i, mt.compose(p.set(o.x, this.heightAt(o.x, o.z) + (o.y ?? 0), o.z), q, typeof s === 'number' ? sc.setScalar(s) : sc.set(...s)));
      });
      im.computeBoundingSphere();
      // мелочь вдали не рисуется: дальность зависит от размера предмета
      const big = list.reduce((m, o) => Math.max(m, typeof o.s === 'object' ? Math.max(...o.s) : (o.s ?? 1)), 0) * size;
      this.far.push({ mesh: im, at: im.boundingSphere!.center.clone(), r: im.boundingSphere!.radius, max: big * (this.q.id === 'high' ? 95 : this.q.id === 'mid' ? 70 : 48), shadow });
      im.castShadow = shadow;
      im.receiveShadow = true;
      this.owned.push(im);
      this.root.add(im);
    });
    this.owned.push(g);
  }

  circle(x: number, z: number, r: number, top = 3) {
    this.colliders.push({ x, z, r, hx: 0, hz: 0, s: 0, c: 1, top: this.heightAt(x, z) + top });
  }

  box(x: number, z: number, hx: number, hz: number, yaw: number, top = 4): Collider {
    const c: Collider = { x, z, r: 0, hx, hz, s: Math.sin(yaw), c: Math.cos(yaw), top: this.heightAt(x, z) + top };
    this.colliders.push(c);
    return c;
  }

  fire(x: number, y: number, z: number, size: number, power = 1, color = 0xff8a3a) {
    this.fires.push({ x, y: this.heightAt(x, z) + y, z, size, power, color });
  }

  onUpdate(f: (dt: number, t: number) => void) {
    this.updaters.push(f);
  }

  own(d: { dispose(): void }) {
    this.owned.push(d);
  }

  /** Костёр шежіре: камни, поленья, казан на треноге */
  private campfire(id: string, x: number, z: number) {
    const stone = this.m.world({ surface: 'rock', scale: 1.4 }), wood = this.m.plain(0x2a1a10, 0.95), iron = this.m.plain(0x26262a, 0.5, 0.8);
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      this.add(rock(i % 4, 0, 1), stone, x + Math.sin(a) * 0.72, z + Math.cos(a) * 0.72, { s: 0.17 + (i % 3) * 0.03, ry: i });
    }
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      this.add(rod([Math.sin(a) * 0.55, 0.02, Math.cos(a) * 0.55], [Math.sin(a + 0.3) * 0.06, 0.34, Math.cos(a + 0.3) * 0.06], 0.055, 0.05, 7), wood, x, z);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * 2.094 + 0.5;
      this.add(rod([Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95], [0, 1.95, 0], 0.03, 0.025, 6), wood, x, z);
    }
    this.add(new THREE.SphereGeometry(0.27, 18, 10, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58).translate(0, 1.12, 0), iron, x, z);
    this.add(new THREE.TorusGeometry(0.262, 0.018, 6, 22).rotateX(Math.PI / 2).translate(0, 1.18, 0), iron, x, z);
    this.add(rod([0, 1.2, 0], [0, 1.95, 0], 0.006, 0.006, 4), iron, x, z);
    this.fire(x, 0.1, z, 0.95, 1.5);
    this.circle(x, z, 0.72, 1);
    this.campfires.push({ id, pos: new THREE.Vector3(x, this.heightAt(x, z), z) });
  }

  /** Завеса перед боссом */
  private fogGate(g: NonNullable<LevelDef['boss']>['gate']) {
    this.gateCollider = this.box(g.x, g.z, g.w / 2, 0.5, g.yaw, g.h);
    this.veil = this.makeVeil(g.x, g.z, g.yaw, g.w, g.h, new THREE.Color(this.def.look.fogSun).lerp(new THREE.Color(0xfff0d0), 0.35).multiplyScalar(0.6 / this.def.look.grade.exposure));
  }

  makeVeil(x: number, z: number, yaw: number, w: number, h: number, color: THREE.ColorRepresentation): THREE.Mesh {
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.NormalBlending, uniforms: { ...air, c: { value: new THREE.Color(color) }, k: { value: 1 } },
      // издалека завеса тает, вблизи — плотная стена тумана
      vertexShader: 'varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.); vD=smoothstep(75.,24.,-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `precision highp float; varying vec2 vUv; varying float vD; uniform vec3 c; uniform float uTime,k; float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
        float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); } float fb(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+3.; a*=.5; } return s; }
        void main(){ vec2 p=vUv*vec2(3.,4.); float t=uTime*.22; float q=fb(p+vec2(t*.4,-t)); float f=fb(p*1.3+q*2.4+vec2(-t*.6,-t*1.4)); float e=smoothstep(0.,.14,vUv.x)*smoothstep(1.,.86,vUv.x)*smoothstep(1.,.78,vUv.y); float a=clamp(f*1.7-.12,0.,1.)*e*k; gl_FragColor=vec4(c*(.45+f*1.35),a*.94*vD); }`,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), mat);
    mesh.position.set(x, this.heightAt(x, z), z);
    mesh.rotation.y = yaw;
    mesh.renderOrder = 3;
    this.owned.push(mat, mesh.geometry);
    this.root.add(mesh);
    return mesh;
  }

  /** Завеса стоит (true) или исчезла */
  setGate(on: boolean) {
    if (this.gateCollider) this.gateCollider.off = !on;
    if (this.veil) this.veil.visible = on;
  }

  private finish() {
    this.buckets.forEach((b) => {
      const g = mergeGeometries(b.list)!;
      b.list.forEach((x) => x.dispose());
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.castShadow = b.shadow;
      mesh.receiveShadow = true;
      this.owned.push(g);
      this.root.add(mesh);
    });
    this.buckets.clear();
    this.flames = new Flames(this.fires);
    this.owned.push(this.flames);
    this.root.add(this.flames.mesh);
    for (let i = 0; i < this.q.lights; i++) {
      const p = new THREE.PointLight(0xff8a3a, 0, 17, 1.7);
      this.lights.push(p);
      this.root.add(p);
    }
    // статике не нужен пересчёт матриц каждый кадр
    this.root.updateMatrixWorld(true);
    this.root.traverse((o) => {
      if (!(o instanceof THREE.PointLight)) o.matrixAutoUpdate = false;
    });
  }

  // ───────── каждый кадр ─────────
  update(dt: number, t: number, hero: THREE.Vector3, fx: Particles) {
    air.uHero.value.copy(hero);
    this.sky.mesh.position.set(0, 0, 0);
    // свет достаётся ближайшим кострам; список обновляем 5 раз в секунду, а не каждый кадр
    if ((this.sortT -= dt) <= 0) {
      this.sortT = 0.2;
      const rank = (f: Fire) => (f.x - hero.x) ** 2 + (f.z - hero.z) ** 2 - f.power * 30;
      this.near = [...this.fires].sort((a, b) => rank(a) - rank(b)).slice(0, this.lights.length);
      for (const f of this.far) {
        const d = f.at.distanceTo(hero) - f.r;
        f.mesh.visible = d < f.max;
        f.mesh.castShadow = f.shadow && d < 42;
      }
    }
    this.lights.forEach((l, i) => {
      const n = this.near[i];
      if (!n) {
        l.intensity = 0;
        return;
      }
      const fl = 0.82 + 0.13 * Math.sin(t * 11 + n.x * 3) + 0.09 * Math.sin(t * 23.7 + n.z) + 0.05 * Math.sin(t * 41);
      l.position.set(n.x, n.y + 0.75 * n.size, n.z);
      l.color.set(n.color);
      const fade = 1 - smooth(22 * 22, 34 * 34, (n.x - hero.x) ** 2 + (n.z - hero.z) ** 2);
      l.intensity = 26 * n.power * fl * fade;
    });
    this.emit(dt, t, hero, fx);
    for (const u of this.updaters) u(dt, t);
  }

  private emit(dt: number, t: number, hero: THREE.Vector3, fx: Particles) {
    this.emitT += dt;
    const step = 0.05 / Math.max(0.3, this.q.density);
    const R = Math.random;
    while (this.emitT > step) {
      this.emitT -= step;
      // искры и дым ближайших костров
      for (const f of this.fires) {
        const d = Math.hypot(f.x - hero.x, f.z - hero.z);
        if (d > 32 || R() > 0.28 * Math.min(1.4, f.size)) continue;
        fx.glow.emit({ x: f.x + (R() - 0.5) * 0.35 * f.size, y: f.y + 0.3 * f.size, z: f.z + (R() - 0.5) * 0.35 * f.size, vx: (R() - 0.5) * 0.7, vy: 1 + R() * 1.8, vz: (R() - 0.5) * 0.7, life: 0.8 + R() * 1.6, size: 0.022 + R() * 0.03, color: 0xff7a22, drag: 0.7 });
        fx.glow.boost(4);
      }
      for (const s of this.smokes) {
        if (Math.hypot(s.x - hero.x, s.z - hero.z) > 95 || R() > 0.075) continue;
        fx.soft.emit({ x: s.x + (R() - 0.5) * s.size, y: s.y, z: s.z + (R() - 0.5) * s.size, vy: 1.5 + R(), life: 6 + R() * 4, size: s.size * 1.3, grow: s.size * 0.5, color: 0x17120f, alpha: 0.42, drag: 0.35, shape: 1 });
      }
      const a = R() * 6.28, r = 3 + R() * 17, x = hero.x + Math.cos(a) * r, z = hero.z + Math.sin(a) * r;
      const w = this.def.look.weather;
      const wx = air.uWind.value.x, wz = air.uWind.value.z;
      if (w === 'embers') {
        fx.glow.emit({ x, y: hero.y + R() * 5, z, vx: wx * 0.8 + (R() - 0.5), vy: 0.3 + R() * 0.8, vz: wz * 0.8 + (R() - 0.5), life: 2.5 + R() * 2.5, size: 0.022 + R() * 0.022, color: 0xff6a1c, drag: 0.3 });
        fx.glow.boost(3.5);
        if (R() < 0.45) fx.soft.emit({ x, y: hero.y + 3 + R() * 3, z, vx: wx * 0.5, vy: -0.45, vz: wz * 0.5, life: 5, size: 0.035, color: 0x9a948c, alpha: 0.7, drag: 0.2, shape: 2 });
      } else if (w === 'snow') {
        fx.soft.emit({ x, y: hero.y + 2.5 + R() * 4, z, vx: wx * 1.1, vy: -0.9 - R() * 0.5, vz: wz * 1.1, life: 5, size: 0.03 + R() * 0.03, color: 0xdfe8f4, alpha: 0.8, drag: 0.15 });
      } else if (w === 'petals') {
        fx.soft.emit({ x, y: hero.y + 1.5 + R() * 4, z, vx: wx * 1.3 + (R() - 0.5), vy: -0.45, vz: wz * 1.3 + (R() - 0.5), life: 6, size: 0.04 + R() * 0.02, color: R() < 0.5 ? 0xf4c8d4 : 0xe89cb0, alpha: 0.9, drag: 0.15, shape: 2 });
      } else if (w === 'leaves') {
        if (R() < 0.6) fx.soft.emit({ x, y: hero.y + 0.6 + R() * 2.5, z, vx: wx * 3 + R(), vy: 0.2 + (R() - 0.5), vz: wz * 3, life: 3.5, size: 0.045, color: R() < 0.5 ? 0xc89a4a : 0x8a7034, alpha: 0.85, gravity: 0.25, drag: 0.2, shape: 2 });
        fx.glow.emit({ x, y: hero.y + 0.4 + R() * 3, z, vx: wx * 0.6, vy: 0.08, vz: wz * 0.6, life: 4, size: 0.016 + R() * 0.014, color: 0xffcf80, alpha: 0.7, drag: 0.1 });
        fx.glow.boost(1.6);
      }
      if (R() < 0.1) {
        // низкая дымка вокруг
        const c = this.def.look.fogColor;
        fx.soft.emit({ x, y: this.heightAt(x, z) + 0.4, z, vx: wx * 0.5, vz: wz * 0.5, life: 7, size: 3 + R() * 2.5, grow: 0.3, color: c, alpha: 0.1, drag: 0.1, shape: 1 });
      }
    }
    void t;
  }

  dispose() {
    this.root.removeFromParent();
    this.owned.forEach((o) => o.dispose());
    this.lights.forEach((l) => l.dispose());
  }
}
