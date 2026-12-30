// Одежда, доспехи и лица воинов — «лепятся» из объёмов (см. sdf.ts). Один набор слоёв на вид воина.
import * as THREE from 'three';
import type { Materials } from '../engine/materials';
import { noise3 } from '../engine/noise';
import { ARM_DIR, B, BIND } from './rig';
import { sculpt, type LayerSpec, type Prim, type V3 } from './sdf';

export type HatId = 'dulyga' | 'mongol' | 'tymaq' | 'kalpak' | 'hood' | 'saka' | 'tiara' | 'corinthian' | 'kabuto' | 'jingasa' | 'kettle' | 'nasal' | 'greathelm' | 'nemes' | 'turban' | 'tugu' | 'crown' | 'bare';

export interface Look {
  /** ключ кэша геометрии */
  id: string;
  scale?: number;
  /** плотность телосложения (1 — обычное) */
  bulk?: number;
  coat: number;
  trim: number;
  /** нижний край халата: высота в метрах */
  hem: number;
  trousers: number;
  boots: number;
  /** plate — гладкая кираса (бронза, сталь), mail — кольчуга, linen — стёганый лён */
  armor: 'none' | 'leather' | 'lamellar' | 'plate' | 'mail' | 'linen';
  armorColor?: number;
  hat: HatId;
  hatColor?: number;
  plume?: number;
  beard: 'none' | 'short' | 'long';
  beardColor?: number;
  furCollar?: number;
  cape?: number;
  capeTrim?: number;
  /** открытые руки и ноги (Древняя Греция, Египет) */
  bareArms?: boolean;
  bareLegs?: boolean;
  /** длинные волосы */
  hair?: number;
  skin?: number;
}

const arr = (v: THREE.Vector3): V3 => [v.x, v.y, v.z];
const lerpV = (a: THREE.Vector3, b: THREE.Vector3, t: number): V3 => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
const both = (f: (s: 1 | -1) => Prim[]) => [...f(1), ...f(-1)];
const arm = (s: 1 | -1) => (s > 0 ? [B.uaL, B.faL, B.haL] : [B.uaR, B.faR, B.haR]).map((i) => BIND[i]);

const TORSO_BONES = [B.hips, B.spine, B.chest, B.uaL, B.uaR];
const ARM_BONES = [B.chest, B.uaL, B.faL, B.uaR, B.faR];

/** Подол: чем ниже, тем сильнее следует за бёдрами */
function skirtWeight(top: number, hem: number) {
  return (x: number, y: number) => {
    const t = Math.min(1, Math.max(0, (top - y) / (top - hem + 0.05)));
    const side = Math.min(1, Math.max(0, x / 0.24 + 0.5));
    const leg = Math.pow(t, 0.7) * 0.78;
    return [B.hips, 1 - leg, B.thL, leg * side, B.thR, leg * (1 - side)];
  };
}

function face(): LayerSpec {
  return {
    cell: 0.0085, k: 0.018, bones: [B.head, B.neck, B.chest],
    prims: [
      { a: [0, 1.675, -0.005], ra: 0, r: [0.077, 0.1, 0.094] },
      { a: [0, 1.605, 0.028], ra: 0, r: [0.056, 0.058, 0.062] },
      ...both((s) => [
        { a: [0.044 * s, 1.635, 0.062], ra: 0.022 }, // скулы
        { a: [0.012 * s, 1.692, 0.088], b: [0.045 * s, 1.69, 0.074], ra: 0.011 }, // брови
        { a: [0.079 * s, 1.655, -0.005], ra: 0, r: [0.013, 0.03, 0.02] }, // уши
      ]),
      { a: [0, 1.668, 0.09], b: [0, 1.634, 0.112], ra: 0.009, rb: 0.014, k: 0.012 },
      { a: [0, 1.6, 0.084], ra: 0, r: [0.024, 0.01, 0.01], k: 0.01 },
      { a: [0, 1.572, 0.07], ra: 0.02 },
      ...both((s) => [{ a: [0.03 * s, 1.67, 0.1], ra: 0.014, cut: true, k: 0.014 }]),
      { a: [0, 1.44, -0.02], b: [0, 1.58, -0.005], ra: 0.06, rb: 0.054 },
    ],
  };
}

