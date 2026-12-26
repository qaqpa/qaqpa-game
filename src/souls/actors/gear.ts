// Шлемы, оружие и щиты. Геометрия шлемов — в координатах позы привязки, оружия — рукоять в нуле, клинок по +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Materials } from '../engine/materials';
import type { HatId, Look } from './body';

type G = THREE.BufferGeometry;
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

export function merge(list: G[]): G {
  return mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

export interface Prop {
  geometry: G;
  material: THREE.Material;
}

/** Цилиндр/конус между двумя точками */
export function rod(a: [number, number, number], b: [number, number, number], ra: number, rb = ra, seg = 8): G {
  const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A);
  const g = new THREE.CylinderGeometry(rb, ra, D.length(), seg, 1);
  g.translate(0, D.length() / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()));
  g.translate(A.x, A.y, A.z);
  return g;
}

export function helmet(look: Look, m: Materials): { props: Prop[]; plumeAt: THREE.Vector3 | null } {
  const steel = m.body('metal', look.hatColor ?? 0xa7a49a), gold = m.body('metal', 0xc99a3c);
  const props: Prop[] = [];
  const lathe = (pts: THREE.Vector2[], seg = 28, start = 0, len = Math.PI * 2) => new THREE.LatheGeometry(pts, seg, start, len);
  const kind: HatId = look.hat;
  if (kind === 'dulyga') {
    props.push({ geometry: lathe([V2(0.112, 1.69), V2(0.114, 1.715), V2(0.108, 1.755), V2(0.088, 1.8), V2(0.054, 1.842), V2(0.026, 1.872), V2(0.013, 1.9), V2(0.008, 1.965), V2(0, 1.985)]), material: steel });
    const band = lathe([V2(0.113, 1.688), V2(0.12, 1.692), V2(0.12, 1.716), V2(0.113, 1.72)]);
    const nose = new THREE.BoxGeometry(0.014, 0.085, 0.008).translate(0, 1.672, 0.117);
    const ribs = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
      return merge([rod([s * 0.112, 1.74, c * 0.112], [s * 0.09, 1.8, c * 0.09], 0.004, 0.004, 5), rod([s * 0.09, 1.8, c * 0.09], [s * 0.027, 1.873, c * 0.027], 0.004, 0.003, 5)]);
    });
    props.push({ geometry: merge([band, nose, ...ribs]), material: gold });
    // бармица — кольчужная завеса, открытая спереди
    props.push({ geometry: lathe([V2(0.111, 1.7), V2(0.116, 1.62), V2(0.128, 1.55), V2(0.148, 1.5)], 24, 0.95, Math.PI * 2 - 1.9), material: m.body('lamellar', 0x6f6d68) });
    return { props, plumeAt: new THREE.Vector3(0, 1.965, 0) };
  }
  if (kind === 'mongol') {
    props.push({ geometry: lathe([V2(0.122, 1.69), V2(0.12, 1.74), V2(0.104, 1.79), V2(0.07, 1.83), V2(0.03, 1.852), V2(0.012, 1.87), V2(0.01, 1.905), V2(0, 1.91)]), material: steel });
    props.push({ geometry: lathe([V2(0.12, 1.695), V2(0.132, 1.62), V2(0.15, 1.545), V2(0.165, 1.5)], 24, 0.8, Math.PI * 2 - 1.6), material: m.body('lamellar', look.armorColor ?? 0x6a4024) });
    props.push({ geometry: merge([lathe([V2(0.121, 1.688), V2(0.13, 1.692), V2(0.129, 1.715), V2(0.12, 1.72)]), new THREE.BoxGeometry(0.17, 0.008, 0.05).rotateX(0.35).translate(0, 1.705, 0.135)]), material: gold });
    return { props, plumeAt: new THREE.Vector3(0, 1.9, 0) };
  }
  if (kind === 'kalpak') {
    props.push({ geometry: lathe([V2(0.115, 1.7), V2(0.125, 1.75), V2(0.1, 1.83), V2(0.06, 1.93), V2(0, 1.98)], 20), material: m.body('cloth', look.hatColor ?? 0xd8d0be, look.trim) });
    props.push({ geometry: lathe([V2(0.113, 1.69), V2(0.14, 1.7), V2(0.138, 1.76), V2(0.12, 1.755)], 20), material: m.body('cloth', 0x2b2420) });
    return { props, plumeAt: null };
  }
  // тымак и капюшон: мех — в body.ts, здесь только тулья
  props.push({ geometry: lathe([V2(0.1, 1.73), V2(0.1, 1.77), V2(0.078, 1.83), V2(0.035, 1.87), V2(0, 1.88)], 20), material: m.body('cloth', look.coat, look.trim) });
  return { props, plumeAt: null };
}

