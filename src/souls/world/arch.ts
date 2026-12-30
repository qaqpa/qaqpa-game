// Постройки и предметы разных народов. Каждая функция возвращает части: геометрия + материал.
// Это обобщённые образы эпохи, а не копии конкретных памятников.
import * as THREE from 'three';
import type { Materials } from '../engine/materials';
import { rng } from '../engine/noise';
import { merge, rod } from '../actors/gear';
import type { Level } from './level';
import { archSlab, dome, tower, warp, wornBox } from './shapes';

type G = THREE.BufferGeometry;
export interface Part { g: G; m: THREE.Material }
/** Предмет: части и то, обо что можно удариться (круг или прямоугольник) */
export interface Prop { parts: Part[]; r?: number; box?: [number, number]; top?: number; fires?: [number, number, number, number][] }

const V2 = (x: number, y: number) => new THREE.Vector2(x, y);
const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

export function put(l: Level, p: Prop, x: number, z: number, ry = 0, o: { y?: number; s?: number; solid?: boolean; rz?: number } = {}) {
  const s = o.s ?? 1;
  // на склоне постройка садится по нижнему краю основания, чтобы не висеть в воздухе
  const w = (p.box ? Math.max(p.box[0], p.box[1]) : p.r ?? 0) * s, h0 = l.heightAt(x, z);
  const sink = w > 0.8 ? Math.max(-2.4, Math.min(0, ...[0, 1, 2, 3, 4, 5].map((i) => l.heightAt(x + Math.sin(i) * w, z + Math.cos(i) * w) - h0))) : 0;
  for (const q of p.parts) l.add(q.g, q.m, x, z, { ry, y: (o.y ?? 0) + sink, s, rz: o.rz });
  if (o.solid !== false) {
    if (p.r) l.circle(x, z, p.r * s, (p.top ?? 4) * s);
    if (p.box) l.box(x, z, p.box[0] * s, p.box[1] * s, ry, (p.top ?? 5) * s);
  }
  for (const [fx, fy, fz, size] of p.fires ?? []) l.fire(x + (Math.cos(ry) * fx + Math.sin(ry) * fz) * s, fy * s + (o.y ?? 0), z + (-Math.sin(ry) * fx + Math.cos(ry) * fz) * s, size * s, 0.9);
}

