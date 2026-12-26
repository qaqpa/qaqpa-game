// Отрар, 1219–1220: ночь осады. Сырцовый город в огне, узкие улицы, рынок и врата цитадели.
import * as THREE from 'three';
import { merge, rod } from '../actors/gear';
import { fbm, smooth } from '../engine/noise';
import type { Level, LevelDef, PathPoint } from './level';
import { archSlab, archTrim, brazier, cart, dome, planks, rock, stakes, tower, trebuchet, wornBox } from './shapes';

const MAIN: PathPoint[] = [[0, -6, 4.2, 0], [0, 22, 4.2, 0], [2, 40, 4.4, 0.3], [18, 54, 4.2, 0.6], [24, 70, 4.4, 0.8], [22, 92, 13, 1], [20, 104, 11, 1.1], [10, 124, 4.6, 2.4], [2, 142, 5, 3.4], [0, 156, 4.2, 3.8], [0, 178, 18.5, 3.8], [0, 184, 18.5, 3.8]];
const ALLEY: PathPoint[] = [[1, 34, 3, 0.2], [-14, 40, 2.8, 0.2], [-22, 54, 3.4, 0.3], [-16, 72, 3, 0.6], [6, 84, 3, 0.9], [14, 88, 3, 1]];
const YARD: PathPoint[] = [[30, 92, 4, 1], [46, 94, 3.2, 1], [54, 104, 6, 1.2]];
const PATHS = [MAIN, ALLEY, YARD];

