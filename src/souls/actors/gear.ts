// Шлемы, оружие и щиты. Геометрия шлемов — в координатах позы привязки, оружия — рукоять в нуле, клинок по +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Materials } from '../engine/materials';
import type { HatId, Look } from './body';

type G = THREE.BufferGeometry;
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

export function merge(list: G[]): G {
  const flat = list.map((g) => (g.index ? g.toNonIndexed() : g));
  // развёртка нужна не всем: если её нет у части — дополняем нулями
  if (flat.some((g) => g.attributes.uv) && !flat.every((g) => g.attributes.uv))
    for (const g of flat) if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  return mergeGeometries(flat)!;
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
  const N = Math.PI * 2;
  /** завеса на шее и щеках, открытая спереди */
  const veil = (r0: number, r1: number, y0: number, y1: number, open: number, mat: THREE.Material) => props.push({ geometry: lathe([V2(r0, y0), V2((r0 + r1) / 2, (y0 + y1) / 2 + 0.015), V2(r1, y1)], 26, open, N - open * 2), material: mat });
  const bowl = (r: number, y: number, h: number, mat: THREE.Material, z = 1) => props.push({ geometry: lathe([V2(r, y), V2(r * 1.01, y + h * 0.25), V2(r * 0.93, y + h * 0.55), V2(r * 0.7, y + h * 0.82), V2(r * 0.35, y + h * 0.97), V2(0, y + h)]).scale(1, 1, z), material: mat });
  switch (kind) {
    case 'saka': { // высокая островерхая шапка саков-тиграхауда
      const felt = m.body('cloth', look.hatColor ?? 0x8c2a1c, look.trim);
      props.push({ geometry: lathe([V2(0.114, 1.685), V2(0.116, 1.74), V2(0.1, 1.82), V2(0.066, 1.94), V2(0.034, 2.07), V2(0.012, 2.17), V2(0, 2.19)], 24), material: felt });
      veil(0.113, 0.13, 1.72, 1.53, 1, felt);
      const plates = Array.from({ length: 9 }, (_, i) => { const a = -1.1 + (i / 8) * 2.2; return new THREE.ConeGeometry(0.016, 0.05, 4).translate(Math.sin(a) * 0.117, 1.75, Math.cos(a) * 0.117); });
      props.push({ geometry: merge([lathe([V2(0.115, 1.69), V2(0.121, 1.694), V2(0.121, 1.722), V2(0.115, 1.727)]), ...plates, rod([0.05, 1.8, 0.085], [0.028, 2.04, 0.026], 0.004), rod([-0.05, 1.8, 0.085], [-0.028, 2.04, 0.026], 0.004), new THREE.SphereGeometry(0.014, 8, 6).translate(0, 2.19, 0)]), material: gold });
      return { props, plumeAt: null };
    }
    case 'tiara': { // мягкий персидский башлык
      const felt = m.body('cloth', look.hatColor ?? 0xc8a050, look.trim);
      props.push({ geometry: lathe([V2(0.112, 1.69), V2(0.118, 1.75), V2(0.108, 1.82), V2(0.07, 1.87), V2(0, 1.885)], 22), material: felt });
      props.push({ geometry: new THREE.SphereGeometry(0.05, 12, 8).scale(1, 0.7, 1.3).translate(0, 1.87, 0.05), material: felt });
      veil(0.112, 0.15, 1.72, 1.47, 0.72, felt);
      props.push({ geometry: lathe([V2(0.114, 1.7), V2(0.121, 1.704), V2(0.12, 1.724), V2(0.114, 1.728)]), material: gold });
      return { props, plumeAt: null };
    }
    case 'corinthian': { // закрытый греческий шлем с гребнем
      props.push({ geometry: lathe([V2(0.12, 1.6), V2(0.118, 1.68), V2(0.121, 1.74), V2(0.112, 1.8), V2(0.08, 1.85), V2(0.035, 1.874), V2(0, 1.878)], 30, 0.62, N - 1.24).scale(1, 1, 1.05), material: steel });
      props.push({ geometry: lathe([V2(0.121, 1.715), V2(0.122, 1.74), V2(0.112, 1.8), V2(0.08, 1.85), V2(0, 1.878)], 14, -0.64, 1.28).scale(1, 1, 1.05), material: steel });
      const cheek = (s: number) => new THREE.BoxGeometry(0.036, 0.13, 0.008).rotateY(s * 0.42).translate(s * 0.046, 1.625, 0.118);
      props.push({ geometry: merge([cheek(1), cheek(-1), new THREE.BoxGeometry(0.015, 0.075, 0.01).translate(0, 1.685, 0.131)]), material: steel });
      if (look.plume !== undefined) {
        const arc = new THREE.Shape();
        arc.absarc(0, 0, 0.2, -0.5, Math.PI * 0.72, false);
        arc.absarc(0, 0, 0.125, Math.PI * 0.72, -0.5, true);
        props.push({ geometry: new THREE.ExtrudeGeometry(arc, { depth: 0.032, bevelEnabled: false, curveSegments: 26 }).translate(0, 0, -0.016).rotateY(Math.PI / 2).translate(0, 1.755, 0), material: m.body('hair', look.plume) });
      }
      return { props, plumeAt: null };
    }
    case 'kabuto': { // самурайский шлем: рёбра, назатыльник-сикоро, рога-маэдатэ
      const lac = m.body('metal', look.hatColor ?? 0x1c1a20);
      bowl(0.122, 1.7, 0.17, lac);
      for (let i = 0; i < 4; i++) props.push({ geometry: lathe([V2(0.122 + i * 0.02, 1.715 - i * 0.04), V2(0.148 + i * 0.022, 1.668 - i * 0.04)], 24, 0.85, N - 1.7), material: i % 2 ? m.body('cloth', look.trim) : lac });
      props.push({ geometry: new THREE.CylinderGeometry(0.17, 0.122, 0.008, 18, 1, true, -0.9, 1.8).rotateX(0.28).translate(0, 1.703, 0.018), material: lac });
      const horn = (s: number) => merge([rod([0.016 * s, 1.75, 0.125], [0.07 * s, 1.86, 0.14], 0.013, 0.012, 4), rod([0.07 * s, 1.86, 0.14], [0.095 * s, 2.0, 0.115], 0.012, 0.002, 4)]);
      const ribs = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * N, sn = Math.sin(a), c = Math.cos(a); return rod([sn * 0.121, 1.74, c * 0.121], [sn * 0.04, 1.864, c * 0.04], 0.003, 0.002, 4); });
      props.push({ geometry: merge([...(look.scale && look.scale > 1 || look.id === 'jhero' ? [horn(1), horn(-1)] : []), new THREE.CylinderGeometry(0.02, 0.02, 0.01, 12).rotateX(Math.PI / 2).translate(0, 1.76, 0.126), ...ribs]), material: gold });
      // маска-мэмпо
      props.push({ geometry: lathe([V2(0.083, 1.655), V2(0.09, 1.6), V2(0.06, 1.545)], 14, -1.2, 2.4).scale(1, 1, 1.25), material: m.body('metal', 0x3a1614) });
      return { props, plumeAt: null };
    }
    case 'jingasa': // коническая шляпа асигару
      props.push({ geometry: lathe([V2(0.235, 1.715), V2(0.228, 1.73), V2(0.12, 1.8), V2(0.03, 1.86), V2(0, 1.866)], 26), material: m.body('metal', look.hatColor ?? 0x2a221e) }, { geometry: new THREE.CylinderGeometry(0.022, 0.022, 0.004, 14).rotateX(1.05).translate(0, 1.795, 0.135), material: gold });
      return { props, plumeAt: null };
    case 'kettle': // широкополый шлем пехотинца
      bowl(0.116, 1.72, 0.15, steel);
      props.push({ geometry: lathe([V2(0.115, 1.735), V2(0.14, 1.722), V2(0.195, 1.688), V2(0.193, 1.682), V2(0.138, 1.714), V2(0.112, 1.726)], 30), material: steel });
      veil(0.108, 0.15, 1.72, 1.49, 0.78, m.body('mail', 0x77756f));
      return { props, plumeAt: null };
    case 'nasal': { // конический шлем с наносником
      props.push({ geometry: lathe([V2(0.117, 1.69), V2(0.116, 1.735), V2(0.1, 1.8), V2(0.066, 1.865), V2(0.026, 1.92), V2(0, 1.945)]), material: steel });
      props.push({ geometry: merge([lathe([V2(0.117, 1.688), V2(0.123, 1.692), V2(0.123, 1.71), V2(0.117, 1.714)]), new THREE.BoxGeometry(0.02, 0.1, 0.008).translate(0, 1.668, 0.121)]), material: m.body('metal', look.trim) });
      veil(0.113, 0.152, 1.72, 1.48, 0.7, m.body('mail', 0x77756f));
      return { props, plumeAt: new THREE.Vector3(0, 1.93, 0) };
    }
    case 'greathelm': { // рыцарский топфхельм
      props.push({ geometry: lathe([V2(0.118, 1.545), V2(0.13, 1.62), V2(0.128, 1.77), V2(0.112, 1.835), V2(0, 1.85)], 26).scale(1, 1, 1.1), material: steel });
      const slit = [-1, 1].map((q) => new THREE.BoxGeometry(0.07, 0.011, 0.012).rotateY(q * 0.32).translate(q * 0.045, 1.69, 0.135));
      const holes = Array.from({ length: 8 }, (_, i) => new THREE.SphereGeometry(0.006, 5, 4).translate((i % 4) * 0.018 + 0.022, 1.62 - Math.floor(i / 4) * 0.022, 0.132));
      props.push({ geometry: merge([...slit, ...holes]), material: m.plain(0x050505, 1) }, { geometry: merge([new THREE.BoxGeometry(0.016, 0.26, 0.008).translate(0, 1.69, 0.142), new THREE.BoxGeometry(0.15, 0.014, 0.008).translate(0, 1.712, 0.138)]), material: gold });
      return { props, plumeAt: new THREE.Vector3(0, 1.84, 0) };
    }
    case 'nemes': { // египетский платок с полосами
      const a = m.body('cloth', look.hatColor ?? 0x1c4a8a), b = m.body('cloth', look.trim);
      const ring = (y0: number, y1: number, r0: number, r1: number, mat: THREE.Material) => props.push({ geometry: lathe([V2(r0, y0), V2(r1, y1)], 24, 0.72, N - 1.44), material: mat });
      props.push({ geometry: lathe([V2(0.11, 1.72), V2(0.114, 1.76), V2(0.1, 1.815), V2(0.06, 1.85), V2(0, 1.86)], 24), material: a });
      for (let i = 0; i < 9; i++) ring(1.74 - i * 0.03, 1.71 - i * 0.03, 0.113 + Math.min(i, 6) * 0.006, 0.119 + Math.min(i, 6) * 0.006, i % 2 ? b : a);
      for (const q of [-1, 1]) for (let i = 0; i < 6; i++) props.push({ geometry: new THREE.BoxGeometry(0.06, 0.028, 0.016).translate(q * 0.105, 1.5 - i * 0.028, 0.095 + i * 0.006), material: i % 2 ? b : a });
      props.push({ geometry: merge([lathe([V2(0.112, 1.715), V2(0.118, 1.718), V2(0.118, 1.738), V2(0.112, 1.742)]), rod([0, 1.735, 0.115], [0, 1.79, 0.135], 0.009, 0.013, 6)]), material: gold });
      return { props, plumeAt: null };
    }
    case 'turban': // шлем, обёрнутый чалмой
      props.push({ geometry: lathe([V2(0.1, 1.76), V2(0.09, 1.82), V2(0.05, 1.885), V2(0.014, 1.93), V2(0.006, 1.985), V2(0, 1.99)]), material: steel });
      props.push({ geometry: merge([0, 1, 2, 3].map((i) => new THREE.TorusGeometry(0.103 - i * 0.004, 0.03, 8, 26).rotateX(Math.PI / 2 + (i % 2 ? 0.16 : -0.13)).rotateY(i * 1.3).translate(0, 1.725 + i * 0.021, 0))), material: m.body('cloth', look.armorColor && look.armor === 'none' ? look.armorColor : 0xe6dfd0, 0xe6dfd0) });
      return { props, plumeAt: new THREE.Vector3(0, 1.97, 0) };
    case 'tugu': { // корейский шлем: козырёк, шпиль, стёганая завеса с заклёпками
      props.push({ geometry: lathe([V2(0.115, 1.7), V2(0.114, 1.76), V2(0.09, 1.83), V2(0.045, 1.875), V2(0.012, 1.89), V2(0.008, 1.99), V2(0, 2.0)]), material: steel });
      const quilt = m.body('cloth', look.coat, look.trim);
      veil(0.113, 0.165, 1.72, 1.47, 0.62, quilt);
      const studs: G[] = [];
      for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) { const a = 0.75 + (i / 12) * (N - 1.5), r = 0.13 + j * 0.017; studs.push(new THREE.SphereGeometry(0.006, 5, 4).translate(Math.sin(a) * r, 1.66 - j * 0.06, Math.cos(a) * r)); }
      props.push({ geometry: merge([lathe([V2(0.115, 1.698), V2(0.121, 1.702), V2(0.121, 1.722), V2(0.115, 1.726)]), new THREE.CylinderGeometry(0.165, 0.116, 0.007, 16, 1, true, -0.8, 1.6).rotateX(0.3).translate(0, 1.7, 0.018), ...studs]), material: gold });
      return { props, plumeAt: new THREE.Vector3(0, 1.98, 0) };
    }
    case 'crown': // обруч правителя
      props.push({ geometry: merge([lathe([V2(0.107, 1.735), V2(0.112, 1.738), V2(0.114, 1.768), V2(0.108, 1.77)]), ...Array.from({ length: 8 }, (_, i) => new THREE.ConeGeometry(0.013, 0.045, 4).translate(Math.sin(i * 0.785) * 0.111, 1.788, Math.cos(i * 0.785) * 0.111))]), material: gold });
      return { props, plumeAt: null };
    case 'bare':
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