// ───────── общие ─────────
/** Черепичная крыша с загнутыми вверх углами (Япония, Корея) */
export function curvedRoof(w: number, d: number, h: number, lift = 0.5): G {
  const out: G[] = [], NU = 30, NV = 7, ridge = Math.max(0.2, (w - d) / 2);
  for (const side of [0, 1, 2, 3]) {
    const long = side % 2 === 0, half = (long ? w : d) / 2, depth = (long ? d : w) / 2, top = long ? ridge : 0.01, dir = side < 2 ? 1 : -1;
    const pos: number[] = [], idx: number[] = [];
    for (let j = 0; j <= NV; j++)
      for (let i = 0; i <= NU; i++) {
        const u = (i / NU) * 2 - 1, v = j / NV, e = half * (1 - v) + top * v, run = depth * (1 - v) + (long ? 0 : ridge) * v;
        const y = h * Math.pow(v, 1.45) + lift * Math.pow(Math.abs(u), 5) * (1 - v) ** 2 + 0.035 * Math.abs(Math.sin(u * half * 5.2)) * (1 - v * 0.6);
        if (long) pos.push(u * e * dir, y, run * dir);
        else pos.push(run * dir, y, -u * e * dir);
      }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
      const a = j * (NU + 1) + i;
      idx.push(a, a + 1, a + NU + 1, a + 1, a + NU + 2, a + NU + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    // изнанка
    const back = g.clone();
    back.setIndex([...idx].reverse());
    back.translate(0, -0.12, 0).computeVertexNormals();
    out.push(g, back);
  }
  out.push(rod([-ridge - 0.15, h + 0.06, 0], [ridge + 0.15, h + 0.06, 0], 0.13, 0.13, 8), box(0.18, 0.5, 0.2, -ridge - 0.1, h - 0.05), box(0.18, 0.5, 0.2, ridge + 0.1, h - 0.05));
  return merge(out);
}

/** Круглый шатёр с полосами */
export function pavilion(m: Materials, r: number, c: number, trim: number): Prop {
  const wall = new THREE.CylinderGeometry(r, r * 1.08, 1.9, 24, 1, true).translate(0, 0.95, 0);
  const roof = new THREE.LatheGeometry([V2(r * 1.07, 1.75), V2(r * 1.02, 1.95), V2(r * 0.55, 2.7), V2(r * 0.2, 3.5), V2(0.03, 4.1)], 24);
  return { parts: [{ g: wall, m: m.fabric(c, trim, [6, 1]) }, { g: roof, m: m.fabric(trim, c, [8, 1]) }, { g: merge([rod([0, 3.9, 0], [0, 4.7, 0], 0.03), new THREE.SphereGeometry(0.08, 8, 6).translate(0, 4.72, 0)]), m: m.plain(0xc09a48, 0.35, 1) }], r: r * 1.05, top: 3 };
}

/** Двускатная палатка */
export function tent(m: Materials, c: number, trim: number): Prop {
  const s = new THREE.Shape([V2(-1.5, 0), V2(-1.35, 0.35), V2(0, 2.1), V2(1.35, 0.35), V2(1.5, 0)]);
  const g = new THREE.ExtrudeGeometry(s, { depth: 3.2, bevelEnabled: false }).translate(0, 0, -1.6);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.3 + 0.5, uv.getY(i) * 0.42 + 0.05);
  return { parts: [{ g, m: m.fabric(c, trim, [1, 1]) }, { g: merge([rod([0, 0, 1.62], [0, 2.3, 1.62], 0.05), rod([0, 0, -1.62], [0, 2.3, -1.62], 0.05), rod([0, 2.12, -1.9], [0, 2.12, 1.9], 0.04)]), m: m.plain(0x4a3422, 0.9) }], box: [1.4, 1.6], top: 2 };
}

/** Знамя на древке: horizontal — полотнище вбок, vertical — узкое вдоль древка (нобори) */
export function banner(m: Materials, c: number, trim: number, kind: 'side' | 'tall' | 'swallow' = 'side'): Prop {
  const H = kind === 'tall' ? 5.4 : 5.8;
  const flag = kind === 'tall' ? new THREE.PlaneGeometry(0.8, 3.6, 4, 12).rotateY(Math.PI / 2).translate(0, 3.4, 0.45) : new THREE.PlaneGeometry(kind === 'swallow' ? 2.6 : 1.9, 1.7, 10, 6).rotateY(Math.PI / 2).translate(0, 4.6, kind === 'swallow' ? 1.35 : 1);
  const wood = merge([rod([0, -0.3, 0], [0, H, 0], 0.045, 0.032, 7), new THREE.ConeGeometry(0.07, 0.32, 7).translate(0, H + 0.15, 0), ...(kind === 'tall' ? [rod([0, 5.2, 0], [0, 5.2, 0.9], 0.02)] : [])]);
  return { parts: [{ g: flag, m: m.fabric(c, trim, kind === 'tall' ? [1, 3] : [1, 1], 0.28) }, { g: wood, m: m.plain(0x3a2a1c, 0.9) }], r: 0.15, top: 5 };
}

