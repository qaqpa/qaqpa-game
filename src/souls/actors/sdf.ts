// «Скульптор»: собирает тело из плавно слитых объёмов (SDF) и превращает их в сетку (surface nets)
// с весами скиннинга. Так получаются органичные фигуры и складки ткани без файлов-моделей.
import * as THREE from 'three';
import { SEGMENT } from './rig';

export type V3 = [number, number, number];

export interface Prim {
  /** конус с круглыми концами: точки a и b, радиусы ra и rb; sz — сплющивание по глубине */
  a: V3; b?: V3; ra: number; rb?: number;
  /** вместо конуса — эллипсоид с радиусами */
  r?: V3;
  sz?: number;
  /** вычесть этот объём */
  cut?: boolean;
  /** своя плавность слияния */
  k?: number;
}

export interface LayerSpec {
  prims: Prim[];
  /** плавность слияния объёмов, м */
  k?: number;
  /** размер ячейки сетки, м */
  cell: number;
  /** добавочная форма (складки): вернуть смещение поверхности наружу */
  bump?: (x: number, y: number, z: number) => number;
  /** обрезка по высоте */
  yMin?: number;
  yMax?: number;
  /** какие кости двигают слой */
  bones: number[];
  /** свои веса: вернуть [кость, вес, ...] */
  weight?: (x: number, y: number, z: number) => number[] | null;
}

interface P { ax: number; ay: number; az: number; dx: number; dy: number; dz: number; l2: number; ra: number; rb: number; r: V3 | null; sz: number; cut: boolean; k: number }

function evalPrim(p: P, x: number, y: number, z: number) {
  if (p.r) {
    const ex = (x - p.ax) / p.r[0], ey = (y - p.ay) / p.r[1], ez = (z - p.az) / p.r[2];
    const k0 = Math.sqrt(ex * ex + ey * ey + ez * ez);
    const gx = ex / p.r[0], gy = ey / p.r[1], gz = ez / p.r[2];
    const k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
    return k1 < 1e-6 ? -Math.min(p.r[0], p.r[1], p.r[2]) : (k0 * (k0 - 1)) / k1;
  }
  const zz = p.az + (z - p.az) / p.sz;
  const px = x - p.ax, py = y - p.ay, pz = zz - p.az;
  let t = p.l2 > 0 ? (px * p.dx + py * p.dy + pz * p.dz) / p.l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = px - p.dx * t, qy = py - p.dy * t, qz = pz - p.dz * t;
  return (Math.sqrt(qx * qx + qy * qy + qz * qz) - (p.ra + (p.rb - p.ra) * t)) * Math.min(1, p.sz * 1.15);
}