/** Султан из конского волоса */
export function plume(color: number, m: Materials): Prop {
  const strands: G[] = [];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2, s = Math.sin(a) * 0.035, c = Math.cos(a) * 0.035;
    strands.push(merge([rod([0, 0, 0], [s, 0.06, c - 0.01], 0.012, 0.018, 5), rod([s, 0.06, c - 0.01], [s * 1.6, 0.02, c - 0.09], 0.018, 0.015, 5), rod([s * 1.6, 0.02, c - 0.09], [s * 1.8, -0.17, c - 0.13], 0.015, 0.003, 5)]));
  }
  return { geometry: merge(strands), material: m.body('hair', color) };
}

export type WeaponId = 'sabre' | 'greatsabre' | 'spear' | 'mace' | 'axe' | 'bow' | 'staff';

export interface WeaponModel {
  props: Prop[];
  /** отрезок поражения вдоль +Z */
  tip: number;
  base: number;
}

/** Клинок: ромбическое сечение вдоль изогнутой линии */
function blade(len: number, width: number, curve: number, from = 0.07, thick = 0.006): G {
  const N = 18, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const z = from + len * t;
    const bend = curve * t * t; // изгиб назад, к обуху (+Y — обух, −Y — лезвие)
    const w = width * (t < 0.72 ? 1 - t * 0.1 : (1 - 0.072) * Math.pow(Math.max(0, 1 - (t - 0.72) / 0.28), 0.6)) + 0.0005;
    const th = thick * (1 - t * 0.6);
    pos.push(0, bend + w * 0.42, z, th, bend + w * 0.1, z, 0, bend - w * 0.58, z, -th, bend + w * 0.1, z);
  }
  for (let i = 0; i < N; i++)
    for (let j = 0; j < 4; j++) {
      const a = i * 4 + j, b = i * 4 + ((j + 1) % 4);
      idx.push(a, b, a + 4, b, b + 4, a + 4);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  const f = g.toNonIndexed();
  f.computeVertexNormals();
  return f;
}