export function cannon(m: Materials, big = 1): Prop {
  const wheel = (x: number) => merge([new THREE.TorusGeometry(0.5, 0.06, 6, 20).rotateY(Math.PI / 2).translate(x, 0.5, 0), ...Array.from({ length: 4 }, (_, i) => rod([x, 0.5 - Math.sin(i * 0.785) * 0.48, -Math.cos(i * 0.785) * 0.48], [x, 0.5 + Math.sin(i * 0.785) * 0.48, Math.cos(i * 0.785) * 0.48], 0.028))]);
  const barrel = new THREE.LatheGeometry([V2(0, -0.9), V2(0.24, -0.88), V2(0.26, -0.5), V2(0.21, -0.45), V2(0.2, 0.5), V2(0.24, 0.55), V2(0.24, 0.65), V2(0.18, 0.7), V2(0.17, 1.4), V2(0.23, 1.48), V2(0.23, 1.6), V2(0.12, 1.6), V2(0.12, 1.1), V2(0, 1.1)], 18).rotateX(Math.PI / 2 - 0.16).translate(0, 0.85, 0.2);
  return { parts: [{ g: barrel.scale(big, big, big), m: m.plain(0x8a6a3a, 0.42, 0.95) }, { g: merge([wheel(-0.5), wheel(0.5), box(0.3, 0.22, 2, 0, 0.42, -0.5), rod([-0.5, 0.5, 0], [0.5, 0.5, 0], 0.06)]).scale(big, big, big), m: m.world({ surface: 'wood', scale: 1.4, tint: 0x9a7e64 }) }], box: [0.7 * big, 1.1 * big], top: 1.3 * big };
}

/** Деревянный корабль с мачтой (на берегу или на воде) */
export function ship(m: Materials, sail: number, trim: number, high = 0): Prop {
  const N = 22, K = 9, L = 11, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * 2 - 1, w = 1.9 * Math.pow(1 - Math.pow(Math.abs(t), 2.6), 0.7), sheer = 1.5 + 1.6 * Math.pow(Math.abs(t), 3) + high * Math.max(0, -t) ** 4;
    for (let j = 0; j <= K; j++) {
      const a = (j / K) * Math.PI;
      pos.push(-Math.cos(a) * w * (0.8 + 0.2 * Math.abs(Math.cos(a))), sheer - Math.sin(a) ** 0.7 * (sheer + 0.4 * (1 - t * t)), (t * L) / 2 * (1 + 0.1 * Math.abs(Math.cos(a))));
    }
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < K; j++) {
    const a = i * (K + 1) + j;
    idx.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  const inner = hull.clone();
  inner.setIndex([...idx].reverse());
  inner.scale(0.95, 1, 0.98).computeVertexNormals();
  const wood = merge([hull, inner, box(3, 0.08, 7.5, 0, 0.95), rod([0, 0, 0.3], [0, 7.6, 0.3], 0.13, 0.07, 8), rod([-2.6, 6.6, 0.3], [2.6, 6.6, 0.3], 0.06), ...Array.from({ length: 12 }, (_, i) => rod([(i % 2 ? 1 : -1) * 1.6, 1.4, -3 + Math.floor(i / 2) * 1.2], [(i % 2 ? 1 : -1) * 3.6, 0.1, -3.4 + Math.floor(i / 2) * 1.2], 0.035))]);
  const cloth = new THREE.PlaneGeometry(4.8, 4, 8, 8).translate(0, 4.6, 0.45);
  warp(cloth, (p) => void (p.z += 0.7 * Math.cos((p.x / 4.8) * 3) * Math.sin(((p.y - 2.6) / 4) * 3)));
  return { parts: [{ g: wood, m: m.world({ surface: 'wood', scale: 1.8, tint: 0x9a7a5c }) }, { g: cloth, m: m.fabric(sail, trim, [1, 1]) }], box: [1.9, 5.4], top: 3 };
}