function hands(): LayerSpec {
  return {
    cell: 0.011, k: 0.014, bones: [B.haL, B.haR, B.faL, B.faR],
    prims: both((s) => {
      const d = s > 0 ? ARM_DIR.L : ARM_DIR.R;
      const w = arm(s)[2];
      const c = w.clone().addScaledVector(d, 0.07);
      return [
        { a: arr(c), ra: 0, r: [0.036, 0.036, 0.045] },
        { a: arr(w), b: arr(c), ra: 0.028, rb: 0.03 },
        { a: [c.x + d.x * 0.01, c.y + d.y * 0.01, c.z - 0.028], b: [c.x + d.x * 0.02, c.y + d.y * 0.02, c.z + 0.032], ra: 0.021 },
        { a: [c.x - s * 0.02, c.y + 0.012, c.z + 0.03], b: [c.x + s * 0.012, c.y + 0.026, c.z + 0.042], ra: 0.012 },
      ];
    }),
  };
}

function beard(kind: 'short' | 'long'): LayerSpec {
  const L = kind === 'long' ? 1.44 : 1.535;
  return {
    cell: 0.0095, k: 0.016, bones: [B.head],
    bump: (x, y, z) => 0.005 * noise3(x * 90, y * 16, z * 90),
    prims: [
      ...both((s) => [
        { a: [0.006 * s, 1.612, 0.1], b: [0.044 * s, 1.588, 0.076], ra: 0.011, rb: 0.007 },
        { a: [0.066 * s, 1.645, 0.02], b: [0.036 * s, 1.565, 0.058], ra: 0.013, rb: 0.02 },
      ]),
      { a: [0, 1.572, 0.074], b: [0, L, kind === 'long' ? 0.085 : 0.078], ra: 0.03, rb: kind === 'long' ? 0.008 : 0.012 },
    ],
  };
}

function legs(k: number): LayerSpec {
  return {
    cell: 0.0165, k: 0.03, bones: [B.hips, B.thL, B.shL, B.thR, B.shR],
    bump: (x, y, z) => 0.007 * noise3(x * 12, y * 26, z * 12),
    prims: [
      { a: [0, 0.96, 0], ra: 0.13 * k, sz: 0.8 },
      ...both((s) => [
        { a: [0.095 * s, 0.93, 0], b: [0.095 * s, 0.5, 0.005], ra: 0.098 * k, rb: 0.074 * k },
        { a: [0.095 * s, 0.5, 0.005], b: [0.095 * s, 0.3, -0.008], ra: 0.074 * k, rb: 0.068 },
      ]),
    ],
  };
}

function boots(): LayerSpec {
  return {
    cell: 0.0135, k: 0.022, yMin: 0.002, bones: [B.shL, B.ftL, B.shR, B.ftR],
    prims: both((s) => [
      { a: [0.095 * s, 0.4, -0.004], b: [0.095 * s, 0.12, -0.008], ra: 0.075, rb: 0.05 },
      { a: [0.095 * s, 0.42, -0.002], b: [0.095 * s, 0.4, -0.002], ra: 0.081 },
      { a: [0.095 * s, 0.07, -0.02], b: [0.1 * s, 0.05, 0.12], ra: 0.05, rb: 0.038 },
      { a: [0.1 * s, 0.05, 0.12], b: [0.1 * s, 0.075, 0.185], ra: 0.036, rb: 0.012 },
    ]),
  };
}

function torsoPrims(k: number, r: number): Prim[] {
  const sz = 0.72;
  return [
    { a: [0, 0.98, 0], b: [0, 1.12, 0], ra: 0.15 * k + r, rb: 0.138 * k + r, sz },
    { a: [0, 1.12, 0], b: [0, 1.32, 0.002], ra: 0.138 * k + r, rb: 0.172 * k + r, sz },
    { a: [-0.125 * k, 1.405, -0.01], b: [0.125 * k, 1.405, -0.01], ra: 0.07 + r },
    { a: [0, 1.36, -0.012], b: [0, 1.47, -0.018], ra: 0.115 * k + r, rb: 0.066 + r, sz: 0.85 },
  ];
}

function skirt(top: number, hem: number, r0: number, r1: number, thick: number): Prim[] {
  return [
    { a: [0, top, 0], b: [0, hem, 0], ra: r0, rb: r1, sz: 0.82 },
    { a: [0, top - 0.12, 0], b: [0, hem - 0.1, 0], ra: r0 - thick * 1.6, rb: r1 - thick * 0.4, sz: 0.82, cut: true, k: 0.006 },
  ];
}

