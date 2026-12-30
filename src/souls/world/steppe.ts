// Степь поединка: закат, ковыль, аул и два войска друг против друга. Глава об Әбілмансуре и Шарыше.
import * as THREE from 'three';
import { merge, rod } from '../actors/gear';
import { STANCE } from '../actors/pose';
import { clamp, fbm, ridge, smooth } from '../engine/noise';
import type { Level, LevelDef, PathPoint } from './level';
import { balbal, brazier, cart, dome, rock, stakes, wornBox, yurt } from './shapes';
import { crowdMan } from './statues';

const MAIN: PathPoint[] = [[0, -8, 13, 0], [0, 12, 14, 0], [10, 44, 12, 1.4], [26, 72, 13, 2.6], [22, 104, 13, 1.6], [2, 132, 12, 0.6], [0, 152, 9, 0.6], [0, 178, 21, 0.4], [0, 188, 21, 0.4]];
const KURGAN: PathPoint[] = [[24, 74, 8, 2.6], [50, 82, 6, 3.4], [62, 96, 9, 6]];
const PATHS = [MAIN, KURGAN];

export const steppe: LevelDef = {
  id: 'steppe',
  hero: 'abylai',
  bounds: [-84, -60, 112, 260],
  walled: false,
  paths: PATHS,
  look: {
    sky: { top: 0x2c3a6a, horizon: 0xc89070, glow: 0xff9a3c, sun: 0xffc070, sunSize: 0.0011, clouds: 0.5, cloudDark: 0x4a3048, cloudLit: 0xffa468, stars: 0 },
    sunDir: [-0.34, 0.17, 0.92],
    sun: { color: 0xffb070, power: 5.6 },
    env: 0.85,
    hemi: { sky: 0x8a80b0, ground: 0x7a5228, power: 0.75 },
    fogColor: 0x7c6468,
    fogSun: 0xe89a58,
    fog: [0.013, 0.12, 0, 0.0028],
    wind: [1.5, 0.5],
    grade: { exposure: 0.95, shadows: 0x5e6898, lights: 0xac9672, saturation: 0.95, contrast: 0.34, bloom: 0.13, rays: 1 },
    weather: 'leaves',
  },
  height: (x, z, d, y) => y + fbm(x * 0.03, z * 0.03, 4) * 1.3 + fbm(x * 0.14, z * 0.14, 1) * 0.22 + smooth(0, 26, d) * (4.5 + fbm(x * 0.02, z * 0.02, 8) * 4) + smooth(26, 60, d) * ridge(x * 0.03, z * 0.03, 2) * 9,
  mix: (x, z, d) => {
    let t = 1e9;
    for (let i = 0; i < MAIN.length - 1; i++) {
      const [ax, az] = MAIN[i], [bx, bz] = MAIN[i + 1], dx = bx - ax, dz = bz - az, u = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1);
      t = Math.min(t, Math.hypot(x - ax - dx * u, z - az - dz * u));
    }
    const arena = smooth(17, 11, Math.hypot(x, z - 183));
    const p = Math.max(smooth(2.6, 0.9, t + fbm(x * 0.3, z * 0.3, 2) * 1.4), arena);
    return [1, p * 1.05, smooth(30, 50, d) * 0.6];
  },
  ground: { surfaces: ['grass', 'path', 'rock'], tints: [0xe0c088, 0xd8b890, 0xb8a894], wet: 0 },
  grass: {
    low: 0x3a2c12, high: 0xe0b460, height: 0.82, radius: 42, count: 42000,
    where: (x, z, d) => {
      const w = steppe.mix(x, z, d)[1];
      return clamp(1 - w * 1.2, 0, 1) * smooth(40, 20, d) * clamp(0.75 + fbm(x * 0.1, z * 0.1, 3), 0, 1);
    },
  },
  start: [0, -4, 0],
  campfires: [{ id: 'steppe_aul', x: 0, z: 8 }, { id: 'steppe_road', x: 20, z: 100 }],
  pages: [{ id: 'p_step_1', x: -8, z: 16 }, { id: 'p_step_2', x: 63, z: 98 }, { id: 'p_step_3', x: 31, z: 80 }, { id: 'p_step_4', x: -6, z: 140 }],
  spawns: [
    { kit: 'dzSword', type: 'sword', x: 8, z: 40, yaw: Math.PI },
    { kit: 'dzSpear', type: 'spear', x: 14, z: 46, yaw: Math.PI },
    { kit: 'dzArcher', type: 'archer', x: 22, z: 62, yaw: Math.PI },
    { kit: 'dzSword', type: 'sword', x: 30, z: 70, yaw: -2.4 },
    { kit: 'dzSpear', type: 'spear', x: 46, z: 81, yaw: -1.6 },
    { kit: 'dzHeavy', type: 'heavy', x: 60, z: 93, yaw: -2.2, elite: true },
    { kit: 'dzSword', type: 'sword', x: 14, z: 116, yaw: 2.6 },
    { kit: 'dzSword', type: 'sword', x: 9, z: 121, yaw: 2.4 },
    { kit: 'dzArcher', type: 'archer', x: 2, z: 130, yaw: 2.8 },
    { kit: 'dzHeavy', type: 'heavy', x: -2, z: 137, yaw: Math.PI },
  ],
  boss: { x: 0, z: 183, r: 20, gate: { x: 0, z: 154, yaw: 0, w: 19, h: 6.5 } },

  build(l: Level) {
    const m = l.m, r = l.rand;
    const cliff = m.world({ surface: 'rock', scale: 3.4, tint: 0xd8c0a4, top: 0x6a5428, topAmount: 0.5 });
    const stone = m.world({ surface: 'stone', scale: 2.6, tint: 0xd8c4a8 });
    const mud = m.world({ surface: 'brick', scale: 2.6, tint: 0xe0c0a0 });
    const wood = m.world({ surface: 'wood', scale: 1.5, tint: 0xb89a80 });
    const iron = m.plain(0x2c2622, 0.55, 0.8);
    const felt = m.world({ surface: 'plaster', scale: 2.6, tint: 0xf0e6d4 });

    // ── аул Төле би ──
    const big = yurt(3.4), small = yurt(2.5);
    for (const [x, z, a, g] of [[-9, 7, 1.7, big], [9.5, 5, -1.7, small], [-10, 20, 2.2, small], [10.5, 19, -2.2, small], [7.5, -7, -0.9, small]] as const) {
      l.add(g.felt, felt, x, z, { ry: a });
      l.add(g.band, m.fabric(0x7a1c22, 0xe0b458, [1, 1]), x, z, { ry: a });
      l.add(g.wood, wood, x, z, { ry: a });
      l.circle(x, z, g === big ? 3.55 : 2.65, 3.5);
    }
    l.add(cart(), wood, -5, 27, { ry: 0.9, rz: 0.04 });
    l.box(-5, 27, 0.95, 1.2, 0.9, 1.2);
    // коновязь и плетень загона
    const fence = merge([...Array.from({ length: 6 }, (_, i) => rod([-2.5 + i, -0.2, 0], [-2.5 + i, 1.15, 0], 0.05, 0.04, 6)), rod([-2.6, 0.9, 0], [2.6, 0.95, 0], 0.035), rod([-2.6, 0.5, 0], [2.6, 0.46, 0], 0.035)]);
    for (let i = 0; i < 7; i++) {
      const a = 0.4 + i * 0.75;
      l.add(fence, wood, -19 + Math.sin(a) * 6.2, 12 + Math.cos(a) * 6.2, { ry: a });
    }

    // ── курганы с балбалами, мазар на холме ──
    for (let i = 0; i < 26; i++) {
      const p = MAIN[1 + (i % 6)], q = MAIN[2 + (i % 6)], t = r(), side = i % 2 ? 1 : -1;
      const x = p[0] + (q[0] - p[0]) * t + side * (6.5 + r() * 5.5), z = p[1] + (q[1] - p[1]) * t + (r() - 0.5) * 5;
      if (l.edge(x, z) > 6 || Math.hypot(x, z - 8) < 14 || z > 146) continue;
      l.add(balbal(i + 1), cliff, x, z, { ry: r() * 6.28, rz: (r() - 0.5) * 0.24, y: -0.18, s: 0.9 + r() * 0.35 });
      l.circle(x, z, 0.36, 2);
    }
    const mz = [66, 101] as const;
    l.add(wornBox(6.4, 4.6, 6.4, 5, 0.3, 0.06), mud, ...mz, { ry: 0.7 });
    l.add(new THREE.CylinderGeometry(2.7, 2.9, 1.4, 22).translate(0, 5, 0), mud, ...mz);
    l.add(dome(2.9, 3.4, 14), m.world({ surface: 'stone', scale: 1.6, tint: 0x5aa4b0 }), ...mz, { y: 5.6 });
    l.box(...mz, 3.2, 3.2, 0.7, 6);
    l.add(wornBox(1.3, 1, 1.3, 7), stone, 57, 101);
    l.fire(57, 0.95, 101, 0.8, 1);
    l.circle(57, 101, 0.9, 1);

    // камни
    for (let v = 0; v < 3; v++)
      l.scatter(rock(v + 5, v === 2 ? 1 : 0, 2), cliff, Array.from({ length: 90 }, () => ({ x: -70 + r() * 170, z: -50 + r() * 300, y: -0.25, ry: r() * 6.28, s: 0.25 + r() * r() * 2.1 })).filter((p) => l.edge(p.x, p.z) > 1.5));

    // ── знамёна ──
    const pole = merge([rod([0, -0.3, 0], [0, 6.2, 0], 0.055, 0.035, 8), new THREE.ConeGeometry(0.08, 0.4, 8).translate(0, 6.4, 0), rod([0, 5.85, 0], [0.02, 4.8, 0.02], 0.05, 0.15, 9)]);
    const flag = new THREE.PlaneGeometry(1.9, 2.8, 8, 10).rotateY(Math.PI / 2).translate(0, 4.2, 1.0);
    const ban = (x: number, z: number, c: number, ry: number, solid = true) => {
      l.add(pole, wood, x, z, { ry });
      l.add(flag, m.fabric(c, 0xe0b858, [1, 1.5], 0.34), x, z, { ry });
      if (solid) l.circle(x, z, 0.16, 5);
    };
    ban(3.4, 14, 0x1c5a8a, 0.3);
    ban(-4, 15, 0x1c5a8a, 0.3);
    ban(17, 108, 0x7a1c22, 1);
    for (const s of [-1, 1]) {
      ban(s * 8.4, 152, s < 0 ? 0x1c5a8a : 0x7a1c22, 0.2);
      l.add(brazier(), iron, s * 6.8, 150.5);
      l.circle(s * 6.8, 150.5, 0.4, 1.4);
      l.fire(s * 6.8, 1, 150.5, 0.9, 1.1);
    }

    // ── круг поединка: камни и копья ──
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283;
      l.add(rock(i % 5, 0, 2), cliff, Math.sin(a) * 17.6, 183 + Math.cos(a) * 17.6, { s: 0.4 + (i % 4) * 0.12, y: -0.05, ry: i });
      if (i % 2) l.add(rod([0, -0.2, 0], [0.12, 2.5, 0.1], 0.02, 0.015, 6), wood, Math.sin(a) * 18.4, 183 + Math.cos(a) * 18.4, { ry: i });
    }
    for (const a of [0.9, 2.25, -0.9, -2.25]) {
      const x = Math.sin(a) * 18.6, z = 183 + Math.cos(a) * 18.6;
      l.add(brazier(), iron, x, z);
      l.circle(x, z, 0.4, 1.4);
      l.fire(x, 1, z, 1.05, 1.2);
    }

    // ── два войска: казахское слева, джунгарское справа ──
    const ranks = (kit: 'hero' | 'dzSword' | 'dzSpear' | 'abylai', pose: Float32Array, side: number, row: number, count: number) => {
      const list = Array.from({ length: count }, (_, i) => {
        const a = side * (0.42 + (i / (count - 1)) * 2.1), d = 24.5 + row * 2.1;
        return { x: Math.sin(a) * d + (r() - 0.5) * 0.7, z: 183 + Math.cos(a) * d + (r() - 0.5) * 0.6, ry: a + Math.PI + (r() - 0.5) * 0.25, s: 0.94 + r() * 0.12 };
      });
      const man = crowdMan(kit, pose, m);
      l.scatter(man.geometry, man.material, list, false);
    };
    ranks('hero', STANCE.sword, -1, 0, 20);
    ranks('abylai', STANCE.calm, -1, 1, 24);
    ranks('dzSpear', STANCE.spear, 1, 0, 20);
    ranks('dzSword', STANCE.sword, 1, 1, 24);
    for (let i = 0; i < 6; i++)
      for (const s of [-1, 1]) {
        const a = s * (0.5 + i * 0.38);
        ban(Math.sin(a) * 30, 183 + Math.cos(a) * 30, s < 0 ? 0x1c5a8a : 0x7a1c22, a, false);
      }
    for (const [x, z, a] of [[12, 52, 0.4], [28, 86, 2.6], [10, 126, 0.7], [-8, 145, 0.1], [8, 146, 0]] as const) {
      l.add(stakes(5, x + z), wood, x, z, { ry: a + Math.PI });
      l.box(x, z, 1, 0.45, a, 1.5);
    }
  },
};