/** Боевая повозка-колесница */
export function chariot(m: Materials): Prop {
  const wheel = (x: number) => merge([new THREE.TorusGeometry(0.5, 0.045, 6, 22).rotateY(Math.PI / 2).translate(x, 0.5, 0), ...Array.from({ length: 3 }, (_, i) => rod([x, 0.5 - Math.sin(i * 1.05) * 0.48, -Math.cos(i * 1.05) * 0.48], [x, 0.5 + Math.sin(i * 1.05) * 0.48, Math.cos(i * 1.05) * 0.48], 0.022))]);
  const rail = new THREE.CylinderGeometry(0.62, 0.58, 0.8, 16, 1, true, -1.9, 3.8).translate(0, 1.05, -0.1);
  return { parts: [{ g: merge([wheel(-0.85), wheel(0.85), rod([-0.9, 0.5, 0], [0.9, 0.5, 0], 0.04), box(1.15, 0.08, 1.1, 0, 0.6, -0.1), rod([0, 0.62, 0.4], [0, 0.85, 2.9], 0.045), rod([-0.7, 0.88, 2.8], [0.7, 0.88, 2.8], 0.035)]), m: m.world({ surface: 'wood', scale: 1.3, tint: 0xa88460 }) }, { g: rail, m: m.plain(0xb0843c, 0.4, 0.9) }], box: [0.9, 1], top: 1.4 };
}

/** Стена с зубцами; brick — материал */
export function battlement(mat: THREE.Material, w: number, h: number, seed: number, ruin = 0, d = 1.8): Prop {
  const n = Math.floor(w / 1.3);
  return { parts: [{ g: merge([wornBox(w, h, d, seed, ruin, 0.05), ...(ruin > 0.8 ? [] : Array.from({ length: n }, (_, i) => wornBox(0.75, 0.9, 0.45, seed + i).translate(-w / 2 + (i + 0.5) * (w / n), h - 0.08, d / 2 - 0.35)))]), m: mat }], box: [w / 2, d / 2], top: h };
}

// ───────── Греция ─────────
export function column(h: number, r: number, broken = 0): G {
  const g = new THREE.CylinderGeometry(r * 0.84, r, h, 40, 8).translate(0, h / 2, 0);
  warp(g, (p) => {
    const a = Math.atan2(p.x, p.z), k = 1 - 0.07 * Math.pow(Math.abs(Math.cos(a * 10)), 3);
    p.x *= k;
    p.z *= k;
    if (broken) p.y -= broken * (p.y / h) * (0.6 + 0.5 * Math.sin(a * 2 + h));
  });
  return broken ? g : merge([g, new THREE.CylinderGeometry(r * 1.25, r * 0.86, r * 0.55, 24).translate(0, h + r * 0.25, 0), box(r * 2.7, r * 0.4, r * 2.7, 0, h + r * 0.5)]);
}
export function temple(m: Materials, nx: number, nz: number, h: number, ruin = false): Prop {
  const mar = m.world({ surface: 'stone', scale: 3, tint: 0xf2e6d2 }), gap = 2.3, w = nx * gap, d = nz * gap, r = 0.45, out: G[] = [];
  for (let i = 0; i < 3; i++) out.push(box(w + 2.6 - i * 0.8, 0.34, d + 2.6 - i * 0.8, 0, i * 0.34));
  const rand = rng(nx * 7 + nz);
  for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) {
    if (i > 0 && i < nx && j > 0 && j < nz) continue;
    const gone = ruin && rand() < 0.45;
    out.push(column(gone ? h * (0.25 + rand() * 0.5) : h, r, gone ? 0.5 : 0).translate(-w / 2 + i * gap, 1.02, -d / 2 + j * gap));
  }
  const y = 1.02 + h + r * 0.9;
  if (!ruin) {
    out.push(box(w + 1.2, 1, d + 1.2, 0, y), wornBox(w * 0.6, h, d * 0.7, 3).translate(0, 1, 0));
    const s = new THREE.Shape([V2(-w / 2 - 0.9, 0), V2(0, w * 0.17), V2(w / 2 + 0.9, 0)]);
    out.push(new THREE.ExtrudeGeometry(s, { depth: d + 1.8, bevelEnabled: false }).translate(0, y + 1, -d / 2 - 0.9));
  } else out.push(box(gap * 2 + 1, 0.9, 1.1, -w / 2 + gap, y, -d / 2));
  return { parts: [{ g: merge(out), m: mar }], box: [w / 2 + 1.3, d / 2 + 1.3], top: h + 3 };
}
/** Трофей: доспехи и щит на столбе */
export function trophy(m: Materials, c: number): Prop {
  return { parts: [{ g: merge([rod([0, -0.2, 0], [0, 2.4, 0], 0.07), rod([-0.7, 1.7, 0], [0.7, 1.7, 0], 0.04), rod([0.4, 0, 0.3], [0.1, 2.7, 0], 0.02)]), m: m.plain(0x4a3422, 0.9) }, { g: merge([new THREE.CylinderGeometry(0.5, 0.52, 0.06, 26).rotateX(Math.PI / 2).translate(0, 1.35, 0.16), new THREE.SphereGeometry(0.17, 14, 10).scale(1, 1.2, 1.1).translate(0, 2.4, 0)]), m: m.plain(c, 0.35, 0.95) }], r: 0.4, top: 2 };
}