/** Халат (шапан): торс, рукава и подол со складками и разрезом спереди */
function coat(o: Look): LayerSpec {
  const k = o.bulk ?? 1;
  const hem = o.hem;
  const sw = skirtWeight(1.0, hem);
  return {
    cell: 0.0165, k: 0.03, yMin: hem, bones: ARM_BONES,
    bump: (x, y, z) => {
      const ang = Math.atan2(x, z);
      const down = Math.max(0, Math.min(1, (1.0 - y) / 0.4));
      const arms = Math.abs(x) > 0.24 && y > 0.98 ? 1 : 0;
      const folds = Math.sin(ang * 13 + noise3(x * 4, y * 3, z * 4) * 3) * 0.013 * down;
      const wr = noise3(x * 16, y * (arms ? 34 : 13), z * 16) * (arms ? 0.007 : 0.0045);
      // пояс стягивает талию
      const waist = -0.012 * Math.exp(-Math.pow((y - 1.05) / 0.04, 2));
      return folds + wr + (arms ? 0 : waist);
    },
    prims: [
      ...torsoPrims(k, 0.012),
      ...both((s) => {
        const [a, b, c] = arm(s);
        if (o.bareArms) return [{ a: arr(a), b: lerpV(a, b, 0.42), ra: 0.079 * k, rb: 0.084 * k }];
        return [
          { a: arr(a), b: arr(b), ra: 0.077 * k, rb: 0.062 * k },
          { a: arr(b), b: arr(c), ra: 0.062 * k, rb: 0.052 },
        ];
      }),
      ...skirt(1.0, hem, 0.158 * k + 0.012, 0.2 * k + (1.0 - hem) * 0.17, 0.022),
      // разрез спереди
      { a: [0.02, hem + 0.32, 0.3], b: [0.02, hem - 0.05, 0.34], ra: 0.01, rb: 0.075, cut: true, k: 0.02 },
    ],
    weight: (x, y, z) => (y < 1.0 && Math.abs(x) < 0.5 && Math.hypot(x, z) < 0.55 && y < 0.99 && !(Math.abs(x) > 0.36 && y > 0.9) ? sw(x, y) : null),
  };
}

function collar(k: number): LayerSpec {
  return {
    cell: 0.016, k: 0.035, bones: [B.chest, B.neck, B.uaL, B.uaR],
    bump: (x, y, z) => 0.016 * noise3(x * 30, y * 30, z * 30) + 0.008 * noise3(x * 70, y * 50, z * 70),
    prims: [
      ...both((s) => [
        { a: [0.055 * s, 1.5, -0.06], b: [0.15 * s * k, 1.475, -0.03], ra: 0.05, rb: 0.052 },
        { a: [0.15 * s * k, 1.475, -0.03], b: [0.19 * s * k, 1.44, 0.0], ra: 0.052, rb: 0.055 },
        { a: [0.085 * s, 1.49, 0.03], b: [0.055 * s, 1.36, 0.125 * k], ra: 0.045, rb: 0.026 },
      ]),
      { a: [-0.06, 1.505, -0.085], b: [0.06, 1.505, -0.085], ra: 0.052 },
    ],
  };
}

function bareArms(k: number): LayerSpec {
  return {
    cell: 0.014, k: 0.022, bones: ARM_BONES,
    prims: both((s) => {
      const [a, b, c] = arm(s);
      return [
        { a: arr(a), b: lerpV(a, b, 0.45), ra: 0.058 * k, rb: 0.056 * k },
        { a: lerpV(a, b, 0.45), b: arr(b), ra: 0.056 * k, rb: 0.043 },
        { a: arr(b), b: lerpV(b, c, 0.35), ra: 0.043, rb: 0.049 },
        { a: lerpV(b, c, 0.35), b: arr(c), ra: 0.049, rb: 0.031 },
      ];
    }),
  };
}

/** Волосы до лопаток */
function hair(): LayerSpec {
  return {
    cell: 0.012, k: 0.03, bones: [B.head, B.neck, B.chest],
    bump: (x, y, z) => 0.007 * noise3(x * 80, y * 9, z * 80),
    prims: [
      { a: [0, 1.7, -0.02], ra: 0, r: [0.097, 0.105, 0.108] },
      { a: [0, 1.68, 0.115], ra: 0, r: [0.062, 0.085, 0.06], cut: true, k: 0.03 },
      { a: [0, 1.66, -0.08], b: [0, 1.4, -0.13], ra: 0.075, rb: 0.055, sz: 0.55 },
      ...both((s) => [{ a: [0.085 * s, 1.66, -0.01], b: [0.095 * s, 1.47, 0.0], ra: 0.026, rb: 0.017 }]),
    ],
  };
}