export type WeaponId = 'katana' | 'odachi' | 'sword' | 'greatsword' | 'xiphos' | 'khopesh' | 'glaive' | 'sabre' | 'greatsabre' | 'spear' | 'mace' | 'axe' | 'bow' | 'staff';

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
    case 'katana':
    case 'odachi': {
      const big = id === 'odachi', L = big ? 1.22 : 0.86, h = big ? -0.3 : -0.17;
      return {
        tip: L + 0.05, base: 0.12,
        props: [
          { geometry: blade(L, big ? 0.05 : 0.034, big ? 0.13 : 0.07, 0.07, 0.006), material: steel },
          { geometry: merge([rod([0, 0, 0.055], [0, 0, 0.064], 0.038, 0.038, 14), torus(0.016, 0.005, 0.048), rod([0, 0, h - 0.01], [0, 0, h + 0.02], 0.018)]), material: gold },
          { geometry: rod([0, 0, h], [0, 0, 0.055], 0.016, 0.015), material: m.plain(0x1c2434, 0.85) },
        ],
      };
    }
    case 'sword':
    case 'greatsword':
    case 'xiphos': {
      const big = id === 'greatsword', short = id === 'xiphos';
      const L = big ? 1.24 : short ? 0.62 : 0.88, w = big ? 0.078 : short ? 0.062 : 0.052, h = big ? -0.26 : -0.09, g = big ? 0.16 : short ? 0.055 : 0.11;
      return {
        tip: L + 0.05, base: 0.12,
        props: [
          { geometry: blade(L, w, 0, 0.07, big ? 0.01 : 0.008), material: steel },
          { geometry: merge([rod([0, -g, 0.068], [0, g, 0.068], 0.011, 0.011, 6), new THREE.SphereGeometry(big ? 0.032 : 0.024, 10, 8).scale(0.6, 1, 1).translate(0, 0, h - 0.012), torus(0.017, 0.004, h + 0.04)]), material: gold },
          { geometry: rod([0, 0, h], [0, 0, 0.065], 0.0165, 0.015), material: leather },
        ],
      };
    }
    case 'khopesh': { // египетский серповидный меч
      const s = new THREE.Shape();
      s.moveTo(-0.014, 0.05);
      s.lineTo(-0.014, 0.3);
      s.bezierCurveTo(-0.15, 0.42, -0.13, 0.66, 0.03, 0.74);
      s.bezierCurveTo(-0.055, 0.64, -0.055, 0.46, 0.014, 0.33);
      s.lineTo(0.014, 0.05);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 12 });
      g.translate(0, 0, -0.004).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
      return { tip: 0.78, base: 0.25, props: [{ geometry: g, material: m.plain(0xd8a860, 0.28, 1) }, { geometry: rod([0, 0, -0.1], [0, 0, 0.06], 0.017, 0.015), material: leather }, { geometry: merge([torus(0.017, 0.006, 0.055), torus(0.02, 0.008, -0.1)]), material: gold }] };
    }
    case 'glaive': // длинный изогнутый клинок на древке (нагината, водэдо)
      return {
        tip: 1.5, base: 0.85,
        props: [
          { geometry: rod([0, 0, -0.85], [0, 0, 1.0], 0.0175, 0.0155), material: wood },
          { geometry: blade(0.52, 0.066, 0.12, 0.99, 0.008), material: steel },
          { geometry: merge([rod([0, 0, 0.93], [0, 0, 1.02], 0.021, 0.019), torus(0.026, 0.006, 0.99), torus(0.018, 0.005, 0.25), rod([0, 0, -0.9], [0, 0, -0.83], 0.01, 0.02)]), material: gold },
        ],
      };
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
export type ShieldShape = 'round' | 'aspis' | 'heater' | 'tall';
export function shield(color: number, trim: number, m: Materials, shape: ShieldShape = 'round'): Prop[] {
  if (shape === 'heater' || shape === 'tall') {
    // щит-«капля» рыцаря и египетский щит с круглым верхом: «верх» смотрит вдоль −Z кисти
    const s = new THREE.Shape(), w = shape === 'heater' ? 0.25 : 0.24, h = shape === 'heater' ? 0.33 : 0.42;
    if (shape === 'heater') {
      s.moveTo(-w, h * 0.75);
      s.quadraticCurveTo(0, h * 0.9, w, h * 0.75);
      s.quadraticCurveTo(w * 1.02, -h * 0.35, 0, -h);
      s.quadraticCurveTo(-w * 1.02, -h * 0.35, -w, h * 0.75);
    } else {
      s.moveTo(-w, -h);
      s.lineTo(w, -h);
      s.lineTo(w, h * 0.45);
      s.absarc(0, h * 0.45, w, 0, Math.PI, false);
    }
    const bend = (g: G) => {
      const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) - q.getX(i) ** 2 * 1.5);
      g.computeVertexNormals();
      return g.rotateX(-Math.PI / 2).rotateY(Math.PI / 2);
    };
    const pts = s.getPoints(14).map((v) => new THREE.Vector3(v.x, v.y, 0.03));
    const face = new THREE.ExtrudeGeometry(s, { depth: 0.018, bevelEnabled: false, curveSegments: 12 });
    const uv = face.attributes.uv, ps = face.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, ps.getX(i) / (w * 2) + 0.5, Math.min(0.97, Math.max(0.03, ps.getY(i) / (h * 2) + 0.5)));
    const cross = shape === 'heater' ? [new THREE.BoxGeometry(0.03, h * 1.5, 0.006).translate(0, -0.02, 0.024), new THREE.BoxGeometry(w * 1.7, 0.03, 0.006).translate(0, 0.05, 0.024)] : [new THREE.CylinderGeometry(0.05, 0.06, 0.02, 14).rotateX(Math.PI / 2).translate(0, 0, 0.028)];
    return [{ geometry: bend(face), material: m.fabric(color, trim, [1, 1]) }, { geometry: bend(merge([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 50, 0.01, 5, true), ...cross])), material: m.plain(shape === 'heater' ? trim : 0xb08a48, 0.4, 0.9) }];
  }
  const r = shape === 'aspis' ? 0.41 : 0.31;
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