// ───────── Япония и Корея ─────────
export function torii(m: Materials, w: number, h: number): Prop {
  const beam = new THREE.BoxGeometry(w + 2.4, 0.42, 0.5, 14, 1, 1);
  warp(beam, (p) => void (p.y += Math.pow(Math.abs(p.x) / (w / 2 + 1.2), 3) * 0.4));
  return { parts: [{ g: merge([rod([-w / 2 - 0.12, -0.2, 0], [-w / 2 + 0.12, h, 0], 0.25, 0.21, 14), rod([w / 2 + 0.12, -0.2, 0], [w / 2 - 0.12, h, 0], 0.25, 0.21, 14), beam.translate(0, h + 0.1, 0), box(w + 1.2, 0.3, 0.26, 0, h - 1.1), box(0.4, 0.9, 0.2, 0, h - 0.9)]), m: m.world({ surface: 'wood', scale: 2.2, tint: 0xd8482c }) }, { g: merge([box(w + 2.9, 0.12, 0.7, 0, h + 0.34)]), m: m.plain(0x1c1a1c, 0.6) }] };
}
/** Дом или ярус пагоды: столбы, белёные стены, крыша */
export function hall(m: Materials, w: number, d: number, h: number, o: { floors?: number; base?: number; wood?: number; wall?: number; roof?: number } = {}): Prop {
  const wood: G[] = [], wall: G[] = [], roof: G[] = [], base = o.base ?? 0.6;
  let y = base, W = w, D = d;
  for (let f = 0; f < (o.floors ?? 1); f++) {
    const H = f ? h * 0.62 : h;
    wall.push(box(W, H, D, 0, y));
    const nx = Math.max(2, Math.round(W / 1.8)), nz = Math.max(2, Math.round(D / 1.8));
    for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) wood.push(box(0.2, H, 0.2, -W / 2 + (i / nx) * W, y, (s * D) / 2));
    for (let i = 1; i < nz; i++) for (const s of [-1, 1]) wood.push(box(0.2, H, 0.2, (s * W) / 2, y, -D / 2 + (i / nz) * D));
    for (const k of [0.02, 0.62, 0.96]) wood.push(box(W + 0.3, 0.16, D + 0.3, 0, y + H * k));
    // решётка дверей
    for (let i = 0; i < 9; i++) wood.push(box(0.05, H * 0.6, 0.08, -W * 0.16 + (i / 8) * W * 0.32, y, D / 2 + 0.04), box(0.05, H * 0.6, 0.08, -W * 0.16 + (i / 8) * W * 0.32, y, -D / 2 - 0.04));
    roof.push(curvedRoof(W + 2.6, D + 2.6, f === (o.floors ?? 1) - 1 ? 1.7 + D * 0.12 : 1.1, 0.55).translate(0, y + H - 0.05, 0));
    y += H + 0.75;
    W *= 0.78;
    D *= 0.78;
  }
  const mats = { wood: m.world({ surface: 'wood', scale: 1.8, tint: o.wood ?? 0x8a5a44 }), wall: m.world({ surface: 'plaster', scale: 3, tint: o.wall ?? 0xf0e8d8 }), roof: m.world({ surface: 'stone', scale: 1.6, tint: o.roof ?? 0x5a626c }), stone: m.world({ surface: 'stone', scale: 2, tint: 0xb8b4ac }) };
  return { parts: [{ g: merge(wall), m: mats.wall }, { g: merge(wood), m: mats.wood }, { g: merge(roof), m: mats.roof }, { g: wornBox(w + 1.6, base + 0.3, d + 1.6, 4).translate(0, -0.3, 0), m: mats.stone }], box: [w / 2 + 0.8, d / 2 + 0.8], top: h + base + 1 };
}
/** Каменный фонарь */
export function lantern(m: Materials): Prop {
  return { parts: [{ g: merge([new THREE.CylinderGeometry(0.32, 0.4, 0.25, 6).translate(0, 0.12, 0), new THREE.CylinderGeometry(0.13, 0.16, 0.95, 12).translate(0, 0.7, 0), new THREE.CylinderGeometry(0.34, 0.2, 0.18, 6).translate(0, 1.25, 0), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.06, 0.32, 0.06, Math.sin(i * 1.047) * 0.22, 1.32, Math.cos(i * 1.047) * 0.22)), new THREE.CylinderGeometry(0.05, 0.5, 0.3, 6).translate(0, 1.78, 0), new THREE.SphereGeometry(0.09, 8, 6).translate(0, 1.98, 0)]), m: m.world({ surface: 'stone', scale: 1.4, tint: 0xb4b4a8, top: 0x4a5a34, topAmount: 0.5 }) }], r: 0.42, top: 1.9, fires: [[0, 1.36, 0, 0.3]] };
}
/** Каменная многоярусная пагода */
export function stonePagoda(m: Materials, n = 5): Prop {
  const g: G[] = [box(2.2, 0.5, 2.2), box(1.8, 0.6, 1.8, 0, 0.5)];
  let y = 1.1, w = 1.35;
  for (let i = 0; i < n; i++) {
    const h = i ? 0.42 : 0.95;
    g.push(box(w, h, w, 0, y));
    const e = new THREE.BoxGeometry(w + 0.75, 0.2, w + 0.75, 8, 1, 8);
    warp(e, (p) => void (p.y += 0.16 * Math.pow(Math.abs(p.x) / (w / 2 + 0.375), 4) * Math.pow(Math.abs(p.z) / (w / 2 + 0.375), 4)));
    g.push(e.translate(0, y + h + 0.1, 0));
    y += h + 0.2;
    w *= 0.85;
  }
  g.push(rod([0, y, 0], [0, y + 0.8, 0], 0.06, 0.02), new THREE.SphereGeometry(0.12, 10, 8).translate(0, y + 0.15, 0));
  return { parts: [{ g: merge(g), m: m.world({ surface: 'stone', scale: 1.8, tint: 0xc8c2b4, top: 0x4c5a38, topAmount: 0.35 }) }], box: [1.1, 1.1], top: y };
}
/** Полевой занавес вокруг ставки (Япония) */
export function curtain(m: Materials, w: number, c: number, trim: number): Prop {
  return { parts: [{ g: new THREE.PlaneGeometry(w, 1.7, 14, 6).translate(0, 1.15, 0), m: m.fabric(c, trim, [Math.round(w / 1.7), 1], 0.12) }, { g: merge(Array.from({ length: Math.round(w / 2) + 1 }, (_, i) => rod([-w / 2 + i * 2, -0.2, 0.05], [-w / 2 + i * 2, 2.15, 0.05], 0.035))), m: m.plain(0x3a2a1c, 0.9) }], box: [w / 2, 0.2], top: 1.9 };
}