/** Кираса с наплечниками и набедренниками. smooth — цельная бронза или сталь с рельефом груди */
function cuirass(o: Look): LayerSpec {
  const k = o.bulk ?? 1;
  const sw = skirtWeight(1.0, 0.62);
  const smooth = o.armor === 'plate' || o.armor === 'linen';
  return {
    cell: 0.0155, k: 0.016, bones: TORSO_BONES,
    bump: (x, y, z) => {
      if (smooth) {
        if (y < 1.0 || Math.abs(x) > 0.24) return y < 1.0 ? 0.006 * Math.cos(Math.atan2(x, z) * 22) : 0.004 * Math.cos(y * 95);
        const f = z > 0 ? 1 : 0.25, g = (px: number, py: number, r: number) => Math.exp(-((Math.abs(x) - px) ** 2 + (y - py) ** 2) / (r * r));
        return o.armor === 'linen' ? 0.003 * Math.cos(y * 60) : f * (0.016 * g(0.07, 1.33, 0.055) + 0.008 * g(0.035, 1.2, 0.025) + 0.008 * g(0.035, 1.14, 0.025) - 0.006 * Math.exp(-((x / 0.008) ** 2)));
      }
      const row = y * 26;
      const a = Math.abs(x) > 0.24 ? z * 40 : Math.atan2(x, z) * 14;
      return 0.0035 * (1 - (row - Math.floor(row))) + 0.0012 * Math.cos((a + (Math.floor(row) % 2) * 0.5) * Math.PI * 2);
    },
    prims: [
      ...torsoPrims(k, 0.03).filter((_, i) => i !== 3),
      { a: [0, 1.52, 0.02], ra: 0.1, cut: true, k: 0.02 },
      ...skirt(1.0, 0.64, 0.158 * k + 0.034, 0.262 * k, 0.018),
      // разрезы спереди и по бокам
      { a: [0, 0.9, 0.3], b: [0, 0.55, 0.36], ra: 0.014, rb: 0.07, cut: true, k: 0.01 },
      ...both((s) => [{ a: [0.36 * s, 0.92, 0], b: [0.4 * s, 0.55, 0], ra: 0.03, rb: 0.085, cut: true, k: 0.01 }]),
      ...both((s) => {
        const [a, b] = arm(s);
        const out = lerpV(a, b, 0.1), end = lerpV(a, b, 0.72);
        out[1] += 0.03;
        return [
          { a: out, b: end, ra: 0.095 * k, rb: 0.104 * k, k: 0.012 },
          { a: end, b: lerpV(a, b, 1.1), ra: 0.09 * k, rb: 0.115 * k, cut: true, k: 0.008 },
        ];
      }),
    ],
    yMin: 0.64,
    weight: (x, y) => {
      if (y < 0.99 && Math.abs(x) < 0.34) return sw(x, y);
      if (Math.abs(x) > 0.2) {
        const w = Math.min(1, (Math.abs(x) - 0.2) / 0.05) * 0.85;
        return [x > 0 ? B.uaL : B.uaR, w, B.chest, 1 - w];
      }
      return null;
    },
  };
}

function bracers(): LayerSpec {
  return {
    cell: 0.0125, k: 0.008, bones: [B.faL, B.faR],
    prims: both((s) => {
      const [, b, c] = arm(s);
      return [
        { a: lerpV(b, c, 0.25), b: lerpV(b, c, 0.93), ra: 0.066, rb: 0.056 },
        { a: lerpV(b, c, 0.3), b: lerpV(b, c, 0.32), ra: 0.071 },
        { a: lerpV(b, c, 0.86), b: lerpV(b, c, 0.88), ra: 0.062 },
      ];
    }),
  };
}

function belt(k: number, r: number): LayerSpec {
  return {
    cell: 0.013, k: 0.012, yMin: 1.022, yMax: 1.082, bones: [B.hips, B.spine],
    prims: [{ a: [0, 1.0, 0], b: [0, 1.11, 0], ra: 0.146 * k + r, rb: 0.14 * k + r, sz: 0.74 }],
  };
}

