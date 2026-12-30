// Наборы построек по культурам: дом, палатка лагеря, украшения дороги, ворота арены, ориентир на горизонте.
import * as THREE from 'three';
import type { Materials } from '../engine/materials';
import { merge, rod } from '../actors/gear';
import type { OrnamentId } from '../engine/textures';
import { battlement, castleTower, chariot, column, curtain, domeHall, hall, lantern, palisade, pavilion, pylon, ship, stonePagoda, temple, tent, timberHouse, torii, trophy, type Prop } from './arch';
import { cart, dome, rock, stakes, tower, wornBox, yurt } from './shapes';

export interface Culture {
  /** узор на тканях и щитах */
  style: OrnamentId;
  /** цвета знамён: свои и противника */
  own: [number, number];
  foe: [number, number];
  flag: 'side' | 'tall' | 'swallow';
  house?: (m: Materials, w: number, d: number, seed: number) => Prop;
  /** крепостная стена (для городских арен) */
  wall: (m: Materials, w: number, seed: number) => Prop;
  camp: (m: Materials, i: number) => Prop;
  deco: ((m: Materials, i: number) => Prop)[];
  /** опоры по бокам завесы */
  flank: (m: Materials) => Prop;
  /** перекрытие над проходом (если он узкий) */
  span?: (m: Materials, w: number) => Prop;
  landmark: (m: Materials) => { p: Prop; x?: number; z?: number; s?: number; y?: number }[];
}

const stone = (m: Materials, tint = 0xd8d0c0) => m.world({ surface: 'stone', scale: 2.6, tint });
const brick = (m: Materials, tint = 0xd8b490) => m.world({ surface: 'brick', scale: 2.4, tint });
const wood = (m: Materials) => m.world({ surface: 'wood', scale: 1.5, tint: 0xa88c70 });
const cartProp = (m: Materials): Prop => ({ parts: [{ g: cart(), m: wood(m) }], box: [0.95, 1.2], top: 1.2 });
const stakesProp = (m: Materials, i: number): Prop => ({ parts: [{ g: stakes(5, i), m: wood(m) }], box: [1, 0.45], top: 1.5 });
const boulder = (m: Materials, i: number): Prop => ({ parts: [{ g: rock(i % 6, 0, 2).scale(1.1, 1.1, 1.1), m: m.world({ surface: 'rock', scale: 2.4, tint: 0xd0c4b0 }) }], r: 0.9, top: 1 });
const tow = (mat: THREE.Material, r: number, h: number, seed: number): Prop => ({ parts: [{ g: tower(r, h, seed), m: mat }], r, top: h });
const crates = (m: Materials, i: number): Prop => ({ parts: [{ g: merge([wornBox(0.8, 0.7, 0.7, i, 0, 0), wornBox(0.6, 0.55, 0.6, i + 1, 0, 0).translate(0.75, 0, 0.2), wornBox(0.55, 0.5, 0.55, i + 2, 0, 0).rotateY(0.5).translate(0.1, 0.7, 0)]), m: wood(m) }], r: 0.75, top: 1.2 });
/** дверь, косяки, ставни и карниз на фасаде */
const openings = (w: number, h: number, d: number) => {
  const b = (x: number, y: number, W: number, H: number, D = 0.16) => new THREE.BoxGeometry(W, H, D).translate(x, y, d / 2 + 0.03);
  return merge([b(0, 1.05, 1.1, 2.1), b(-0.62, 1.1, 0.16, 2.3, 0.3), b(0.62, 1.1, 0.16, 2.3, 0.3), b(0, 2.28, 1.6, 0.2, 0.4), b(0, h - 0.12, w * 0.98, 0.18, 0.3),
    ...[-1, 1].flatMap((q) => [b(q * w * 0.3 - 0.48, h * 0.65, 0.34, 0.85), b(q * w * 0.3 + 0.48, h * 0.65, 0.34, 0.85), b(q * w * 0.3, h * 0.65 - 0.46, 0.9, 0.12, 0.3), b(q * w * 0.3, h * 0.65 + 0.46, 0.9, 0.12, 0.3), b(q * w * 0.3, h * 0.65, 0.05, 0.8, 0.2)])]);
};
/** курган с каменным кольцом */
const kurgan = (m: Materials, R: number): Prop => ({
  parts: [
    { g: new THREE.SphereGeometry(R, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.42, 1), m: m.world({ surface: 'grass', scale: 3, tint: 0xd0b880 }) },
    { g: merge(Array.from({ length: Math.round(R * 3.2) }, (_, i) => { const a = (i / Math.round(R * 3.2)) * 6.283; return rock(i % 5, 0, 1).scale(0.5, 0.5, 0.5).translate(Math.sin(a) * (R + 0.3), 0.1, Math.cos(a) * (R + 0.3)); })), m: m.world({ surface: 'rock', scale: 2, tint: 0xc8b8a0 }) },
  ], r: R, top: R * 0.42,
});
const felt = (m: Materials, r: number, c: number, t: number): Prop => { const y = yurt(r); return { parts: [{ g: y.felt, m: m.world({ surface: 'plaster', scale: 2.6, tint: 0xe8dcc8 }) }, { g: y.band, m: m.fabric(c, t, [1, 1]) }, { g: y.wood, m: wood(m) }], r: r * 1.06, top: 3 }; };
const pillar = (m: Materials, h: number, tint: number): Prop => ({ parts: [{ g: merge([column(h, 0.5), wornBox(1.7, 0.5, 1.7, 2)]), m: stone(m, tint) }], r: 0.85, top: h });