export const otrar: LevelDef = {
  id: 'otrar',
  bounds: [-60, -30, 84, 222],
  walled: true,
  paths: PATHS,
  look: {
    sky: { top: 0x0a1220, horizon: 0x3a2a2a, glow: 0x9a6a4a, sun: 0xc8d4ee, sunSize: 0.0004, clouds: 0.62, cloudDark: 0x0e1420, cloudLit: 0x4a4048, stars: 0.5, fire: 0x7a3014 },
    sunDir: [-0.5, 0.42, 0.72],
    sun: { color: 0x9ab4e6, power: 2.6 },
    env: 1.5,
    hemi: { sky: 0x56688e, ground: 0x4a3020, power: 0.95 },
    fogColor: 0x2a2220,
    fogSun: 0x8a5a3a,
    fog: [0.03, 0.13, 0, 0.008],
    wind: [0.7, -0.6],
    grade: { exposure: 1.4, shadows: 0x546690, lights: 0xa89270, saturation: 0.95, contrast: 0.36, bloom: 0.2, rays: 0.35 },
    weather: 'embers',
  },
  height: (x, z, d, y) => y + fbm(x * 0.12, z * 0.12, 4) * 0.22 + fbm(x * 0.6, z * 0.6, 2) * 0.05 + smooth(0, 4, d) * 0.15,
  mix: (x, z, d) => [1, Math.max(0, smooth(0, -3, d) * (0.75 + fbm(x * 0.15, z * 0.15, 7) * 0.8)), Math.max(0, fbm(x * 0.11, z * 0.11, 9) - 0.32)],
  ground: { surfaces: ['ground', 'path', 'rock'], tints: [0xd8c0a4, 0xd2b898, 0xb8a088], wet: 0.85 },
  start: [0, -2, 0],
  campfires: [{ id: 'otrar_gate', x: 0, z: 8 }, { id: 'otrar_market', x: 22, z: 84 }],
  pages: [{ id: 'p_otrar_1', x: -22, z: 56 }, { id: 'p_otrar_2', x: 24, z: 73 }, { id: 'p_otrar_3', x: 56, z: 106 }, { id: 'p_otrar_4', x: 5, z: 137 }],
  spawns: [
    { kit: 'mongolSword', type: 'sword', x: 0.6, z: 25, yaw: Math.PI },
    { kit: 'mongolSpear', type: 'spear', x: 1.4, z: 42, yaw: Math.PI },
    { kit: 'mongolSword', type: 'sword', x: -18, z: 45, yaw: 1.5 },
    { kit: 'mongolArcher', type: 'archer', x: 22, z: 61, yaw: Math.PI },
    { kit: 'mongolSword', type: 'sword', x: 16, z: 53, yaw: -2 },
    { kit: 'mongolSpear', type: 'spear', x: -16, z: 70, yaw: Math.PI },
    { kit: 'mongolHeavy', type: 'heavy', x: 52, z: 103, yaw: -1.9, elite: true },
    { kit: 'mongolArcher', type: 'archer', x: 17, z: 112, yaw: Math.PI },
    { kit: 'mongolSword', type: 'sword', x: 13, z: 119, yaw: Math.PI },
    { kit: 'mongolSpear', type: 'spear', x: 9, z: 126, yaw: Math.PI },
    { kit: 'mongolHeavy', type: 'heavy', x: 3, z: 140, yaw: Math.PI },
    { kit: 'mongolArcher', type: 'archer', x: -1, z: 146, yaw: Math.PI },
  ],
  boss: { x: 0, z: 184, r: 18.5, gate: { x: 0, z: 158.4, yaw: 0, w: 4.6, h: 6.2 } },

  build(l: Level) {
    const m = l.m, r = l.rand;
    const mud = m.world({ surface: 'plaster', scale: 3.6, tint: 0xd8bfa0, top: 0x1c1512, topAmount: 0.5 });
    const brick = m.world({ surface: 'brick', scale: 2.6, tint: 0xd9b896, top: 0x1c1512, topAmount: 0.35 });
    const wood = m.world({ surface: 'wood', scale: 1.6, tint: 0xb89a80 });
    const char = m.world({ surface: 'wood', scale: 1.4, tint: 0x3a2c26 });
    const tile = m.fabric(0x0e5a78, 0xd8c890, [1, 1]);
    const iron = m.plain(0x2c2622, 0.55, 0.8);
    const windowGlow = m.plain(0x100804, 1, 0, 0xff6a1c, 3.2);

    const edgeOf = (x: number, z: number) => l.edge(x, z);
    // ── дома и стены вдоль улиц ──
    let seed = 1;
    for (const path of PATHS)
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, az, ar] = path[i], [bx, bz, br] = path[i + 1];
        const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
        for (const side of [-1, 1]) {
          let s = -1;
          while (s < len + 1) {
            seed++;
            const w = 5 + r() * 4.5, t = Math.min(1, Math.max(0, (s + w / 2) / len)), rad = ar + (br - ar) * t;
            const h = 3.6 + r() * 3.2 + (r() < 0.12 ? 2.5 : 0), dep = 5 + r() * 3;
            const cx = ax + dx * (s + w / 2) + dz * side * (rad + dep / 2 + 0.1), cz = az + dz * (s + w / 2) - dx * side * (rad + dep / 2 + 0.1);
            s += w - 0.35;
            // не перекрывать другие улицы
            let ok = true;
            for (const [ox, oz] of [[0, 0], [w * 0.45, dep * 0.45], [-w * 0.45, dep * 0.45], [w * 0.45, -dep * 0.45], [-w * 0.45, -dep * 0.45], [0, -dep * 0.45], [w * 0.45, 0], [-w * 0.45, 0]]) {
              const px = cx + dx * ox + dz * side * oz, pz = cz + dz * ox - dx * side * oz;
              if (edgeOf(px, pz) < -0.35) ok = false;
            }
            const ry = Math.atan2(-dz * side, dx * side) + (r() - 0.5) * 0.04; // лицом к улице
            const ruined = r() < 0.34 ? 1.4 + r() * 1.6 : 0;
            if (!ok) continue;
            l.add(wornBox(w, h, dep, seed, ruined, 0.05), r() < 0.7 ? mud : brick, cx, cz, { ry, y: -0.2 });
            const fx = -dz * side, fz = dx * side; // к улице
            const at = (u: number, out: number): [number, number] => [cx + dx * u + fx * (dep / 2 + out), cz + dz * u + fz * (dep / 2 + out)];
            if (!ruined) {
              // парапет, балки, дверь, окна
              l.add(wornBox(w * 0.98, 0.5, 0.35, seed + 9), mud, ...at(0, -0.3), { ry, y: h - 0.35 });
              for (let b = 0; b < Math.floor(w / 1.1); b++) l.add(rod([0, 0, -0.5], [0, 0, 0.55], 0.075, 0.065, 6), wood, ...at(-w / 2 + 0.7 + b * 1.1, 0), { ry: Math.atan2(fx, fz), y: h - 0.95 });
              if (r() < 0.7) {
                const u = (r() - 0.5) * w * 0.45, p = at(u, 0.02);
                l.add(merge([new THREE.BoxGeometry(1.15, 2.2, 0.16).translate(0, 1.1, 0), new THREE.BoxGeometry(1.5, 0.2, 0.3).translate(0, 2.3, 0), new THREE.BoxGeometry(0.16, 2.3, 0.28).translate(-0.66, 1.15, 0), new THREE.BoxGeometry(0.16, 2.3, 0.28).translate(0.66, 1.15, 0)]), wood, ...p, { ry: Math.atan2(fx, fz) });
              }
              if (r() < 0.5) {
                const p = at((r() - 0.5) * w * 0.6, 0.03);
                l.add(new THREE.BoxGeometry(0.6, 0.75, 0.12), windowGlow, ...p, { ry: Math.atan2(fx, fz), y: h * 0.62, shadow: false });
                l.add(merge([-0.2, 0, 0.2].map((q) => new THREE.BoxGeometry(0.05, 0.8, 0.07).translate(q, 0, 0.08)).concat([new THREE.BoxGeometry(0.75, 0.09, 0.2).translate(0, -0.42, 0.04), new THREE.BoxGeometry(0.75, 0.09, 0.2).translate(0, 0.42, 0.04)])), wood, ...p, { ry: Math.atan2(fx, fz), y: h * 0.62 });
              }
              if (r() < 0.14) l.add(dome(Math.min(w, dep) * 0.4, 1.9), mud, cx, cz, { y: h - 0.4 });
            } else {
              // обгоревшие балки и огонь в развалинах
              for (let b = 0; b < 4; b++) l.add(rod([0, 0, 0], [(r() - 0.5) * 2, 2 + r() * 2, (r() - 0.5) * 3], 0.1, 0.06, 6), char, cx + (r() - 0.5) * w * 0.6, cz + (r() - 0.5) * dep * 0.6, { y: h - ruined - 1.4 });
              if (r() < 0.75) {
                l.fire(cx + fx * 1.2, h - ruined - 0.5, cz + fz * 1.2, 1.7 + r(), 1.6);
                l.smokes.push({ x: cx, y: h + 1, z: cz, size: 2 });
              }
              const p = at((r() - 0.5) * w * 0.4, 0.25);
              l.scatter(rock(seed % 7, 0, 1), mud, Array.from({ length: 6 }, () => ({ x: p[0] + (r() - 0.5) * 2.2, z: p[1] + (r() - 0.5) * 1.2, ry: r() * 6, s: 0.12 + r() * 0.3 })));
            }
            // факел на стене
            if (r() < 0.24) {
              const [tx, tz] = at((r() - 0.5) * w * 0.7, 0.3);
              l.add(merge([rod([0, 0, 0], [0, 0.5, 0], 0.03, 0.05, 6), rod([0, 0.1, 0], [-fx * 0.3, 0, -fz * 0.3], 0.02, 0.02, 5)]), iron, tx, tz, { y: 2.1 });
              l.fire(tx, 2.6, tz, 0.42, 0.75);
            }
          }
        }
      }

    // ── внешние ворота за спиной и ворота цитадели (қақпа) ──
    const gate = (x: number, z: number, big: number) => {
      l.add(archSlab(11 * big, 9.5 * big, 2.6, 4.4, 6.2), brick, x, z, { y: -0.2 });
      l.add(archTrim(4.4, 6.2, 0.55, -1.37), tile, x, z, { y: -0.2 });
      for (const s of [-1, 1]) {
        l.add(tower(3.1 * big, 12.5 * big, 4 + s), brick, x + s * 7.3 * big, z + 0.6, { y: -0.3 });
        l.box(x + s * (2.2 + 2.4 * big), z, 2.4 * big, 1.35, 0, 12);
        l.circle(x + s * 7.3 * big, z + 0.6, 3.1 * big, 12);
        l.add(brazier(), iron, x + s * 3.2, z - 3);
        l.circle(x + s * 3.2, z - 3, 0.4, 1.4);
        l.fire(x + s * 3.2, 1, z - 3, 0.72, 0.9);
        l.add(m_flag(), m.fabric(0x5a1418, 0xd0a040, [2, 1], 0.32), x + s * 4.1, z - 1.55, { y: 7.6 * big - 2 });
      }
    };
    const m_flag = () => {
      const g = new THREE.PlaneGeometry(1.1, 3.4, 6, 12).translate(0, 0, 0);
      return g.rotateY(Math.PI);
    };
    gate(0, 158.6, 1.05);
    // разбитые внешние ворота за спиной героя
    l.add(archSlab(11, 9, 2.4, 4.6, 6), brick, 0, -11, { y: -0.2 });
    for (const s of [-1, 1]) l.add(tower(3.2, 11.5, 9 + s, s > 0 ? 3 : 0), brick, s * 7.4, -11);
    l.add(wornBox(6, 3.2, 3, 66, 2), mud, 0, -11.5);
    for (let i = 0; i < 7; i++) l.add(rod([0, 0, 0], [(r() - 0.5) * 3, 1.5 + r() * 2.4, 1 + r() * 2], 0.13, 0.1, 6), char, (r() - 0.5) * 4, -9.5);
    l.fire(-1.6, 1.6, -10.4, 1.9, 1.6);
    l.fire(2, 1.2, -10, 1.4, 1);

    // ── крепостная стена вокруг арены ──
    for (let i = 0; i < 26; i++) {
      const a = 0.62 + (i / 25) * (Math.PI * 2 - 1.24) - Math.PI, rr = 20.6;
      const x = Math.sin(a) * rr, z = 181 + Math.cos(a) * rr;
      if (z < 162.5 && Math.abs(x) < 8) continue;
      l.add(wornBox(5.4, 7.5 + (i % 5 === 0 ? 1.5 : 0), 2.4, 200 + i, i % 4 === 1 ? 2.4 : 0.4, 0.08), brick, x, z, { ry: a, y: -0.3 });
      if (i % 5 === 2) l.add(tower(2.4, 10.5, 40 + i, i % 2 ? 2 : 0), brick, x * 1.09, 181 + (z - 181) * 1.09);
    }
    // дворец цитадели на заднем плане
    l.add(archSlab(15, 13, 3, 5, 8.4), brick, 0, 206);
    l.add(archTrim(5, 8.4, 0.8, -1.6), tile, 0, 206);
    l.add(dome(6.4, 7.5, 18), m.world({ surface: 'stone', scale: 2, tint: 0x4aa0b4 }), 0, 212, { y: 12 });
    l.add(new THREE.CylinderGeometry(6, 6.4, 4, 30).translate(0, 11, 0), brick, 0, 212);
    for (const s of [-1, 1]) {
      l.add(tower(2.4, 19, 70 + s), brick, s * 10.5, 206);
      l.fire(s * 9, 7.6, 203, 1.8, 1.2);
    }
    // факелы арены и знамёна
    for (let i = 0; i < 6; i++) {
      const a = 0.9 + i * 0.88 - Math.PI * 0.7, x = Math.sin(a) * 16.4, z = 181 + Math.cos(a) * 16.4;
      l.add(brazier(), iron, x, z);
      l.circle(x, z, 0.4, 1.4);
      l.fire(x, 1, z, 0.95, 1.4);
    }

    // ── рынок: навесы, ковры, кувшины, телеги ──
    const jar = new THREE.LatheGeometry([[0, 0], [0.16, 0.02], [0.27, 0.25], [0.29, 0.45], [0.17, 0.66], [0.1, 0.74], [0.14, 0.82], [0.11, 0.81]].map((p) => new THREE.Vector2(p[0], p[1])), 16);
    const clay = m.plain(0x8a4e2c, 0.85);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + 0.35, x = 21 + Math.sin(a) * 9.4, z = 96 + Math.cos(a) * 8.6;
      if (l.edge(x, z) > -2.2 || (Math.abs(x - 22) < 5 && z < 92) || (x > 26 && Math.abs(z - 93) < 4)) continue;
      const c = [0x7a2420, 0x1f4a5e, 0x6a5420, 0x4a2a50][i % 4];
      l.add(merge([[-1.2, -0.9], [1.2, -0.9], [-1.2, 0.9], [1.2, 0.9]].map(([px, pz]) => rod([px, 0, pz], [px, 2.3 - (pz > 0 ? 0.5 : 0), pz], 0.05, 0.04, 6)).concat([new THREE.BoxGeometry(2.4, 0.08, 1).translate(0, 0.85, 0.2), new THREE.BoxGeometry(0.1, 0.85, 0.9).translate(-1.05, 0.42, 0.2), new THREE.BoxGeometry(0.1, 0.85, 0.9).translate(1.05, 0.42, 0.2)])), wood, x, z, { ry: a });
      l.add(new THREE.PlaneGeometry(2.9, 2.4, 8, 6).rotateX(-Math.PI / 2 + 0.26), m.fabric(c, 0xd2aa50, [2, 1], 0.05), x, z, { ry: a, y: 2.12 });
      l.box(x, z, 1.25, 0.95, a, 2.2);
      for (let j = 0; j < 4; j++) l.add(jar, clay, x + (r() - 0.5) * 3.4, z + (r() - 0.5) * 3, { s: 0.6 + r() * 0.5, rx: r() < 0.3 ? 1.5 : 0, ry: r() * 6 });
    }
    l.add(cart(), wood, 5, 20.5, { ry: 0.7, rz: 0.12 });
    l.box(3.4, 20.4, 0.9, 1.2, 0.7, 1.2);
    l.add(cart(), char, 27, 104, { ry: 2.2, rz: -0.1 });
    l.box(27, 104, 0.95, 1.3, 2.2, 1.2);
    // заграждения и следы осады
    for (const [x, z, ry] of [[-2.6, 30, 0.2], [20.5, 57.5, 2.4], [12, 122, 0.4], [-2.2, 134, 0.1], [49, 98, 0.8]] as const) {
      l.add(stakes(4, x * 3), wood, x, z, { ry: ry + Math.PI });
      l.box(x, z, 0.9, 0.5, ry, 1.5);
    }
    l.scatter(planks(9, 3), char, Array.from({ length: 26 }, () => {
      const p = PATHS[Math.floor(r() * 2)], i = Math.floor(r() * (p.length - 2)), t = r();
      return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * t + (r() - 0.5) * p[i][2] * 1.4, z: p[i][1] + (p[i + 1][1] - p[i][1]) * t + (r() - 0.5) * 3, ry: r() * 6.28, s: 0.7 + r() * 0.5 };
    }));
    // стрелы в земле
    const arrow = merge([rod([0, 0, 0], [0.1, 0.75, 0.16], 0.009, 0.008, 4), new THREE.BoxGeometry(0.07, 0.14, 0.006).translate(0.092, 0.69, 0.147)]);
    l.scatter(arrow, m.plain(0x8a7050, 0.9), Array.from({ length: 150 }, () => {
      const p = MAIN, i = Math.floor(r() * (p.length - 1)), t = r();
      return { x: p[i][0] + (p[i + 1][0] - p[i][0]) * t + (r() - 0.5) * p[i][2] * 1.8, z: p[i][1] + (p[i + 1][1] - p[i][1]) * t + (r() - 0.5) * 4, ry: r() * 1.2, y: -0.05 };
    }), false);
    // осадные машины и пожары за стенами
    for (const [x, z, a] of [[-34, 20, 1.2], [44, 40, -1.4], [-36, 100, 1.5], [-28, 128, 1.7], [40, 134, -1.5]] as const) l.add(trebuchet(), wood, x, z, { ry: a, s: 1.5 });
    for (const [x, z] of [[-30, 60], [44, 62], [-20, 110], [38, 122], [-34, 160], [36, 176]] as const) {
      l.smokes.push({ x, y: 6, z, size: 5 });
      l.fire(x, 4.5, z, 5, 2);
    }
  },
};
