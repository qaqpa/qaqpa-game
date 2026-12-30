// Залы на вершине «Шежіре тауы»: костёр, статуи и круг қақп, ведущих в прошлое.
import * as THREE from 'three';
import { CLIPS, sample } from '../actors/clips';
import { merge } from '../actors/gear';
import { F, POSE_SIZE, STANCE } from '../actors/pose';
import { fbm, ridge, smooth } from '../engine/noise';
import type { Level, LevelDef } from './level';
import type { KitId } from '../actors/looks';
import type { OrnamentId } from '../engine/textures';
import { archSlab, archTrim, balbal, rock, wornBox } from './shapes';
import { stoneStatue } from './statues';

export interface Gate {
  /** метка уровня: portal:<глава>, country:<страна> или portal:world */
  mark: string;
  a: number;
  /** цвет завесы и огня; функция — если зависит от прогресса */
  glow: number | (() => number);
  cloth?: [number, number];
  style?: OrnamentId;
}
interface Summit {
  id: string;
  R: number;
  gates: Gate[];
  statues: { kit: KitId; a: number; pose: 'guard' | 'lift' | 'calm' | 'sword' }[];
  look: LevelDef['look'];
  /** с какого угла начинаются балбалы вдоль края */
  stones: number;
}

const NIGHT: LevelDef['look'] = {
  sky: { top: 0x050a1c, horizon: 0x24344e, glow: 0x5a78a8, sun: 0xcfe0ff, sunSize: 0.00075, clouds: 0.36, cloudDark: 0x0a1020, cloudLit: 0x3c506e, stars: 1.6 },
  sunDir: [0.34, 0.36, 0.86],
  sun: { color: 0x9dbcf0, power: 2.1 },
  env: 1.25,
  hemi: { sky: 0x4a6694, ground: 0x1c1a22, power: 1.05 },
  fogColor: 0x1a2740,
  fogSun: 0x5878a4,
  fog: [0.055, 0.2, -7, 0.0035],
  wind: [0.9, 0.35],
  grade: { exposure: 1.3, shadows: 0x5a6c98, lights: 0x9a917c, saturation: 0.95, contrast: 0.32, bloom: 0.16, rays: 0.5 },
  weather: 'snow',
};