export const CULTURES = {
  saka: {
    style: 'steppe',
    own: [0x8c2a1c, 0xe0b04a], foe: [0x4a2a6a, 0xe0b048], flag: 'swallow',
    wall: (m, w, s) => battlement(brick(m), w, 4, s),
    camp: (m, i) => (i % 3 === 2 ? cartProp(m) : felt(m, i % 2 ? 2.4 : 3, 0x8c2a1c, 0xe0b04a)),
    deco: [(m, i) => kurgan(m, 2 + (i % 3) * 0.7), boulder, (m) => trophy(m, 0xc89a48), stakesProp],
    flank: (m) => ({ parts: [{ g: merge([wornBox(1.5, 0.5, 1.5, 3), rod([0, 0, 0], [0, 5, 0], 0.2, 0.16, 8), rod([-0.8, 4.2, 0], [0.8, 4.2, 0], 0.07)]), m: wood(m) }, { g: merge([new THREE.TorusGeometry(0.42, 0.07, 8, 26).translate(0, 5.3, 0), ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => rod([Math.sin(i * 0.785) * 0.46, 5.3 + Math.cos(i * 0.785) * 0.46, 0], [Math.sin(i * 0.785) * 0.75, 5.3 + Math.cos(i * 0.785) * 0.75, 0], 0.03, 0.005))]), m: m.plain(0xe0b048, 0.3, 1) }], r: 0.8, top: 5 }),
    landmark: (m) => [{ p: kurgan(m, 13), z: 34 }, { p: kurgan(m, 7), x: -26, z: 30 }, { p: kurgan(m, 8), x: 28, z: 33 }],
  },
  greece: {
    style: 'meander',
    own: [0x2a5a9a, 0xe8e0d0], foe: [0x6a3a7a, 0xe0b048], flag: 'side',
    wall: (m, w, s) => battlement(stone(m, 0xeee0c8), w, 4.5, s),
    camp: (m, i) => (i % 3 === 2 ? trophy(m, 0xb88a48) : tent(m, 0xd8ccb0, 0x8a1c1c)),
    deco: [(m, i) => ({ parts: [{ g: column(1.4 + (i % 4) * 0.7, 0.45, 0.6), m: stone(m, 0xf0e4d0) }], r: 0.5, top: 2 }), boulder, (m) => trophy(m, 0xb88a48), (m, i) => ({ parts: [{ g: merge([column(3, 0.42).rotateZ(Math.PI / 2).translate(1.5, 0.35, 0), column(0.9, 0.42, 0.3).translate(2.4, 0, 1)]), m: stone(m, 0xf0e4d0) }], box: [1.8, 0.6], top: 0.9 + (i % 2) * 0.1 })],
    flank: (m) => pillar(m, 5, 0xf2e6d2),
    landmark: (m) => [{ p: temple(m, 5, 8, 5.4), z: 34, x: 4 }, { p: temple(m, 3, 5, 4, true), z: 27, x: -22 }],
  },
  /** Византийские и османские стены: полосы кирпича и камня */
  bosporus: {
    style: 'star',
    own: [0xa02020, 0xe8d080], foe: [0x7a2438, 0xe0c060], flag: 'swallow',
    house: (m, w, d, s) => {
      const h = 4 + (s % 4) * 0.8;
      return { parts: [{ g: wornBox(w, h, d, s, s % 5 === 0 ? 1.8 : 0, 0.02), m: s % 2 ? brick(m, 0xd8a888) : stone(m) }, ...(s % 5 ? [{ g: new THREE.CylinderGeometry(0.1, Math.min(w, d) * 0.78, 1.5, 4).rotateY(Math.PI / 4).scale(w / Math.min(w, d), 1, d / Math.min(w, d)).translate(0, h + 0.7, 0).toNonIndexed(), m: brick(m, 0xc06a48) }] : []), { g: openings(w, h, d), m: wood(m) }, { g: merge([-1, 1].map((q) => new THREE.BoxGeometry(0.5, 0.75, 0.1).translate(q * w * 0.3, h * 0.65, d / 2))), m: s % 3 ? m.plain(0x0c0a08, 1) : m.plain(0x100a06, 1, 0, 0xff8a34, 0.35) }], box: [w / 2, d / 2], top: h };
    },
    wall: (m, w, s) => battlement(brick(m, 0xe0b898), w, 8, s, s % 4 === 1 ? 2.5 : 0.3, 2.4),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : pavilion(m, i % 2 ? 1.9 : 2.5, 0xa02020, 0xe8d8b0)),
    deco: [crates, (m, i) => ({ parts: [{ g: wornBox(3, 1.5, 1.4, i, 0.9), m: brick(m) }], box: [1.5, 0.7], top: 1 }), boulder, cartProp],
    flank: (m) => tow(brick(m, 0xe0b898), 2, 9, 3),
    landmark: (m) => [{ p: domeHall(m, 20, 0xe0b498, 0x7a8890), z: 40 }, { p: tow(brick(m), 3, 14, 4), x: -20, z: 28 }, { p: tow(brick(m), 3, 14, 5), x: 20, z: 28 }],
  },
  /** Походный лагерь у гор Анатолии */
  anatolia: {
    style: 'star',
    own: [0x1f5a62, 0xe0c070], foe: [0x7a2438, 0xe0c060], flag: 'swallow',
    wall: (m, w, s) => battlement(stone(m), w, 6, s),
    camp: (m, i) => (i % 3 === 2 ? cartProp(m) : felt(m, i % 2 ? 2.3 : 2.9, 0x1f5a62, 0xe0c070)),
    deco: [boulder, crates, stakesProp, (m) => pavilion(m, 1.7, 0x7a2438, 0xe0c890)],
    flank: (m) => tow(stone(m, 0xc8bca8), 1.7, 7, 3),
    landmark: (m) => [{ p: battlement(stone(m, 0xc8bca8), 34, 7, 3, 0.6, 2.4), z: 34, y: -0.5 }, { p: tow(stone(m, 0xc8bca8), 3.6, 14, 4), x: -17, z: 34 }, { p: tow(stone(m, 0xc8bca8), 3.6, 12, 5), x: 17, z: 34 }, { p: pavilion(m, 4, 0x6a1c50, 0xe0c060), x: 0, z: 24 }],
  },
  hungary: {
    style: 'lozenge',
    own: [0xa02020, 0xe8d080], foe: [0x2a5a3a, 0xe8dcb8], flag: 'side',
    wall: (m, w, s) => battlement(stone(m), w, 6, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : pavilion(m, i % 2 ? 1.9 : 2.5, 0xa02020, 0xe8d8b0)),
    deco: [stakesProp, crates, cartProp, (m) => pavilion(m, 1.8, 0x2a5a3a, 0xe8dcb8)],
    flank: (m) => palisade(m, 3.4, 4, 3.4),
    landmark: (m) => [{ p: timberHouse(m, 9, 7, 3), z: 34, x: -8 }, { p: castleTower(m, 2.6, 13, 5, 0x6a3a2c), z: 35, x: 4 }, { p: timberHouse(m, 7, 6, 5), z: 32, x: 13 }],
  },
  japan: {
    style: 'waves',
    own: [0x1c2a4a, 0xe8e4d8], foe: [0x34482c, 0xe0c060], flag: 'tall',
    house: (m, w, d, s) => hall(m, w, d, 2.7, { base: 0.4, floors: s % 4 === 0 ? 2 : 1 }),
    wall: (m, w, s) => battlement(stone(m, 0xb8b4a8), w, 4, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : curtain(m, 6, 0x1c2a4a, 0xe8e4d8)),
    deco: [lantern, boulder, (m) => curtain(m, 5, 0x34482c, 0xe8dcb0), (m, i) => palisade(m, 3.4, i, 1.4), lantern],
    flank: lantern,
    span: (m, w) => torii(m, w, 5.4),
    landmark: (m) => [{ p: hall(m, 13, 11, 3.8, { floors: 3, base: 3.4 }), z: 36 }, { p: torii(m, 8, 7), z: 24 }],
  },
  /** Берег Хакаты: каменный вал и корабли */
  hakata: {
    style: 'waves',
    own: [0x1c2a4a, 0xe8e4d8], foe: [0x4a3524, 0xd0a040], flag: 'tall',
    wall: (m, w, s) => battlement(stone(m, 0xb8b4a8), w, 3, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : curtain(m, 6, 0x1c2a4a, 0xe8e4d8)),
    deco: [(m, i) => ({ parts: [{ g: wornBox(5, 1.7, 1.6, i, 0.25, 0.14), m: m.world({ surface: 'rock', scale: 1.8, tint: 0xc4bcae }) }], box: [2.5, 0.8], top: 1.7 }), boulder, crates, lantern],
    flank: (m) => ({ parts: [{ g: wornBox(3.4, 2.6, 2.4, 3, 0.3, 0.14), m: m.world({ surface: 'rock', scale: 1.8, tint: 0xc4bcae }) }], box: [1.7, 1.2], top: 2.5 }),
    span: (m, w) => torii(m, w, 5.4),
    landmark: (m) => [{ p: ship(m, 0xc8b088, 0x6a3420, 1.4), z: 27, x: -4, s: 1.7 }, { p: ship(m, 0xb89a78, 0x6a3420, 1.4), z: 34, x: 18, s: 1.7 }, { p: ship(m, 0xc0a880, 0x6a3420, 1.4), z: 40, x: -26, s: 1.7 }],
  },
  korea: {
    style: 'lattice',
    own: [0x7a1c24, 0xe0c070], foe: [0x34482c, 0xe0c060], flag: 'side',
    house: (m, w, d, s) => hall(m, w, d, 2.6, { base: 0.6, wood: s % 2 ? 0x9a4434 : 0x7a5444, roof: 0x4a525c }),
    wall: (m, w, s) => battlement(stone(m, 0xc4bcac), w, 4.6, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : tent(m, 0xc8bc9c, 0x7a1c24)),
    deco: [(m, i) => stonePagoda(m, 3 + (i % 3)), boulder, (m, i) => palisade(m, 3.6, i, 1.7), stakesProp],
    flank: (m) => battlement(stone(m, 0xc4bcac), 4, 4.4, 5, 0, 2),
    span: (m, w) => { const h = hall(m, w + 2, 3.4, 1.9, { base: 0, wood: 0xa04434, roof: 0x4a525c }); return { parts: h.parts.slice(0, 3).map((p) => ({ g: p.g.translate(0, 4.6, 0), m: p.m })) }; },
    landmark: (m) => [{ p: hall(m, 15, 9, 3.8, { floors: 2, base: 2.4, wood: 0xa04434, roof: 0x4a525c }), z: 35 }, { p: battlement(stone(m, 0xc4bcac), 16, 5, 6), x: -20, z: 33 }, { p: battlement(stone(m, 0xc4bcac), 16, 5, 7), x: 20, z: 33 }],
  },
  france: {
    style: 'lozenge',
    own: [0x20409a, 0xe6c460], foe: [0xb03028, 0xe8e0d0], flag: 'swallow',
    house: (m, w, d, s) => timberHouse(m, w, d, s),
    wall: (m, w, s) => battlement(stone(m), w, 7.5, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : pavilion(m, i % 2 ? 1.8 : 2.4, 0x20409a, 0xe8dcc0)),
    deco: [stakesProp, cartProp, (m, i) => palisade(m, 3.6, i, 1.5), (m) => pavilion(m, 1.7, 0xb03028, 0xe8e0d0), crates],
    flank: (m) => castleTower(m, 1.8, 8, 3),
    landmark: (m) => [{ p: castleTower(m, 4, 20, 2), z: 40 }, { p: castleTower(m, 3, 14, 3), x: -15, z: 34 }, { p: castleTower(m, 3, 14, 4), x: 15, z: 34 }, { p: battlement(stone(m), 14, 8, 6), x: -7.5, z: 35 }, { p: battlement(stone(m), 14, 8, 7), x: 7.5, z: 35 }],
  },
  /** Древний Восток: Кадеш */
  kadesh: {
    style: 'lotus',
    own: [0x1c5aa0, 0xe8b840], foe: [0x7a3a24, 0xe0c080], flag: 'side',
    wall: (m, w, s) => battlement(brick(m, 0xe0c098), w, 5, s),
    camp: (m, i) => (i % 3 === 2 ? chariot(m) : tent(m, 0xe0d4b4, 0x1c5aa0)),
    deco: [chariot, boulder, (m, i) => ({ parts: [{ g: wornBox(3, 1.4, 1.2, i, 0.8), m: brick(m, 0xe0c098) }], box: [1.5, 0.6], top: 1 }), crates],
    flank: (m) => tow(brick(m, 0xe0c098), 1.8, 7, 4),
    landmark: (m) => [{ p: battlement(brick(m, 0xe0c098), 34, 9, 3, 0.4, 3), z: 36 }, ...[-17, -6, 6, 17].map((x, i) => ({ p: tow(brick(m, 0xe0c098), 3, 13, i + 2), x, z: 36 }))],
  },
  /** Левант времён султанов */
  levant: {
    style: 'star',
    own: [0xc09030, 0x7a1c1c], foe: [0xe4decc, 0x9a2020], flag: 'swallow',
    wall: (m, w, s) => battlement(stone(m, 0xe6d2ac), w, 5.5, s),
    camp: (m, i) => (i % 3 === 2 ? crates(m, i) : pavilion(m, i % 2 ? 1.8 : 2.5, 0xc09030, 0xf0e4c8)),
    deco: [boulder, crates, (m, i) => ({ parts: [{ g: wornBox(3.4, 1.6, 1.2, i, 1), m: stone(m, 0xe6d2ac) }], box: [1.7, 0.6], top: 1.1 }), stakesProp],
    flank: (m) => tow(stone(m, 0xe6d2ac), 1.8, 7.5, 4),
    landmark: (m) => [{ p: battlement(stone(m, 0xe6d2ac), 26, 8, 3, 0.3, 2.6), z: 35 }, { p: tow(stone(m, 0xe6d2ac), 3.4, 13, 2), x: -13, z: 35 }, { p: tow(stone(m, 0xe6d2ac), 3.4, 13, 6), x: 13, z: 35 }, { p: { parts: [{ g: merge([wornBox(7, 5, 7, 2, 0, 0.03), new THREE.CylinderGeometry(3, 3.1, 1.6, 20).translate(0, 5.6, 0), dome(3.1, 3.4, 14).translate(0, 6.3, 0)]), m: stone(m, 0xf0e2c4) }] }, z: 44, y: 1 }],
  },
  /** Египетская арка для Зала народов */
  egypt: {
    style: 'lotus',
    own: [0x1c5aa0, 0xe8b840], foe: [0x7a3a24, 0xe0c080], flag: 'side',
    wall: (m, w, s) => battlement(stone(m, 0xe6c898), w, 5, s),
    camp: (m) => tent(m, 0xe0d4b4, 0x1c5aa0), deco: [boulder], flank: (m) => pillar(m, 6, 0xe6c898),
    landmark: (m) => [{ p: pylon(m, 18, 11) }],
  },
} satisfies Record<string, Culture>;
export type CultureId = keyof typeof CULTURES;
