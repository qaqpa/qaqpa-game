// Конструктор уровней «Всемирной истории»: маршрут + рельеф + погода + культура + армии = готовый LevelDef.
import * as THREE from 'three';
import type { KitId } from '../actors/looks';
import { STANCE } from '../actors/pose';
import { clamp, fbm, ridge, smooth } from '../engine/noise';
import { banner, put } from './arch';
import type { OrnamentId } from '../engine/textures';
import { CULTURES, type Culture, type CultureId } from './cultures';
import type { Level, LevelDef, PathPoint } from './level';
import { MOODS, type MoodId } from './moods';
import { mirror, ROLE, ROUTES, type RouteId } from './routes';
import { brazier, rock } from './shapes';
import { crowdMan } from './statues';
import { tree, type TreeId } from './trees';

export type ArmyId = 'persian' | 'byzantine' | 'hungarian' | 'samurai' | 'sui' | 'khitan' | 'english' | 'imperial' | 'hittite' | 'crusader' | 'mongol';
type SoilId = 'meadow' | 'dry' | 'desert' | 'wheat' | 'mud' | 'snow' | 'pave';

export interface RealmSpec {
  id: string;
  route: RouteId;
  mirror?: boolean;
  /** что вокруг дороги: пологие холмы, скалы ущелья, городские дома */
  walls: 'hills' | 'cliffs' | 'city';
  mood: MoodId;
  soil: SoilId;
  trees: [TreeId, number][];
  /** вода со стороны, противоположной обходу */
  water?: 'sea' | 'river';
  culture: CultureId;
  hero: KitId;
  foe: ArmyId;
  /** узор, если он не совпадает с постройками */
  style?: OrnamentId;
  /** боец своего войска в рядах у арены */
  ally: KitId;
  extra?: (l: Level) => void;
  /** место в тройке глав страны: 0, 1, 2 — чем позже, тем сильнее командир */
  tier: number;
}

const SOIL: Record<SoilId, { ground: LevelDef['ground']; grass?: { low: number; high: number; height: number; amount: number }; rock: number; top: number }> = {
  meadow: { ground: { surfaces: ['grass', 'path', 'rock'], tints: [0xb8c89c, 0xd0bc9c, 0xc8c0b4], wet: 0.2 }, grass: { low: 0x2a3c16, high: 0xa4bc58, height: 0.5, amount: 1 }, rock: 0xd4cec2, top: 0x44562a },
  dry: { ground: { surfaces: ['grass', 'path', 'rock'], tints: [0xe0c890, 0xdcc09a, 0xd4c4ac], wet: 0 }, grass: { low: 0x4a3c18, high: 0xd8bc68, height: 0.55, amount: 0.75 }, rock: 0xe0d0b8, top: 0x7a6838 },
  desert: { ground: { surfaces: ['ground', 'path', 'rock'], tints: [0xf4d8a8, 0xf0d0a0, 0xe0c49c], wet: 0 }, grass: { low: 0x5a4c24, high: 0xc8b070, height: 0.4, amount: 0.22 }, rock: 0xecd4ac, top: 0xb89868 },
  wheat: { ground: { surfaces: ['grass', 'path', 'rock'], tints: [0xdcc488, 0xd4bc98, 0xc8c0b0], wet: 0 }, grass: { low: 0x5a4418, high: 0xf0cc70, height: 0.95, amount: 1 }, rock: 0xd4ccbc, top: 0x6a6a34 },
  mud: { ground: { surfaces: ['ground', 'path', 'rock'], tints: [0xb0a084, 0xb8a488, 0xa8a49c], wet: 0.95 }, grass: { low: 0x26341a, high: 0x7c9450, height: 0.5, amount: 0.65 }, rock: 0xb8b4ac, top: 0x3c4c28 },
  snow: { ground: { surfaces: ['plaster', 'path', 'rock'], tints: [0xf4f8ff, 0xb8b0a8, 0xc4c8d0], wet: 0 }, grass: { low: 0x5a5444, high: 0xb8ac8c, height: 0.45, amount: 0.25 }, rock: 0xc4c8d0, top: 0xe8eef8 },
  pave: { ground: { surfaces: ['ground', 'stone', 'rock'], tints: [0xd8c8b0, 0xd8ccb8, 0xc0b4a4], wet: 0.5 }, rock: 0xc8bca8, top: 0x4c4c3c },
};