// ───────── Европа ─────────
export function castleTower(m: Materials, r: number, h: number, seed: number, roof = 0x4a5468): Prop {
  const stone = m.world({ surface: 'stone', scale: 2.6, tint: 0xd6cdbc });
  return { parts: [{ g: merge([tower(r, h, seed), new THREE.CylinderGeometry(r * 0.98, r * 0.8, 0.9, 26).translate(0, h - 0.6, 0)]), m: stone }, { g: new THREE.ConeGeometry(r * 0.86, r * 2.1, 22).translate(0, h + r * 1.05 + 0.3, 0), m: m.world({ surface: 'stone', scale: 1.2, tint: roof }) }, { g: merge([0, 1, 2, 3, 4].map((i) => box(0.16, 0.95, 0.2, Math.sin(i * 1.26) * r * 0.93, h * (0.35 + 0.1 * (i % 3)), Math.cos(i * 1.26) * r * 0.93))), m: m.plain(0x0c0a08, 1) }], r, top: h };
}
export function timberHouse(m: Materials, w: number, d: number, seed: number): Prop {
  const h = 3 + (seed % 3) * 0.5, wood: G[] = [], y2 = h * 1.75;
  for (const s of [-1, 1]) {
    for (let i = 0; i <= 4; i++) wood.push(box(0.18, y2, 0.14, -w / 2 + (i / 4) * w, 0, (s * d) / 2));
    for (const y of [0.05, h, y2 - 0.2]) wood.push(box(w + 0.2, 0.2, 0.18, 0, y, (s * d) / 2));
    for (let i = 0; i < 4; i++) wood.push(rod([-w / 2 + (i / 4) * w, i % 2 ? 0.2 : h, (s * d) / 2], [-w / 2 + ((i + 1) / 4) * w, i % 2 ? h : 0.2, (s * d) / 2], 0.07, 0.07, 4), rod([-w / 2 + (i / 4) * w, i % 2 ? h : y2, (s * d) / 2], [-w / 2 + ((i + 1) / 4) * w, i % 2 ? y2 : h, (s * d) / 2], 0.07, 0.07, 4));
  }
  const rs = new THREE.Shape([V2(-d / 2 - 0.5, 0), V2(0, d * 0.62), V2(d / 2 + 0.5, 0)]);
  const roof = new THREE.ExtrudeGeometry(rs, { depth: w + 0.8, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-w / 2 - 0.4, y2 - 0.1, 0);
  const holes: G[] = [box(1, 2, 0.14, 0.2 * w, 0, d / 2 + 0.02)];
  const panes: G[] = [];
  for (let i = 0; i < 3; i++) {
    const x = -w * 0.33 + i * w * 0.33;
    holes.push(box(0.85, 0.1, 0.24, x, h + 0.5, d / 2 + 0.04), box(0.85, 0.1, 0.24, x, h + 1.45, d / 2 + 0.04), box(0.3, 0.9, 0.1, x - 0.52, h + 0.55, d / 2 + 0.08), box(0.3, 0.9, 0.1, x + 0.52, h + 0.55, d / 2 + 0.08), box(0.05, 0.9, 0.2, x, h + 0.55, d / 2 + 0.03), box(0.6, 0.05, 0.2, x, h + 1, d / 2 + 0.03));
    panes.push(box(0.62, 0.86, 0.12, x, h + 0.58, d / 2 + 0.02));
  }
  return { parts: [{ g: wornBox(w, y2, d, seed, 0, 0), m: m.world({ surface: 'plaster', scale: 3, tint: 0xe8dcc4 }) }, { g: merge(wood), m: m.world({ surface: 'wood', scale: 1.6, tint: 0x6a4a34 }) }, { g: roof, m: m.world({ surface: 'brick', scale: 1.6, tint: 0xc87858 }) }, { g: merge(holes), m: m.world({ surface: 'wood', scale: 1.2, tint: 0xa87c54 }) }, { g: merge(panes), m: seed % 2 ? m.plain(0x12100e, 0.3) : m.plain(0x140c08, 1, 0, 0xff8a34, 0.3) }], box: [w / 2, d / 2], top: 6 };
}
export function palisade(m: Materials, w: number, seed: number, h = 2.6): Prop {
  const r = rng(seed), out: G[] = [];
  for (let x = -w / 2; x <= w / 2; x += 0.3) {
    const y = h + (r() - 0.5) * 0.3;
    out.push(rod([x, -0.3, 0], [x, y, 0], 0.15, 0.14, 7), new THREE.ConeGeometry(0.14, 0.4, 7).translate(x, y + 0.2, 0));
  }
  out.push(rod([-w / 2, h * 0.7, 0.16], [w / 2, h * 0.7, 0.16], 0.07));
  return { parts: [{ g: merge(out), m: m.world({ surface: 'wood', scale: 1.5, tint: 0xa88a6c }) }], box: [w / 2, 0.25], top: h };
}

// ───────── Восточное Средиземноморье ─────────
export function domeHall(m: Materials, w: number, tint: number, domeTint: number): Prop {
  const wall = m.world({ surface: 'brick', scale: 2.6, tint }), lead = m.world({ surface: 'stone', scale: 2, tint: domeTint });
  const h = w * 0.62, half = [0, 1, 2, 3].map((i) => dome(w * 0.24, w * 0.2, 0).translate(Math.sin(i * 1.571) * w * 0.36, h * 0.86, Math.cos(i * 1.571) * w * 0.36));
  return { parts: [{ g: merge([wornBox(w, h, w, 2, 0, 0.02), wornBox(w * 0.7, h * 0.4, w * 1.25, 5, 0, 0), new THREE.CylinderGeometry(w * 0.33, w * 0.35, h * 0.3, 26).translate(0, h * 1.12, 0), ...[-1, 1].flatMap((a) => [-1, 1].map((b) => wornBox(w * 0.12, h * 1.2, w * 0.12, a + b * 2).translate(a * w * 0.44, 0, b * w * 0.44)))]), m: wall }, { g: merge([dome(w * 0.33, w * 0.28, 16).translate(0, h * 1.26, 0), ...half]), m: lead }, { g: merge(Array.from({ length: 12 }, (_, i) => box(0.35, h * 0.18, 0.2, 0, 0).rotateY(0).translate(0, h * 1.02, w * 0.348).applyMatrix4(new THREE.Matrix4().makeRotationY((i / 12) * 6.283)))), m: m.plain(0x100a06, 1, 0, 0xffa040, 0.8) }], box: [w / 2, w * 0.63], top: h };
}
/** Пилон египетского храма */
export function pylon(m: Materials, w: number, h: number): Prop {
  const s = m.world({ surface: 'stone', scale: 3, tint: 0xe6c898 });
  const wing = (x: number) => merge([wornBox(w * 0.38, h, 3, 4 + x, 0, 0.16).translate(x * w * 0.31, 0, 0), box(w * 0.36, 0.5, 3, x * w * 0.31, h - 0.05)]);
  return { parts: [{ g: merge([wing(-1), wing(1), box(w * 0.3, 1.2, 2.2, 0, h * 0.62)]), m: s }, { g: merge([-1, 1].map((q) => box(w * 0.3, 0.35, 0.12, q * w * 0.31, h * 0.55, 1.42))), m: m.fabric(0x1c5aa0, 0xe0a030, [6, 1]) }] };
}
export function obelisk(m: Materials, h: number): Prop {
  const g = new THREE.CylinderGeometry(h * 0.045, h * 0.075, h, 4, 1).rotateY(Math.PI / 4).translate(0, h / 2 + 0.5, 0);
  return { parts: [{ g: merge([g.toNonIndexed(), wornBox(h * 0.2, 0.6, h * 0.2, 2)].map((q) => { q.computeVertexNormals(); return q; })), m: m.world({ surface: 'stone', scale: 2, tint: 0xd8a888 }) }, { g: new THREE.ConeGeometry(h * 0.066, h * 0.1, 4).rotateY(Math.PI / 4).translate(0, h + 0.5 + h * 0.05, 0), m: m.plain(0xe0b048, 0.3, 1) }], r: h * 0.11, top: h };
}
export { archSlab };