export function sculpt(spec: LayerSpec): THREE.BufferGeometry {
  const kDef = spec.k ?? 0.02;
  const prims: P[] = spec.prims.map((p) => {
    const b = p.b ?? p.a;
    const dx = b[0] - p.a[0], dy = b[1] - p.a[1], dz = b[2] - p.a[2];
    return { ax: p.a[0], ay: p.a[1], az: p.a[2], dx, dy, dz, l2: dx * dx + dy * dy + dz * dz, ra: p.ra, rb: p.rb ?? p.ra, r: p.r ?? null, sz: p.sz ?? 1, cut: !!p.cut, k: p.k ?? kDef };
  });
  const f = (x: number, y: number, z: number) => {
    let d = 1e3;
    for (const p of prims) {
      const e = evalPrim(p, x, y, z);
      if (p.cut) {
        // плавное вычитание
        const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (d + e)) / p.k));
        d = d + (-e - d) * h + p.k * h * (1 - h);
      } else {
        const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (e - d)) / p.k));
        d = e + (d - e) * h - p.k * h * (1 - h);
      }
    }
    if (spec.bump && d < 0.06 && d > -0.06) d -= spec.bump(x, y, z);
    if (spec.yMin !== undefined) d = Math.max(d, spec.yMin - y);
    if (spec.yMax !== undefined) d = Math.max(d, y - spec.yMax);
    return d;
  };
  // границы
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (const p of spec.prims) {
    if (p.cut) continue;
    for (const [q, r] of [[p.a, p.ra], [p.b ?? p.a, p.rb ?? p.ra]] as [V3, number][])
      for (let i = 0; i < 3; i++) {
        const e = p.r ? p.r[i] : r;
        lo[i] = Math.min(lo[i], q[i] - e);
        hi[i] = Math.max(hi[i], q[i] + e);
      }
  }
  if (spec.yMin !== undefined) lo[1] = Math.max(lo[1], spec.yMin);
  if (spec.yMax !== undefined) hi[1] = Math.min(hi[1], spec.yMax);
  const c = spec.cell, pad = c * 2 + kDef * 0.5 + (spec.bump ? 0.02 : 0);
  const n = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + pad * 2) / c) + 1);
  const o = lo.map((x) => x - pad);
  const [nx, ny, nz] = n;
  const val = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  // Сначала грубый проход: если поверхность далеко, соседние ячейки можно не считать
  const step = 3;
  val.fill(1);
  for (let k = 0; k < nz; k += step)
    for (let j = 0; j < ny; j += step)
      for (let i = 0; i < nx; i += step) {
        const d = f(o[0] + (i + 1) * c, o[1] + (j + 1) * c, o[2] + (k + 1) * c);
        const near = Math.abs(d) < c * step * 1.5 + 0.02;
        for (let kk = k; kk < Math.min(nz, k + step); kk++)
          for (let jj = j; jj < Math.min(ny, j + step); jj++)
            for (let ii = i; ii < Math.min(nx, i + step); ii++) val[id(ii, jj, kk)] = near ? f(o[0] + ii * c, o[1] + jj * c, o[2] + kk * c) : d;
      }

  const vert = new Int32Array(nx * ny * nz).fill(-1);
  const pos: number[] = [], idx: number[] = [];
  const E = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]];
  const g = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let mask = 0;
        for (let q = 0; q < 8; q++) {
          g[q] = val[id(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))];
          if (g[q] < 0) mask |= 1 << q;
        }
        if (mask === 0 || mask === 255) continue;
        let x = 0, y = 0, z = 0, m = 0;
        for (const [a, b] of E) {
          if ((g[a] < 0) === (g[b] < 0)) continue;
          const t = g[a] / (g[a] - g[b]);
          x += (a & 1) + ((b & 1) - (a & 1)) * t;
          y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          z += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          m++;
        }
        vert[id(i, j, k)] = pos.length / 3;
        pos.push(o[0] + (i + x / m) * c, o[1] + (j + y / m) * c, o[2] + (k + z / m) * c);
      }
  const quad = (a: number, b: number, cc: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || cc < 0 || d < 0) return;
    if (flip) idx.push(a, cc, b, b, cc, d);
    else idx.push(a, b, cc, b, d, cc);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const s = val[id(i, j, k)] < 0;
        if (s !== val[id(i + 1, j, k)] < 0) quad(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j - 1, k)], vert[id(i, j, k)], !s);
        if (s !== val[id(i, j + 1, k)] < 0) quad(vert[id(i - 1, j, k - 1)], vert[id(i, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], s);
        if (s !== val[id(i, j, k + 1)] < 0) quad(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i - 1, j, k)], vert[id(i, j, k)], !s);
      }

  const count = pos.length / 3;
  const nor = new Float32Array(count * 3), si = new Uint16Array(count * 4), sw = new Float32Array(count * 4);
  const e = c * 0.5;
  for (let i = 0; i < count; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2];
    let a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), cc = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(a, b, cc) || 1;
    a /= l; b /= l; cc /= l;
    nor.set([a, b, cc], i * 3);
    weigh(spec, x, y, z, si, sw, i * 4);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  geo.setIndex(idx);
  return geo;
}

function weigh(spec: LayerSpec, x: number, y: number, z: number, si: Uint16Array, sw: Float32Array, at: number) {
  let list = spec.weight?.(x, y, z) ?? null;
  if (!list) {
    list = [];
    for (const b of spec.bones) {
      const [p, q] = SEGMENT[b];
      const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, l2 = dx * dx + dy * dy + dz * dz;
      let t = ((x - p.x) * dx + (y - p.y) * dy + (z - p.z) * dz) / l2;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - p.x - dx * t, y - p.y - dy * t, z - p.z - dz * t);
      list.push(b, 1 / Math.pow(d + 0.012, 5));
    }
  }
  const pairs: [number, number][] = [];
  for (let i = 0; i < list.length; i += 2) if (list[i + 1] > 0) pairs.push([list[i], list[i + 1]]);
  pairs.sort((a, b) => b[1] - a[1]);
  const top = pairs.slice(0, 4), sum = top.reduce((s, p) => s + p[1], 0) || 1;
  top.forEach(([b, w], i) => {
    si[at + i] = b;
    sw[at + i] = w / sum;
  });
}
