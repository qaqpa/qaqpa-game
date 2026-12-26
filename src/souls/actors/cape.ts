// Плащ: ткань из точек и связей (Verlet). Крепится к плечам, не проваливается в спину и землю.
import * as THREE from 'three';
import { air } from '../engine/atmosphere';

const W = 7, H = 9;
const v = new THREE.Vector3();

export class Cape {
  readonly mesh: THREE.Mesh;
  private p = new Float32Array(W * H * 3);
  private q = new Float32Array(W * H * 3);
  private rest: { a: number; b: number; d: number }[] = [];
  private anchors: THREE.Vector3[] = [];
  private geo = new THREE.BufferGeometry();
  private ready = false;
  private len: number;

  constructor(mat: THREE.Material, bulk: number, private scale: number) {
    this.len = 1.02 * scale;
    // точки крепления — дугой по плечам, в координатах грудной кости
    for (let i = 0; i < W; i++) {
      const t = (i / (W - 1)) * 2 - 1;
      this.anchors.push(new THREE.Vector3(t * 0.225 * bulk / scale, 0.215 - Math.abs(t) * 0.035, -0.115 * bulk / scale + Math.abs(t) * Math.abs(t) * 0.07));
    }
    const bind = new Float32Array(W * H * 3), idx: number[] = [], uv: number[] = [];
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        uv.push(i / (W - 1), 1 - j / (H - 1));
        const flare = 1 + (j / (H - 1)) * 0.75;
        bind.set([this.anchors[i].x * flare, 1.45 - (j / (H - 1)) * 1.02, -0.15], (j * W + i) * 3);
        if (i < W - 1) this.link(i, j, i + 1, j, flare);
        if (j < H - 1) this.link(i, j, i, j + 1, 1);
        if (i < W - 1 && j < H - 1) {
          this.link(i, j, i + 1, j + 1, flare);
          const a = j * W + i;
          idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
        }
        if (j < H - 2) this.link(i, j, i, j + 2, 1);
      }
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(W * H * 3), 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    this.geo.setAttribute('aBind', new THREE.BufferAttribute(bind, 3));
    this.geo.setIndex(idx);
    // узор меха считается по исходной форме, а не по мировым координатам
    const m = mat.clone();
    const base = mat.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      base.call(mat, sh, r);
      sh.vertexShader = sh.vertexShader.replace('varying vec3 vBindN;', 'varying vec3 vBindN; attribute vec3 aBind;').replace('vBind = position;', 'vBind = aBind;');
    };
    m.customProgramCacheKey = () => `${mat.customProgramCacheKey()}:cape`;
    this.mesh = new THREE.Mesh(this.geo, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  private link(i: number, j: number, i2: number, j2: number, flare: number) {
    const A = this.anchors[i], C = this.anchors[i2];
    const dx = (A.x - C.x) * flare * this.scale, dy = ((j2 - j) / (H - 1)) * this.len, dz = (A.z - C.z) * this.scale;
    this.rest.push({ a: j * W + i, b: j2 * W + i2, d: Math.hypot(dx, dy, i === i2 ? 0 : dz) });
  }

  reset(chest: THREE.Matrix4) {
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        v.copy(this.anchors[i]);
        v.y -= (j / (H - 1)) * 1.0;
        v.z -= j * 0.012;
        v.applyMatrix4(chest).toArray(this.p, (j * W + i) * 3);
      }
    this.q.set(this.p);
    this.ready = true;
  }

  update(dt: number, chest: THREE.Matrix4, hips: THREE.Matrix4, ground: number) {
    if (!this.ready) this.reset(chest);
    const { p, q } = this;
    const steps = Math.min(3, Math.max(1, Math.ceil(dt / 0.0167)));
    const h = Math.min(dt / steps, 0.02);
    const t = air.uTime.value, w = air.uWind.value;
    // телепорт (сон у костра, смерть) — перекинуть плащ сразу
    v.copy(this.anchors[3]).applyMatrix4(chest);
    if (Math.hypot(v.x - p[9], v.y - p[10], v.z - p[11]) > 1.5) this.reset(chest);
    const cx = hips.elements, hx = cx[12], hy = cx[13], hz = cx[14];
    const c = chest.elements, sx = c[12], sy = c[13], sz = c[14];
    const R = 0.185 * this.scale, S = this.scale;
    for (let s = 0; s < steps; s++) {
      const gust = 0.55 + 0.45 * Math.sin(t * 1.7) * Math.sin(t * 0.73 + 1);
      for (let n = W; n < W * H; n++) {
        const k = n * 3;
        const fl = Math.sin(t * 5 + n * 1.3) * 0.7;
        const ax = w.x * (2.2 * gust + fl), az = w.z * (2.2 * gust + fl);
        for (let a = 0; a < 3; a++) {
          const cur = p[k + a];
          const acc = a === 0 ? ax : a === 1 ? -9.8 : az;
          p[k + a] = cur + (cur - q[k + a]) * 0.965 + acc * h * h;
          q[k + a] = cur;
        }
      }
      for (let it = 0; it < 4; it++) {
        for (let i = 0; i < W; i++) v.copy(this.anchors[i]).applyMatrix4(chest).toArray(p, i * 3);
        for (const r of this.rest) {
          const a = r.a * 3, b = r.b * 3;
          const dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2];
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
          const wa = r.a < W ? 0 : 1, wb = r.b < W ? 0 : 1;
          if (wa + wb === 0) continue;
          const f = (d - r.d) / d / (wa + wb);
          p[a] += dx * f * wa; p[a + 1] += dy * f * wa; p[a + 2] += dz * f * wa;
          p[b] -= dx * f * wb; p[b + 1] -= dy * f * wb; p[b + 2] -= dz * f * wb;
        }
        // тело — капсула от груди до колен
        const lx = hx + (hx - sx) * 1.2, ly = hy - 0.45 * S, lz = hz + (hz - sz) * 0.4;
        const ex = lx - sx, ey = ly - sy, ez = lz - sz, el = ex * ex + ey * ey + ez * ez;
        for (let n = W; n < W * H; n++) {
          const k = n * 3;
          const u = Math.max(0, Math.min(1, ((p[k] - sx) * ex + (p[k + 1] - sy) * ey + (p[k + 2] - sz) * ez) / el));
          const dx = p[k] - sx - ex * u, dy = p[k + 1] - sy - ey * u, dz = p[k + 2] - sz - ez * u;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4;
          const rr = R * (1 + u * 0.28);
          if (d < rr) {
            const f = (rr - d) / d;
            p[k] += dx * f; p[k + 1] += dy * f; p[k + 2] += dz * f;
          }
          if (p[k + 1] < ground + 0.04) p[k + 1] = ground + 0.04;
        }
      }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }

  dispose() {
    this.geo.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
