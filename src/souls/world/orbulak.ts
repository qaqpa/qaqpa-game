// Орбұлақ, 1643: горное ущелье на рассвете. Ели, ручей, окопы и заграждения войска Жәңгір хана.
import * as THREE from 'three';
import { merge, rod } from '../actors/gear';
import { STANCE } from '../actors/pose';
import { clamp, fbm, ridge, smooth } from '../engine/noise';
import { needleMaterial } from './foliage';
import type { Level, LevelDef, PathPoint } from './level';
import { cart, rock, spruce, stakes, wornBox, yurt } from './shapes';
import { crowdMan } from './statues';

const MAIN: PathPoint[] = [[0, -8, 7, 0], [0, 14, 7, 0], [-7, 34, 6, 1], [-4, 54, 6.5, 2.2], [9, 72, 6, 3.6], [15, 92, 9, 4.6], [6, 114, 6.5, 5.6], [-8, 130, 6, 6.8], [-10, 150, 8, 7.8], [0, 170, 6.5, 8.4], [0, 188, 6, 8.8], [0, 212, 19, 9], [0, 220, 19, 9]];
const LEDGE: PathPoint[] = [[-7, 38, 4, 1.2], [-20, 50, 3.2, 4], [-23, 68, 3.4, 7], [-14, 84, 3.2, 7.6], [2, 96, 3.6, 6], [12, 96, 4, 4.8]];
const CAVE: PathPoint[] = [[18, 94, 5, 4.6], [34, 100, 3.6, 5.6], [44, 112, 6.5, 6.4]];
const PATHS = [MAIN, LEDGE, CAVE];

/** Ручей вдоль главной тропы */
const stream = (x: number, z: number) => {
  let best = 1e9;
  for (let i = 0; i < MAIN.length - 2; i++) {
    const [ax, az, ar] = MAIN[i], [bx, bz, br] = MAIN[i + 1];
    const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz), t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1);
    const off = (ar + (br - ar) * t) * 0.62 + Math.sin(z * 0.16) * 0.9;
    best = Math.min(best, Math.hypot(x - (ax + dx * t + (dz / l) * off), z - (az + dz * t - (dx / l) * off)));
  }
  return best;
};