const armyKit = (a: ArmyId, s: 'Sword' | 'Spear' | 'Archer' | 'Heavy') => `${a}${s}` as KitId;

/** Ближайшая точка ломаной: расстояние до оси и боковое смещение (справа > 0) */
function near(path: PathPoint[], x: number, z: number) {
  let best = 1e9, lat = 0;
  for (let i = 0; i < path.length - 1; i++) {
    const [ax, az] = path[i], [bx, bz] = path[i + 1], dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1;
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (l * l), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) {
      best = d;
      lat = ((x - ax) * dz - (z - az) * dx) / l;
    }
  }
  return { d: best, lat };
}

const radiusAt = (path: PathPoint[], z: number) => {
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (z >= a[1] && z <= b[1]) return { x: a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]), r: a[2] + ((b[2] - a[2]) * (z - a[1])) / (b[1] - a[1]) };
  }
  return { x: 0, r: path[0][2] };
};

export function realm(s: RealmSpec): LevelDef {
  const R = s.mirror ? mirror(ROUTES[s.route]) : ROUTES[s.route];
  const { main, side, arena } = R;
  const city = s.walls === 'city', soil = SOIL[s.soil], look = MOODS[s.mood];
  // обход идёт с одной стороны, вода — с другой
  const wet = s.water ? -Math.sign(side.reduce((n, p) => n + p[0], 0) || 1) : 0;
  const xs = [...main, ...side].map((p) => p[0]);
  const bounds: LevelDef['bounds'] = [Math.floor(Math.min(...xs) - 58), -52, Math.ceil(Math.max(...xs) + 58), Math.ceil(arena.z + 82)];
  const g = radiusAt(main, R.gateZ);
  const pathW = city ? 9 : 2.4;

  const land = (x: number, z: number, d: number) => {
    if (city) return smooth(0, 4, d) * 0.15;
    if (s.walls === 'hills') return fbm(x * 0.03, z * 0.03, 4) * 1.1 * smooth(-2, 6, d) + smooth(0, 24, d) * (5 + fbm(x * 0.02, z * 0.02, 8) * 4) + smooth(24, 56, d) * ridge(x * 0.03, z * 0.03, 2) * 11;
    const amph = smooth(arena.z - 20, arena.z - 9, z) * 11;
    return Math.max(0, smooth(amph, 11 + amph, d) * (13 + ridge(x * 0.045, z * 0.045, 3) * 15) + smooth(8 + amph, 40 + amph, d) * 16 + (amph / 11) * smooth(1, 12, d) * 4 + smooth(0.4 + amph, 6 + amph, d) * (ridge(x * 0.14, z * 0.14, 1) * 4 - 1));
  };

  const def: LevelDef = {
    id: s.id,
    hero: s.hero,
    style: s.style ?? CULTURES[s.culture].style,
    look,
    bounds,
    paths: [main, side],
    walled: city,
    height: (x, z, d, y) => {
      const n = fbm(x * 0.14, z * 0.14, 1) * 0.24 + fbm(x * 0.55, z * 0.55, 5) * 0.06, h = land(x, z, d);
      if (!wet) return y + n + h;
      const lat = near(main, x, z).lat * wet;
      const k = smooth(-3, 5, lat), deep = -smooth(0.5, 10, d) * (y + 4.5) + (s.water === 'river' ? smooth(24, 40, d) * 9 : 0);
      return y + n + h * (1 - k) + deep * k;
    },
    mix: (x, z, d) => {
      const t = near(main, x, z).d + fbm(x * 0.3, z * 0.3, 2) * 1.4;
      const p = Math.max(smooth(pathW, pathW * 0.4, t), smooth(arena.r - 2, arena.r - 8, Math.hypot(x - arena.x, z - arena.z)) * (0.8 + fbm(x * 0.3, z * 0.3, 8)));
      const shore = wet ? smooth(-1, 5, near(main, x, z).lat * wet) * smooth(-1.5, 2, d) : 0;
      return [1, Math.max(p * 1.05, shore * 1.2), (s.walls === 'cliffs' ? smooth(-0.5, 2.5, d) * 0.9 : smooth(30, 50, d) * 0.6) * (1 - shore)];
    },
    ground: soil.ground,
    grass: soil.grass && {
      low: soil.grass.low, high: soil.grass.high, height: soil.grass.height, radius: 34, count: 38000,
      where: (x, z, d) => clamp((1 - def.mix(x, z, d)[1] * 1.15) * soil.grass!.amount, 0, 1) * smooth(s.walls === 'cliffs' ? 5 : 36, 1, d) * clamp(0.8 + fbm(x * 0.12, z * 0.12, 3), 0, 1),
    },
    start: R.start,
    campfires: R.fires.map(([x, z], i) => ({ id: `${s.id}_f${i + 1}`, x, z })),
    pages: R.pages.map(([x, z], i) => ({ id: `${s.id}_p${i + 1}`, x, z })),
    spawns: R.slots.map(([k, x, z, yaw, elite]) => ({ kit: armyKit(s.foe, ROLE[k].suffix), type: ROLE[k].type, x, z, yaw: yaw ?? Math.PI, elite })),
    boss: { ...arena, gate: { x: g.x, z: R.gateZ, yaw: 0, w: g.r * 2 + 0.8, h: 6 } },
    build: (l) => build(l, s, CULTURES[s.culture], R, wet),
  };
  return def;
}