function furHat(kind: 'tymaq' | 'hood'): LayerSpec {
  const flaps = both((s) => [{ a: [0.082 * s, 1.7, -0.02], b: [0.085 * s, 1.55, 0.0], ra: 0.036, rb: 0.028 } as Prim]);
  return {
    cell: 0.0115, k: 0.022, bones: [B.head],
    bump: (x, y, z) => 0.013 * noise3(x * 45, y * 45, z * 45) + 0.007 * noise3(x * 95, y * 70, z * 95),
    prims: [
      ...Array.from({ length: 10 }, (_, i): Prim => {
        const a = (i / 10) * Math.PI * 2;
        const b = ((i + 1) / 10) * Math.PI * 2;
        return { a: [Math.sin(a) * 0.088, 1.725, Math.cos(a) * 0.1 - 0.005], b: [Math.sin(b) * 0.088, 1.725, Math.cos(b) * 0.1 - 0.005], ra: 0.032 };
      }),
      ...(kind === 'tymaq' ? [...flaps, { a: [0, 1.7, -0.1], b: [0, 1.5, -0.1], ra: 0.05, rb: 0.06 } as Prim] : []),
    ],
  };
}

const cache = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, spec: () => LayerSpec, detail: number) => {
  const k = `${key}@${detail}`;
  let g = cache.get(k);
  if (!g) {
    const s = spec();
    s.cell /= detail;
    g = sculpt(s);
    g.userData.shared = true;
    cache.set(k, g);
  }
  return g;
};

export interface Part {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Все кожаные/тканевые слои воина (скиннинг) */
export function buildBody(o: Look, m: Materials, detail: number): Part[] {
  const k = o.bulk ?? 1;
  const armored = o.armor !== 'none';
  const plate = o.armor === 'plate' || o.armor === 'linen';
  const skin = o.skin ?? 0xb07a52;
  const parts: Part[] = [
    { geometry: geo('face', face, Math.max(1, detail)), material: m.body('skin', skin) },
    { geometry: geo('hands', hands, detail), material: m.body('skin', skin) },
    { geometry: geo(`legs${k}`, () => legs(k), detail), material: o.bareLegs ? m.body('skin', skin) : m.body('cloth', o.trousers) },
    { geometry: geo('boots', boots, detail), material: m.body(o.bareLegs && plate ? 'metal' : 'leather', o.boots) },
    { geometry: geo(`coat${k}${o.hem}${!!o.bareArms}`, () => coat(o), detail), material: m.body('cloth', o.coat, o.trim, o.hem) },
    { geometry: geo(`belt${k}${armored}`, () => belt(k, armored ? 0.044 : 0.026), detail), material: m.body('leather', 0x3a2013) },
    { geometry: geo('bracers', bracers, detail), material: ['lamellar', 'plate', 'mail'].includes(o.armor) ? m.body('metal', o.armorColor ?? 0x8a8780) : m.body('leather', 0x4a2c18) },
  ];
  if (o.bareArms) parts.push({ geometry: geo(`arms${k}`, () => bareArms(k), detail), material: m.body('skin', skin) });
  if (armored) {
    const color = o.armorColor ?? (o.armor === 'leather' ? 0x6a4024 : 0x9a958a);
    const kind = o.armor === 'plate' ? 'metal' : o.armor === 'mail' ? 'mail' : o.armor === 'linen' ? 'cloth' : 'lamellar';
    parts.push({ geometry: geo(`cuirass${k}${plate ? o.armor : ''}`, () => cuirass(o), detail), material: kind === 'cloth' ? m.body('cloth', color, o.trim) : m.body(kind, color) });
  }
  if (o.beard !== 'none') parts.push({ geometry: geo(`beard${o.beard}`, () => beard(o.beard as 'short' | 'long'), Math.max(1, detail)), material: m.body('hair', o.beardColor ?? 0x15100c) });
  if (o.hair !== undefined) parts.push({ geometry: geo('hair', hair, Math.max(1, detail)), material: m.body('hair', o.hair) });
  if (o.furCollar !== undefined) parts.push({ geometry: geo(`collar${k}`, () => collar(k), detail), material: m.body('fur', o.furCollar) });
  if (o.hat === 'tymaq' || o.hat === 'hood') parts.push({ geometry: geo(`hat${o.hat}`, () => furHat(o.hat as 'tymaq' | 'hood'), detail), material: m.body('fur', o.hatColor ?? 0x4a3018) });
  return parts;
}

export function clearBodyCache() {
  cache.forEach((g) => g.dispose());
  cache.clear();
}