export const orbulak: LevelDef = {
  id: 'orbulak',
  bounds: [-76, -40, 92, 262],
  walled: false,
  paths: PATHS,
  look: {
    sky: { top: 0x36567e, horizon: 0xb8bcc0, glow: 0xffd09a, sun: 0xffe6c0, sunSize: 0.0005, clouds: 0.5, cloudDark: 0x5a6676, cloudLit: 0xe4d4c4, stars: 0 },
    sunDir: [-0.62, 0.62, -0.42],
    sun: { color: 0xffdcae, power: 6 },
    env: 1.25,
    hemi: { sky: 0xa4c0e0, ground: 0x6a6848, power: 1.5 },
    fogColor: 0x7c8c9c,
    fogSun: 0xe0b080,
    fog: [0.02, 0.09, 2, 0.0042],
    wind: [0.5, 0.8],
    grade: { exposure: 1.32, shadows: 0x647e90, lights: 0xa2967c, saturation: 1.02, contrast: 0.36, bloom: 0.11, rays: 0.85 },
    weather: 'dust',
  },
  height: (x, z, d, y) => {
    const s = stream(x, z);
    const bed = -0.55 * smooth(1.7, 0.4, s);
    // за ареной склон пологий: на нём стоит войско
    const amph = smooth(196, 208, z) * 12;
    const wall = smooth(amph, 11 + amph, d) * (15 + ridge(x * 0.045, z * 0.045, 3) * 17) + smooth(8 + amph, 40 + amph, d) * 20 + (amph / 12) * smooth(1, 12, d) * 4.5;
    const crag = smooth(0.4 + amph, 6 + amph, d) * (ridge(x * 0.14, z * 0.14, 1) * 4.2 - 1);
    return y + fbm(x * 0.13, z * 0.13, 2) * 0.4 + fbm(x * 0.55, z * 0.55, 5) * 0.08 + bed + Math.max(0, wall + crag);
  },
  mix: (x, z, d) => {
    const s = smooth(2.6, 1.2, stream(x, z));
    const path = smooth(-1.6, -4, d) * (0.65 + fbm(x * 0.2, z * 0.2, 3) * 0.7) + smooth(16, 6, Math.hypot(x, z - 216)) * (0.8 + fbm(x * 0.3, z * 0.3, 8));
    return [1 - s, Math.max(s * 1.1, path), smooth(-0.5, 2.5, d) * 0.9 + s * 0.2];
  },
  ground: { surfaces: ['grass', 'ground', 'rock'], tints: [0xb4c09c, 0xc8b8a2, 0xc4beb6], wet: 0.45 },
  grass: { low: 0x2a3c16, high: 0xaac05a, height: 0.46, radius: 32, count: 40000, where: (x, z, d) => smooth(5, 1, d) * (0.78 + 0.22 * smooth(-6, -1.5, d)) * (1 - 0.75 * smooth(15, 9, Math.hypot(x, z - 216))) * smooth(1.3, 2.6, stream(x, z)) * clamp(0.85 + fbm(x * 0.2, z * 0.2, 6) * 1.2, 0, 1) },
  start: [0, -3, 0],
  campfires: [{ id: 'orb_mouth', x: -1.5, z: 6 }, { id: 'orb_camp', x: 13, z: 92 }, { id: 'orb_trench', x: -10, z: 150 }],
  pages: [{ id: 'p_orb_1', x: -23, z: 69 }, { id: 'p_orb_2', x: 7.5, z: 68 }, { id: 'p_orb_3', x: 46, z: 114 }, { id: 'p_orb_4', x: -13, z: 154 }],
  spawns: [
    { kit: 'dzSword', type: 'sword', x: -5, z: 30, yaw: Math.PI },
    { kit: 'dzSpear', type: 'spear', x: -6, z: 48, yaw: Math.PI },
    { kit: 'dzArcher', type: 'archer', x: -22, z: 60, yaw: 2.3 },
    { kit: 'dzSword', type: 'sword', x: -21, z: 72, yaw: Math.PI },
    { kit: 'dzSword', type: 'sword', x: 4, z: 64, yaw: -2.6 },
    { kit: 'dzSpear', type: 'spear', x: 11, z: 76, yaw: Math.PI },
    { kit: 'dzHeavy', type: 'heavy', x: 44, z: 110, yaw: -2.2, elite: true },
    { kit: 'dzArcher', type: 'archer', x: 4, z: 119, yaw: Math.PI },
    { kit: 'dzSword', type: 'sword', x: 1, z: 122, yaw: 2.6 },
    { kit: 'dzSpear', type: 'spear', x: -8, z: 133, yaw: 2.6 },
    { kit: 'dzHeavy', type: 'heavy', x: -2, z: 167, yaw: Math.PI },
    { kit: 'dzArcher', type: 'archer', x: 2, z: 179, yaw: Math.PI },
    { kit: 'dzSword', type: 'sword', x: -1, z: 176, yaw: Math.PI },
  ],
  boss: { x: 0, z: 217, r: 18.5, gate: { x: 0, z: 192.5, yaw: 0, w: 13, h: 6 } },

  build(l: Level) {
    const m = l.m, r = l.rand;
    const cliff = m.world({ surface: 'rock', scale: 4.2, tint: 0xe0dcd4, top: 0x3a4e22, topAmount: 0.6 });
    const stone = m.world({ surface: 'rock', scale: 2, tint: 0xc8c4bc, top: 0x44502a, topAmount: 0.45 });
    const wood = m.world({ surface: 'wood', scale: 1.5, tint: 0xa88c74 });
    const earth = m.world({ surface: 'ground', scale: 2.4, tint: 0xb89c82 });
    const iron = m.plain(0x2c2622, 0.55, 0.8);

    // ── скалы: зубья вдоль стен ущелья ──
    const walls: { x: number; z: number; y: number; ry: number; rx: number; s: [number, number, number] }[][] = [[], [], [], []];
    for (let i = 0; i < 700; i++) {
      const x = -70 + r() * 155, z = -34 + r() * 290, d = l.edge(x, z);
      if (d < 1.6 || d > 26 || (z > 192 && d < 15)) continue;
      const s = 1.6 + r() * 2.6 + d * 0.16;
      if (d < s * 0.9) continue;
      walls[i % 4].push({ x, z, y: -s * 0.55, ry: r() * 6.28, rx: (r() - 0.5) * 0.35, s: [s, s * (0.9 + r() * 1.1), s] });
    }
    walls.forEach((w, i) => l.scatter(rock(i + 1, i % 2, 2), cliff, w));
    // камни в русле и на тропе
    for (let v = 0; v < 2; v++)
      l.scatter(rock(11 + v, 0, 1), stone, Array.from({ length: 420 }, () => ({ x: -34 + r() * 88, z: -30 + r() * 250, y: -0.08, ry: r() * 6.28, s: 0.09 + r() * r() * 0.55 })).filter((p) => l.edge(p.x, p.z) < 1 && (stream(p.x, p.z) < 2 || r() < 0.22)));

    // ── вода ──
    const wPos: number[] = [], wIdx: number[] = [], wUv: number[] = [];
    let n = 0;
    for (let i = 0; i < MAIN.length - 2; i++) {
      const [ax, az, ar] = MAIN[i], [bx, bz, br] = MAIN[i + 1], dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), k = Math.ceil(len / 1.5);
      for (let j = 0; j < k; j++) {
        const t = j / k, z0 = az + dz * t, off = (ar + (br - ar) * t) * 0.62 + Math.sin(z0 * 0.16) * 0.9;
        const cx = ax + dx * t + (dz / len) * off, cz = z0 - (dx / len) * off;
        // уровень воды: чуть выше самого высокого места русла поперёк течения
        const y = Math.max(...[-0.7, 0, 0.7].map((o) => l.heightAt(cx + (dz / len) * o, cz - (dx / len) * o))) + 0.07;
        for (const s of [-1, 1]) {
          wPos.push(cx + (dz / len) * 1.7 * s, y, cz - (dx / len) * 1.7 * s);
          wUv.push(s * 0.5 + 0.5, n * 0.5);
        }
        if (n) wIdx.push(n * 2 - 2, n * 2, n * 2 - 1, n * 2 - 1, n * 2, n * 2 + 1);
        n++;
      }
    }
    // сгладить перепады уровня вдоль ручья
    const ys = Array.from({ length: n }, (_, i) => wPos[i * 6 + 1]);
    for (let i = 0; i < n; i++) {
      let sum = 0, c = 0;
      for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j++, c++) sum += ys[j];
      wPos[i * 6 + 1] = wPos[i * 6 + 4] = Math.max(ys[i] - 0.05, sum / c);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wPos, 3));
    wg.setAttribute('uv', new THREE.Float32BufferAttribute(wUv, 2));
    wg.setIndex(wIdx);
    wg.computeVertexNormals();
    const water = new THREE.Mesh(wg, m.water());
    water.receiveShadow = true;
    water.renderOrder = 1;
    l.own(wg);
    l.root.add(water);

    // ── ели ──
    const needle = needleMaterial(0x8aa07c, 0);
    const bark = m.plain(0x3a2c22, 0.95);
    l.own(needle);
    for (let v = 0; v < 3; v++) {
      const s = spruce(v + 2);
      const list = Array.from({ length: Math.round(330 * (0.5 + l.q.density * 0.5)) }, () => ({ x: -72 + r() * 158, z: -36 + r() * 294, ry: r() * 6.28, y: -0.3, s: 0.75 + r() * 0.75 })).filter((p) => {
        const d = l.edge(p.x, p.z);
        return d > 0.9 && d < 42 && fbm(p.x * 0.06, p.z * 0.06, 2) > -0.25;
      });
      l.scatter(s.needles, needle, list);
      l.scatter(s.trunk, bark, list);
    }

    // ── лагерь передового отряда у второго костра ──
    const y1 = yurt(2.6);
    const felt = m.world({ surface: 'plaster', scale: 2.5, tint: 0xd8d0c0 }), band = m.fabric(0x6a1c20, 0xd2aa50, [1, 1]);
    for (const [x, z, a] of [[8.4, 95.5, 1.9], [18.5, 87, -1.6]] as const) {
      l.add(y1.felt, felt, x, z, { ry: a });
      l.add(y1.band, band, x, z, { ry: a });
      l.add(y1.wood, wood, x, z, { ry: a });
      l.circle(x, z, 2.75, 3);
    }
    l.add(cart(), wood, 19, 97.5, { ry: 2.4, rz: 0.05 });
    l.box(19, 97.5, 0.95, 1.2, 2.4, 1.2);

    // ── заграждения: колья и окопы перед ареной (ор — ров с валом) ──
    for (const [x, z, a, k] of [[-3, 37, 0.1, 5], [-3.4, 104, 0.6, 5], [9.6, 108, -0.3, 4], [-12.5, 139, 0.3, 5], [-4.5, 141, -0.1, 4], [3.6, 163, 0.1, 5], [-4, 180.5, 0, 5], [4.4, 184, 0, 4]] as const) {
      if (l.edge(x, z) > 0.4) continue;
      l.add(stakes(k, x * 7 + z), wood, x, z, { ry: a + Math.PI });
      l.box(x, z, k * 0.2, 0.45, a, 1.5);
    }
    for (const [x, z, w, a] of [[-14, 146, 5, 0.3], [-5.6, 156, 4.4, -0.2], [-3.8, 184.5, 3.4, 0.05], [3.6, 176.5, 3.4, 0]] as const) {
      l.add(wornBox(w, 1.15, 1.5, x + z, 0.25, 0.5), earth, x, z, { ry: a, y: -0.15 });
      l.add(merge(Array.from({ length: Math.floor(w / 0.34) }, (_, i) => rod([-w / 2 + 0.2 + i * 0.34, -0.2, 0.62], [-w / 2 + 0.2 + i * 0.34, 1.15 + (i % 3) * 0.08, 0.72], 0.085, 0.075, 6))), wood, x, z, { ry: a });
      l.box(x, z, w / 2, 0.75, a, 1.1);
    }

    // ── знамёна (ту) с конским хвостом ──
    const pole = merge([rod([0, -0.3, 0], [0, 5.4, 0], 0.05, 0.035, 8), new THREE.ConeGeometry(0.07, 0.35, 8).translate(0, 5.55, 0), rod([0, 5.05, 0], [0.02, 4.1, 0.02], 0.05, 0.13, 9)]);
    const flag = new THREE.PlaneGeometry(1.5, 2.6, 8, 10).rotateY(Math.PI / 2).translate(0, 3.6, 0.8);
    const ban = (x: number, z: number, c: number, ry: number) => {
      l.add(pole, wood, x, z, { ry });
      l.add(flag, m.fabric(c, 0xd8b050, [1, 1.6], 0.28), x, z, { ry });
      l.circle(x, z, 0.15, 5);
    };
    ban(4.6, 12, 0x1c4a7a, 0.4);
    ban(-12.5, 36, 0x26364a, 1.2);
    ban(20.5, 92, 0x26364a, -0.6);
    ban(-14.6, 151, 0x1c4a7a, 0.8);
    for (let i = 0; i < 7; i++) {
      const a = -2 + i * 0.67;
      ban(Math.sin(a) * 17.2, 217 + Math.cos(a) * 17.2, i % 2 ? 0x26364a : 0x4c1a2a, a + Math.PI / 2);
    }
    // костры-маяки
    for (const [x, z] of [[-6, 194.5], [6, 194.5], [14, 212], [-14, 212], [9, 231], [-9, 231]] as const) {
      l.add(merge([rod([-0.4, 0, 0.3], [0.2, 0.5, -0.1], 0.07), rod([0.4, 0, 0.3], [-0.2, 0.5, -0.1], 0.07), rod([0, 0, -0.45], [0, 0.55, 0.1], 0.07)]), iron, x, z);
      l.circle(x, z, 0.5, 1);
      l.fire(x, 0.1, z, 1.15, 1.2);
    }

    // ── джунгарское войско стоит на склоне за ареной ──
    const men = [crowdMan('dzSpear', STANCE.spear, m), crowdMan('dzSword', STANCE.sword, m)];
    men.forEach((f, k) => {
      const list = Array.from({ length: 34 }, (_, i) => {
        const a = -1.05 + ((i % 17) / 16) * 2.1 + (k ? 0.06 : 0), d = 24 + Math.floor(i / 17) * 2.6 + k * 1.2;
        return { x: Math.sin(a) * d + (r() - 0.5) * 0.6, z: 217 + Math.cos(a) * d, ry: a + Math.PI + (r() - 0.5) * 0.3, s: 0.95 + r() * 0.1 };
      });
      l.scatter(f.geometry, f.material, list, false);
    });
  },
};