function build(l: Level, s: RealmSpec, c: Culture, R: (typeof ROUTES)[RouteId], wet: number) {
  const m = l.m, r = l.rand, { main, side, arena } = R, soil = SOIL[s.soil], b = l.def.bounds;
  const city = s.walls === 'city', cliffs = s.walls === 'cliffs';
  const cliff = m.world({ surface: 'rock', scale: 3.8, tint: soil.rock, top: soil.top, topAmount: s.soil === 'snow' ? 0.9 : 0.5 });
  const iron = m.plain(0x2c2622, 0.55, 0.8);
  const busy = [...R.fires.map((p) => [...p, 3.4]), ...R.pages.map((p) => [...p, 2]), ...R.slots.map((k) => [k[1], k[2], 1.8]), [...R.start.slice(0, 2), 4]];
  const free = (x: number, z: number, pad: number) => busy.every(([a, e, q]) => Math.hypot(x - a, z - e) > q + pad) && Math.abs(z - R.gateZ) > 3 + pad;
  const isSea = (x: number, z: number) => wet !== 0 && l.heightAt(x, z) < -0.7;

  // ── камни и скалы ──
  const span = (): [number, number] => [b[0] + 4 + r() * (b[2] - b[0] - 8), b[1] + 4 + r() * (b[3] - b[1] - 8)];
  if (cliffs)
    for (let v = 0; v < 3; v++)
      l.scatter(rock(v + 1, v % 2, 2), cliff, Array.from({ length: 230 }, () => {
        const [x, z] = span(), d = l.edge(x, z), k = (1.6 + r() * 2.6 + d * 0.16) * (z > R.gateZ + 6 ? 0.45 : 1);
        return { x, z, d, k, y: -k * 0.55, ry: r() * 6.28, rx: (r() - 0.5) * 0.35, s: [k, k * (0.9 + r() * 1.1), k] as [number, number, number] };
      }).filter((p) => p.d > Math.max(1.6, p.k * 0.9) && p.d < 26 && !(p.z > R.gateZ && p.d < 14) && !isSea(p.x, p.z)));
  if (!city)
    for (let v = 0; v < 2; v++)
      l.scatter(rock(v + 5, 0, 2), cliff, Array.from({ length: 130 }, () => { const [x, z] = span(); return { x, z, y: -0.2, ry: r() * 6.28, s: 0.2 + r() * r() * 1.5 }; }).filter((p) => l.edge(p.x, p.z) > 1.3 && l.edge(p.x, p.z) < 34));
  l.scatter(rock(12, 0, 1), cliff, Array.from({ length: 300 }, () => { const [x, z] = span(); return { x, z, y: -0.05, ry: r() * 6.28, s: 0.05 + r() * r() * 0.28 }; }).filter((p) => l.edge(p.x, p.z) < 2));

  // ── деревья ──
  s.trees.forEach(([id, n], k) => {
    for (let v = 0; v < 2; v++) {
      const t = tree(id, v + k * 3 + 1, s.soil === 'snow' ? 0.8 : 0);
      l.own(t.leafMat);
      const list = Array.from({ length: Math.round((n / 2) * (0.5 + l.q.density * 0.5)) }, () => { const [x, z] = span(); return { x, z, ry: r() * 6.28, y: -0.15, s: 0.8 + r() * 0.55 }; })
        .filter((p) => { const d = l.edge(p.x, p.z); return d > (city ? 9 : 1.6) && d < 46 && !isSea(p.x, p.z) && !(p.z > arena.z + 14 && d < 30 && Math.abs(p.x) < 30) && fbm(p.x * 0.06, p.z * 0.06, 2 + k) > -0.22; });
      l.scatter(t.leaves, t.leafMat, list);
      l.scatter(t.wood, m.plain(t.bark, 0.95), list);
    }
  });

  // ── вода ──
  if (wet) {
    const w = b[2] - b[0] + 700, h = b[3] - b[1] + 700, Y = -1;
    const near = new THREE.PlaneGeometry(b[2] - b[0], b[3] - b[1], Math.round((b[2] - b[0]) / 2), Math.round((b[3] - b[1]) / 2)).rotateX(-Math.PI / 2).translate((b[0] + b[2]) / 2, Y, (b[1] + b[3]) / 2);
    const p = near.attributes.position, uv = near.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, clamp((Y - l.heightAt(p.getX(i), p.getZ(i))) / 3, 0, 1), 0);
    const far = new THREE.PlaneGeometry(w, h).rotateX(-Math.PI / 2).translate((b[0] + b[2]) / 2, Y - 0.12, (b[1] + b[3]) / 2);
    far.attributes.uv.array.fill(1);
    for (const g of s.water === 'sea' ? [near, far] : [near]) {
      const mesh = new THREE.Mesh(g, m.water(s.mood === 'day' || s.mood === 'spring' ? 0x1c5a6a : 0x2a4448, 0));
      mesh.receiveShadow = true;
      mesh.renderOrder = 1;
      l.own(g);
      l.root.add(mesh);
    }
  }

  // ── город: дома вдоль улиц и стена вокруг арены ──
  if (city) {
    let seed = 1;
    for (const path of [main, side])
      for (let i = 0; i < path.length - 1; i++) {
        const [ax, az, ar] = path[i], [bx, bz, br] = path[i + 1], len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
        if (az > R.gateZ - 4) continue;
        for (const q of [-1, 1])
          for (let u = -1; u < len + 1; ) {
            const w = 5.6 + r() * 3.4, dep = 5.4 + r() * 2, t = clamp((u + w / 2) / len, 0, 1), rad = ar + (br - ar) * t + dep / 2 + (c.house === CULTURES.japan.house || c.house === CULTURES.korea.house ? 1.4 : 0.3);
            const x = ax + dx * (u + w / 2) + dz * q * rad, z = az + dz * (u + w / 2) - dx * q * rad;
            u += w + (s.culture === 'japan' || s.culture === 'korea' ? 2.6 : 0.1);
            seed++;
            let ok = z < R.gateZ - dep / 2;
            for (const [ox, oz] of [[0, 0], [0.5, 0.5], [-0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [0, 0.5], [0.5, 0], [-0.5, 0]]) if (l.edge(x + dx * ox * w + dz * q * oz * dep, z + dz * ox * w - dx * q * oz * dep) < -0.2) ok = false;
            if (ok) put(l, c.house!(m, w, dep, seed), x, z, Math.atan2(-dz * q, dx * q), { y: -0.15 });
          }
      }
    for (let i = 0; i < 24; i++) {
      const a = 0.5 + (i / 23) * (Math.PI * 2 - 1) - Math.PI, x = arena.x + Math.sin(a) * (arena.r + 2.4), z = arena.z - 2 + Math.cos(a) * (arena.r + 2.4);
      if (z < R.gateZ + 1.5) continue;
      put(l, c.wall(m, 5, i + 30), x, z, a + Math.PI, { y: -0.3 });
    }
  }

  // ── лагерь у начала пути и у костров ──
  const camps: [number, number, number][] = [];
  for (const [fx, fz] of [[R.start[0], R.start[1] - 1], ...R.fires]) for (let i = 0; i < 9; i++) camps.push([fx + Math.sin(i * 0.7) * (8 + (i % 3) * 3.2), fz + Math.cos(i * 0.7) * (8 + (i % 3) * 3.2), Math.atan2(-Math.sin(i * 0.7), -Math.cos(i * 0.7))]);
  const placed: [number, number][] = [];
  camps.forEach(([x, z, a]) => {
    const d = l.edge(x, z);
    if (d < -2.4 || d > (cliffs ? 0.6 : 9) || (d > -3 && city) || !free(x, z, 1.6) || isSea(x, z) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < 6)) return;
    if (d < 1.5 && near(main, x, z).d < 5) return;
    placed.push([x, z]);
    put(l, c.camp(m, placed.length), x, z, a, { solid: d < 2.5 });
  });

  // ── вдоль дороги ──
  for (let i = 0; i < 46; i++) {
    const path = i % 4 === 3 ? side : main, k = Math.floor(r() * (path.length - 2)), a = path[k], e = path[k + 1], t = r(), q = r() < 0.5 ? -1 : 1, inside = i % 3 === 0;
    const len = Math.hypot(e[0] - a[0], e[1] - a[1]) || 1, rad = a[2] + (e[2] - a[2]) * t, off = q * (inside ? rad * (0.55 + r() * 0.25) : rad + 1.5 + r() * 4);
    const x = a[0] + (e[0] - a[0]) * t + ((e[1] - a[1]) / len) * off, z = a[1] + (e[1] - a[1]) * t - ((e[0] - a[0]) / len) * off, d = l.edge(x, z);
    if (z > R.gateZ - 3 || z < 2 || !free(x, z, 1.8) || isSea(x, z) || placed.some((p) => Math.hypot(p[0] - x, p[1] - z) < (inside ? 7 : 5))) continue;
    if (inside ? d > -1.4 || rad < 4.3 : d < 1.4 || city || cliffs) continue;
    placed.push([x, z]);
    put(l, c.deco[i % c.deco.length](m, i), x, z, Math.atan2(e[0] - a[0], e[1] - a[1]) + (r() - 0.5) * 0.7 + (inside ? Math.PI : 0), { solid: d < 2 });
  }

  // ── знамёна ──
  const own = (x: number, z: number, a: number) => put(l, banner(m, c.own[0], c.own[1], c.flag), x, z, a);
  const foe = (x: number, z: number, a: number, solid = true) => put(l, banner(m, c.foe[0], c.foe[1], c.flag), x, z, a, { solid });
  const f0 = R.fires[0];
  own(f0[0] + 2.8, f0[1] + 3.2, 0.4);
  own(f0[0] - 2.8, f0[1] + 3.2, 0.3);
  for (const [i, k] of [[2, 1], [3, -1], [4, 1], [5, -1]]) {
    const p = main[i];
    if (p[1] < R.gateZ - 4 && free(p[0] + k * p[2] * 0.8, p[1], 0.4)) foe(p[0] + k * p[2] * 0.8, p[1], k);
  }

  // ── ворота арены ──
  const G = l.def.boss!.gate;
  for (const q of [-1, 1]) {
    const x = G.x + q * (G.w / 2 + 0.9);
    put(l, c.flank(m), x, G.z, q > 0 ? 0 : Math.PI, { y: -0.2 });
    const bx = G.x + q * G.w * 0.36, bz = G.z - 3;
    l.add(brazier(), iron, bx, bz);
    l.circle(bx, bz, 0.4, 1.4);
    l.fire(bx, 1, bz, 0.8, 1);
  }
  if (c.span && G.w < 14) put(l, c.span(m, G.w), G.x, G.z, 0);

  // ── арена: жаровни, знамёна, войска, ориентир ──
  for (let i = 0; i < 6; i++) {
    const a = -2.1 + i * 0.84, x = arena.x + Math.sin(a) * (arena.r - 1.3), z = arena.z + Math.cos(a) * (arena.r - 1.3);
    if (l.edge(x, z) > -0.4) continue;
    l.add(brazier(), iron, x, z);
    l.circle(x, z, 0.4, 1.4);
    l.fire(x, 1, z, 1, 1.2);
    const fr = arena.r + (city ? -0.5 : 0.6), fx = arena.x + Math.sin(a + 0.4) * fr, fz = arena.z + Math.cos(a + 0.4) * fr;
    if (city) {
      foe(fx, fz, a + 0.4 - Math.PI / 2);
      const k = a + 0.62, x2 = arena.x + Math.sin(k) * (arena.r - 1.6), z2 = arena.z + Math.cos(k) * (arena.r - 1.6);
      if (z2 > R.gateZ + 8) put(l, c.deco[i % 2](m, i), x2, z2, k);
    } else if (!isSea(fx, fz)) (Math.sin(a + 0.4) * (wet || 1) > 0 && !wet ? own : foe)(fx, fz, a);
  }
  if (!city) {
    const row = (kit: KitId, pose: Float32Array, from: number, to: number, n: number, d: number) => {
      const man = crowdMan(kit, pose, m);
      const list = Array.from({ length: n }, (_, i) => {
        const a = from + ((to - from) * i) / (n - 1), k = arena.r + d;
        return { x: arena.x + Math.sin(a) * k + (r() - 0.5) * 0.7, z: arena.z + Math.cos(a) * k + (r() - 0.5) * 0.6, ry: a + Math.PI + (r() - 0.5) * 0.25, s: 0.94 + r() * 0.12 };
      }).filter((p) => !isSea(p.x, p.z));
      if (list.length) l.scatter(man.geometry, man.material, list, false);
      else man.geometry.dispose();
    };
    // свои — со стороны суши, противник — напротив и сзади арены
    const o = wet > 0 ? -1 : wet < 0 ? 1 : 1;
    row(s.ally, STANCE.sword, o * 0.75, o * 2.2, 18, 5);
    row(s.ally, STANCE.calm, o * 0.72, o * 2.2, 20, 7.2);
    row(armyKit(s.foe, 'Spear'), STANCE.spear, o * 0.5, o * (wet ? -0.5 : -2.2), 22, 5);
    row(armyKit(s.foe, 'Sword'), STANCE.sword, o * 0.5, o * (wet ? -0.5 : -2.2), 24, 7.2);
  }
  for (const k of c.landmark(m)) {
    const x = arena.x + (k.x ?? 0) - (s.culture === 'hakata' ? -1 : 1) * wet * 16, z = arena.z + arena.r + (k.z ?? 30);
    const base = s.culture === 'hakata' ? -1.4 - l.heightAt(x, z) : Math.min(0, ...[-6, 0, 6].flatMap((dx) => [-5, 5].map((dz) => l.heightAt(x + dx, z + dz) - l.heightAt(x, z)))) - 0.4;
    put(l, k.p, x, z, Math.PI, { y: base + (k.y ?? 0), s: k.s, solid: false });
  }
  s.extra?.(l);
}