export function weapon(id: WeaponId, m: Materials): WeaponModel {
  const steel = m.plain(0xd4d6d8, 0.2, 1), dark = m.plain(0x3a3a3e, 0.45, 0.9), gold = m.plain(0xc9983a, 0.35, 0.95), wood = m.plain(0x4a2f1b, 0.75), leather = m.plain(0x24140c, 0.8), hair = m.plain(0x7a1420, 0.95);
  const torus = (r: number, t: number, z: number) => new THREE.TorusGeometry(r, t, 6, 14).translate(0, 0, z);
  switch (id) {
    case 'sabre':
    case 'greatsabre': {
      const big = id === 'greatsabre';
      const L = big ? 1.25 : 0.86, w = big ? 0.085 : 0.042;
      return {
        tip: L + 0.05, base: 0.12,
        props: [
          { geometry: blade(L, w, big ? 0.2 : 0.13, 0.07, big ? 0.009 : 0.005), material: steel },
          { geometry: merge([rod([0, 0, 0.065], [0, 0, 0.08], 0.022), rod([0, -0.085, 0.07], [0, 0.085, 0.07], 0.009, 0.009, 6), new THREE.SphereGeometry(0.014, 8, 6).translate(0, 0.088, 0.07), new THREE.SphereGeometry(0.014, 8, 6).translate(0, -0.088, 0.07), new THREE.SphereGeometry(0.02, 8, 6).translate(0, -0.01, big ? -0.2 : -0.085)]), material: gold },
          { geometry: rod([0, 0, big ? -0.2 : -0.08], [0, 0, 0.065], 0.0165, 0.015), material: leather },
        ],
      };
    }
    case 'spear':
      return {
        tip: 1.42, base: 0.85,
        props: [
          { geometry: rod([0, 0, -0.85], [0, 0, 1.12], 0.0165, 0.014), material: wood },
          { geometry: merge([blade(0.27, 0.062, 0, 1.13, 0.01), rod([0, 0, 1.04], [0, 0, 1.15], 0.02, 0.014)]), material: steel },
          { geometry: merge([rod([0, 0, 1.03], [0, 0, 0.86], 0.02, 0.05, 9), torus(0.018, 0.006, 1.03)]), material: hair },
          { geometry: merge([rod([0, 0, -0.9], [0, 0, -0.82], 0.008, 0.019), torus(0.017, 0.005, 0.3), torus(0.017, 0.005, -0.3)]), material: dark },
        ],
      };
    case 'mace': {
      const fl = Array.from({ length: 7 }, (_, i) => new THREE.BoxGeometry(0.012, 0.075, 0.13).translate(0, 0.062, 0.72).rotateZ((i / 7) * Math.PI * 2));
      return {
        tip: 0.86, base: 0.5,
        props: [
          { geometry: rod([0, 0, -0.2], [0, 0, 0.7], 0.019, 0.016), material: wood },
          { geometry: merge([new THREE.SphereGeometry(0.055, 12, 10).translate(0, 0, 0.72), rod([0, 0, 0.76], [0, 0, 0.87], 0.02, 0.002), ...fl]), material: dark },
          { geometry: merge([torus(0.02, 0.007, 0.6), torus(0.02, 0.007, 0.1), torus(0.02, 0.007, -0.18)]), material: gold },
        ],
      };
    }
    case 'axe': {
      const s = new THREE.Shape();
      s.moveTo(0, -0.03);
      s.quadraticCurveTo(-0.1, -0.02, -0.17, -0.1);
      s.quadraticCurveTo(-0.215, 0.02, -0.15, 0.12);
      s.quadraticCurveTo(-0.09, 0.04, 0, 0.04);
      s.lineTo(0.05, 0.02);
      s.lineTo(0.05, -0.02);
      const head = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 8 });
      head.translate(0, 0, -0.006).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0))).translate(0, 0, 0.82);
      return {
        tip: 0.98, base: 0.6,
        props: [
          { geometry: rod([0, 0, -0.35], [0, 0, 0.9], 0.018, 0.016), material: wood },
          { geometry: head, material: steel },
          { geometry: merge([torus(0.019, 0.007, 0.72), torus(0.019, 0.007, 0.9), torus(0.019, 0.006, 0), rod([0, 0, -0.38], [0, 0, -0.33], 0.024)]), material: gold },
        ],
      };
    }
    case 'bow': {
      const pts = [[0, -0.02, -0.62], [0, -0.1, -0.54], [0, -0.02, -0.4], [0, 0.05, -0.2], [0, 0, 0], [0, 0.05, 0.2], [0, -0.02, 0.4], [0, -0.1, 0.54], [0, -0.02, 0.62]].map((p) => new THREE.Vector3(...(p as [number, number, number])));
      const tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.013, 6);
      const str = rod([0, -0.06, -0.6], [0, -0.06, 0.6], 0.002, 0.002, 4);
      return { tip: 0.4, base: 0, props: [{ geometry: tube.toNonIndexed(), material: wood }, { geometry: str, material: m.plain(0xd8cfb8, 0.9) }] };
    }
    case 'staff':
      return { tip: 1, base: 0, props: [{ geometry: rod([0, 0, -1.0], [0, 0, 0.75], 0.018, 0.024), material: wood }, { geometry: merge([new THREE.TorusGeometry(0.06, 0.012, 6, 14).rotateY(Math.PI / 2).translate(0, 0, 0.8)]), material: gold }] };
  }
}

/** Круглый щит (қалқан): выпуклый диск с орнаментом. Лицевая сторона — +Y */
export function shield(color: number, trim: number, m: Materials, r = 0.31): Prop[] {
  const disc = new THREE.LatheGeometry([V2(0, 0.075), V2(r * 0.4, 0.066), V2(r * 0.75, 0.04), V2(r, 0.0), V2(r * 0.98, -0.012), V2(r * 0.6, 0.02), V2(0, 0.045)], 32);
  // развёртка: угол × радиус — орнамент идёт по кругу
  const p = disc.attributes.position, uv = disc.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const q = Math.hypot(p.getX(i), p.getZ(i)) / r;
    uv.setXY(i, uv.getX(i), Math.min(0.97, Math.max(0.03, q * 1.35 - 0.38)));
  }
  const rim = new THREE.TorusGeometry(r, 0.012, 6, 36).rotateX(Math.PI / 2);
  const umbo = new THREE.LatheGeometry([V2(0, 0.135), V2(0.03, 0.125), V2(0.06, 0.09), V2(0.085, 0.066), V2(0.09, 0.055)], 18);
  const studs = Array.from({ length: 8 }, (_, i) => new THREE.SphereGeometry(0.012, 6, 5).translate(Math.sin((i / 8) * 6.283) * r * 0.86, 0.03, Math.cos((i / 8) * 6.283) * r * 0.86));
  return [
    { geometry: disc, material: m.fabric(color, trim, [5, 1]) },
    { geometry: merge([rim, umbo, ...studs]), material: m.plain(0xb08a48, 0.38, 0.95) },
  ];
}