/** Каменная вершина с костром и кругом врат: общий рисунок для зала Шежіре и Зала народов */
export const summit = (o: Summit): LevelDef => ({
  id: o.id,
  bounds: [-72, -72, 72, 72],
  walled: false,
  paths: [[[0, -19, 3], [0, -8, 6], [0, 2, o.R], [0, 3, o.R]]],
  look: o.look,
  height: (x, z, d) => {
    const n = fbm(x * 0.07, z * 0.07, 3) * 0.55 * smooth(-3, 2, d) + fbm(x * 0.3, z * 0.3, 1) * 0.06;
    const drop = smooth(2.5, 17, d) * (15 + ridge(x * 0.05, z * 0.05, 2) * 13);
    const crag = smooth(1, 4, d) * (1 - smooth(4, 9, d)) * ridge(x * 0.16, z * 0.16) * 1.7;
    return n - drop + crag;
  },
  mix: (x, z, d) => {
    const c = Math.hypot(x, z - 0.5);
    const path = Math.max(smooth(6.5, 3.5, c), smooth(2.6, 1.2, Math.abs(x)) * smooth(2, -4, z));
    return [1 - path * 0.7, path * 1.2, smooth(-1, 3, d)];
  },
  ground: { surfaces: ['grass', 'path', 'rock'], tints: [0x9aa6b0, 0xa8a8ac, 0xb4bccb], wet: 0 },
  grass: { low: 0x10160f, high: 0x5c6a58, height: 0.42, radius: 26, count: 15000, where: (x, z, d) => (d > 4 ? 0 : 0.75 * smooth(4, 7, Math.hypot(x, z - 0.5)) * smooth(1.4, 3, Math.abs(x) + (z > -3 ? 3 : 0))) },
  start: [0, -15, 0],
  campfires: [{ id: o.id, x: 0, z: 0.5 }],
  pages: [],
  spawns: [],
  build(l: Level) {
    const m = l.m;
    const stone = m.world({ surface: 'stone', scale: 3.2, tint: 0xc4c8d2, top: 0x9fb0c6, topAmount: 0.5 });
    const cliff = m.world({ surface: 'rock', scale: 4, tint: 0xaab2c2, top: 0x9fb0c6, topAmount: 0.55 });
    const at = (a: number, r = o.R): [number, number] => [Math.sin(a) * r, Math.cos(a) * r];

    // ── қақпы ──
    for (const p of o.gates) {
      const [x, z] = at(p.a);
      const glow = typeof p.glow === 'function' ? p.glow() : p.glow;
      m.setStyle(p.style ?? 'steppe');
      const tile = m.fabric(...(p.cloth ?? [0x123a6a, 0xd0b060]), [1, 1]);
      const y0 = -0.15, ry = p.a + Math.PI;
      const g = merge([archSlab(5.4, 7.2, 1.3, 2.9, 5), wornBox(1.5, 8, 1.7, 3 + p.a, 0, 0.1).translate(-3.1, 0, 0), wornBox(1.5, 8, 1.7, 5 + p.a, 0, 0.1).translate(3.1, 0, 0), wornBox(8.4, 0.35, 3.4, 8, 0, 0).translate(0, 0, 0)]);
      l.add(g, stone, x, z, { y: y0, ry });
      l.add(archTrim(2.9, 5, 0.42, 0.73), tile, x, z, { y: y0, ry });
      l.add(archTrim(2.9, 5, 0.42, -0.73), tile, x, z, { y: y0, ry, shadow: false });
      for (const s of [-1, 1]) l.box(x + Math.cos(ry) * 2.7 * s, z - Math.sin(ry) * 2.7 * s, 1.25, 0.9, ry, 8);
      const veil = l.makeVeil(x, z, ry, 2.9, 4.9, glow);
      veil.name = p.mark;
      l.marks.push({ id: p.mark, pos: new THREE.Vector3(...[x - Math.sin(p.a) * 1.9, l.heightAt(x, z), z - Math.cos(p.a) * 1.9] as [number, number, number]) });
      // жаровни у врат
      for (const s of [-1, 1]) {
        const bx = x + Math.cos(p.a) * 4.6 * s - Math.sin(p.a) * 1.2, bz = z - Math.sin(p.a) * 4.6 * s - Math.cos(p.a) * 1.2;
        l.add(wornBox(0.7, 1.1, 0.7, bx), stone, bx, bz, { ry });
        l.circle(bx, bz, 0.5, 1.4);
        l.fire(bx, 1.05, bz, 0.62, 0.55, glow);
      }
    }
    m.setStyle('steppe');

    // ── статуи героев между вратами ──
    const rest = new Float32Array(POSE_SIZE);
    rest.set(STANCE.calm);
    const guard = (p: Float32Array) => {
      p.set([-0.06, -0.06, 0.34], F.hR);
      p.set([0.02, -1, 0.06], F.wR);
      p.set([0.06, -0.02, 0.34], F.hL);
    };
    const lift = new Float32Array(POSE_SIZE);
    sample(CLIPS.light3, 0.34, lift);
    for (const s of o.statues) {
      const [x, z] = at(s.a, o.R - 0.5);
      l.add(wornBox(1.7, 1.5, 1.7, s.a * 9, 0, 0.06), stone, x, z, { ry: s.a, y: -0.1 });
      l.add(stoneStatue(s.kit, s.pose === 'lift' ? lift : s.pose === 'sword' ? STANCE.sword : rest, m, s.pose === 'guard' ? guard : undefined), stone, x, z, { y: 1.35, ry: s.a + Math.PI, s: 1.75 });
      l.box(x, z, 0.95, 0.95, s.a, 5);
    }

    // балбалы вдоль тропы и по краю
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1, z = -15 + Math.floor(i / 2) * 4.2;
      l.add(balbal(i + 1), cliff, side * 3.4, z, { ry: side > 0 ? -Math.PI / 2 + 0.3 : Math.PI / 2 - 0.3, rz: (i % 3 - 1) * 0.05, y: -0.1 });
      l.circle(side * 3.4, z, 0.35, 2);
    }
    for (let i = 0; i < 12; i++) {
      const a = o.stones + i * 0.36;
      if (a > Math.PI * 2 - o.stones) break;
      const x = Math.sin(a) * (o.R + 1.1), z = 2 + Math.cos(a) * (o.R + 1.1);
      if (Math.abs(x) < 4) continue;
      l.add(balbal(20 + i), cliff, x, z, { ry: a + Math.PI, y: -0.15, rz: ((i * 7) % 5 - 2) * 0.04 });
    }
    // скалы вокруг вершины
    const r = l.rand;
    for (let v = 0; v < 3; v++)
      l.scatter(rock(v + 3, v === 2 ? 1 : 0, 2), cliff, Array.from({ length: 26 }, () => {
        const a = r() * 6.28, d = o.R + 3 + r() * 22;
        return { x: Math.sin(a) * d, z: 2 + Math.cos(a) * d, y: -0.4, ry: r() * 6.28, s: 0.6 + r() * r() * 4.2 };
      }).filter((p) => !(p.z < -14 && Math.abs(p.x) < 6)));
    // дальние хребты
    l.scatter(rock(9, 1, 4), cliff, Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * 6.28 + r() * 0.2, d = 58 + r() * 9;
      return { x: Math.sin(a) * d, z: Math.cos(a) * d, y: -14, ry: r() * 6.28, s: [13 + r() * 9, 10 + r() * 12, 13 + r() * 9] as [number, number, number] };
    }), false);
    l.marks.push({ id: 'npc', pos: new THREE.Vector3(2.1, l.heightAt(2.1, 1.7), 1.7) });
  },
});

/** Зал Шежіре: четыре главы Казахстана по порядку времени и врата в Зал народов */
export const hub = summit({
  id: 'hub',
  R: 17.5,
  look: NIGHT,
  stones: 1.95,
  gates: [
    { mark: 'portal:tomyris', a: -1.44, glow: 0xffc040 },
    { mark: 'portal:otrar', a: -0.72, glow: 0xff7a34 },
    { mark: 'portal:orbulak', a: 0, glow: 0x8fc8ff },
    { mark: 'portal:steppe', a: 0.72, glow: 0xffd070 },
    { mark: 'portal:world', a: 1.44, glow: 0xa8f0c8, cloth: [0x1a5a4a, 0xe0c878], style: 'star' },
  ],
  statues: [
    { kit: 'tomyris', a: -1.08, pose: 'calm' },
    { kit: 'hero', a: -0.36, pose: 'guard' },
    { kit: 'abylai', a: 0.36, pose: 'lift' },
    { kit: 'aksakal', a: 1.08, pose: 'calm' },
  ],
});
