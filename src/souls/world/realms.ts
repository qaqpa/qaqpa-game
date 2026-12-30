// Главы, собранные конструктором: Томирис (основная линия) и «Всемирная история» (6 стран × 3 главы).
// Тексты и вопросы — в src/content/world/*.json, id совпадают.
import * as THREE from 'three';
import { rod, merge } from '../actors/gear';
import { cannon, chariot, put, ship } from './arch';
import type { Level, LevelDef } from './level';
import { realm, type RealmSpec } from './realm';

/** Корабли у берега: x < 0 или x > 0 — со стороны воды */
const fleet = (side: number, zs: number[], sail: number, trim: number, high: number, s = 1.25) => (l: Level) => {
  zs.forEach((z, i) => {
    let x = 0;
    // ищем место, где вода уже достаточно глубокая
    while (Math.abs(x) < 70 && l.heightAt(x, z) > -2.2) x += side;
    put(l, ship(l.m, sail, trim, high), x + side * (3 + (i % 2) * 8), z, side * (1.2 + i * 0.2), { y: -1.5 - l.heightAt(x + side * (3 + (i % 2) * 8), z), s, solid: false });
  });
};
const guns = (at: [number, number, number][], big = 1) => (l: Level) => at.forEach(([x, z, a]) => {
  if (l.edge(x, z) < 1.5) put(l, cannon(l.m, big), x, z, a);
  const balls = merge(Array.from({ length: 6 }, (_, i) => new THREE.SphereGeometry(0.13 * big, 10, 8).translate((i % 3) * 0.27 * big, 0.12 * big + (i > 2 ? 0.2 * big : 0), 0)));
  l.add(balls, l.m.plain(0x3a3836, 0.7, 0.3), x + 1.4 * big, z + 0.4);
});
const chariots = (at: [number, number, number][]) => (l: Level) => at.forEach(([x, z, a]) => put(l, chariot(l.m), x, z, a));
/** стрелы, торчащие из земли */
const arrows = (l: Level) => {
  const r = l.rand, g = merge([rod([0, 0, 0], [0.1, 0.75, 0.16], 0.009, 0.008, 4), new THREE.BoxGeometry(0.07, 0.14, 0.006).translate(0.092, 0.69, 0.147)]);
  l.scatter(g, l.m.plain(0x8a7050, 0.9), Array.from({ length: 260 }, () => ({ x: -30 + r() * 60, z: r() * 150, ry: r() * 1.2, y: -0.05 })).filter((p) => l.edge(p.x, p.z) < -0.4), false);
};

const LIST: Omit<RealmSpec, 'tier'>[] = [
  { id: 'tomyris', route: 'valley', walls: 'hills', mood: 'dusk', soil: 'dry', trees: [], water: 'river', culture: 'saka', hero: 'sakaHero', ally: 'sakaHero', foe: 'persian' },
  // Греция
  { id: 'marathon', route: 'valley', walls: 'hills', mood: 'day', soil: 'dry', trees: [['olive', 120], ['cypress', 70]], water: 'sea', culture: 'greece', hero: 'greekHero', ally: 'greekHero', foe: 'persian', extra: fleet(-1, [10, 34, 62, 90, 112], 0xe0d0b0, 0x7a3a5a, 1.2) },
  { id: 'thermopylae', route: 'pass', walls: 'cliffs', mood: 'dawn', soil: 'dry', trees: [['olive', 90], ['cypress', 60]], water: 'sea', culture: 'greece', hero: 'greekHero', ally: 'greekHero', foe: 'persian', extra: arrows },
  { id: 'gaugamela', route: 'fork', walls: 'hills', mood: 'heat', soil: 'desert', trees: [['palm', 40]], culture: 'kadesh', style: 'meander', hero: 'macedonHero', ally: 'macedonHero', foe: 'persian', extra: chariots([[-9, 44, 2.6], [-27, 60, 1], [5, 88, 2.2], [31, 60, -1]]) },
  // Турция
  { id: 'manzikert', route: 'fork', mirror: true, walls: 'hills', mood: 'dusk', soil: 'dry', trees: [['pine', 50]], culture: 'anatolia', hero: 'seljukHero', ally: 'seljukHero', foe: 'byzantine' },
  { id: 'constantinople', route: 'streets', walls: 'city', mood: 'night', soil: 'pave', trees: [['cypress', 60]], culture: 'bosporus', hero: 'ottomanHero', ally: 'ottomanHero', foe: 'byzantine', extra: guns([[2.4, -4.6, 0.15], [-2.6, 13, 0.1]], 1.3) },
  { id: 'mohacs', route: 'valley', mirror: true, walls: 'hills', mood: 'storm', soil: 'mud', trees: [['oak', 130]], water: 'river', culture: 'hungary', style: 'star', hero: 'ottomanHero', ally: 'ottomanHero', foe: 'hungarian', extra: guns([[-6, 17, 0], [6, 19, 0], [-14, 48, 0.4]]) },
  // Япония
  { id: 'koan', route: 'valley', walls: 'hills', mood: 'storm', soil: 'desert', trees: [['pine', 130]], water: 'sea', culture: 'hakata', hero: 'samuraiHero', ally: 'samuraiHero', foe: 'mongol', extra: fleet(-1, [16, 44, 70, 98], 0xc8b088, 0x6a3420, 1.4, 1.5) },
  { id: 'okehazama', route: 'pass', walls: 'cliffs', mood: 'storm', soil: 'meadow', trees: [['spruce', 120], ['bamboo', 110]], culture: 'japan', hero: 'samuraiHero', ally: 'samuraiHero', foe: 'samurai' },
  { id: 'sekigahara', route: 'fork', walls: 'hills', mood: 'mist', soil: 'meadow', trees: [['maple', 150], ['pine', 70]], culture: 'japan', hero: 'samuraiHero', ally: 'samuraiHero', foe: 'samurai' },
  // Корея
  { id: 'salsu', route: 'valley', mirror: true, walls: 'hills', mood: 'mist', soil: 'meadow', trees: [['pine', 120], ['maple', 60]], water: 'river', culture: 'korea', hero: 'koreanHero', ally: 'koreanHero', foe: 'sui' },
  { id: 'gwiju', route: 'pass', mirror: true, walls: 'cliffs', mood: 'snow', soil: 'snow', trees: [['pine', 110], ['spruce', 90]], culture: 'korea', hero: 'koreanHero', ally: 'koreanHero', foe: 'khitan' },
  { id: 'haengju', route: 'fork', mirror: true, walls: 'hills', mood: 'spring', soil: 'meadow', trees: [['pine', 90], ['sakura', 80]], culture: 'korea', hero: 'koreanHero', ally: 'koreanHero', foe: 'samurai', extra: guns([[5, 15, 0], [-6, 18, 0.2]], 0.8) },
  // Франция
  { id: 'bouvines', route: 'fork', walls: 'hills', mood: 'day', soil: 'wheat', trees: [['oak', 130]], culture: 'france', hero: 'frenchHero', ally: 'frenchHero', foe: 'imperial' },
  { id: 'orleans', route: 'streets', mirror: true, walls: 'city', mood: 'dawn', soil: 'pave', trees: [['oak', 60]], culture: 'france', hero: 'frenchPlate', ally: 'frenchPlate', foe: 'english' },
  { id: 'castillon', route: 'valley', walls: 'hills', mood: 'dusk', soil: 'meadow', trees: [['oak', 140], ['cypress', 30]], water: 'river', culture: 'france', hero: 'frenchPlate', ally: 'frenchPlate', foe: 'english', extra: guns([[6, 20, 0.2], [-5, 22, 0], [15, 44, 0.3]]) },
  // Египет
  { id: 'kadesh', route: 'valley', mirror: true, walls: 'hills', mood: 'heat', soil: 'dry', trees: [['palm', 80], ['olive', 60]], water: 'river', culture: 'kadesh', hero: 'egyptHero', ally: 'egyptHero', foe: 'hittite', extra: chariots([[-5, 29, 0.4], [-16, 47, 1.8], [-27, 70, 2.6]]) },
  { id: 'hattin', route: 'pass', mirror: true, walls: 'cliffs', mood: 'heat', soil: 'desert', trees: [['olive', 40]], culture: 'levant', hero: 'mamlukHero', ally: 'mamlukHero', foe: 'crusader' },
  { id: 'ainjalut', route: 'fork', walls: 'hills', mood: 'dawn', soil: 'dry', trees: [['olive', 90], ['palm', 50]], culture: 'levant', hero: 'mamlukHero', ally: 'mamlukHero', foe: 'mongol' },
];

// первой в списке стоит Томирис, дальше — по три главы на страну
const SPECS: RealmSpec[] = LIST.map((s, i) => ({ ...s, tier: i ? (i - 1) % 3 : 0 }));

/** Описания уровней: строятся в момент загрузки главы */
export const REALMS: Record<string, () => LevelDef> = Object.fromEntries(SPECS.map((s) => [s.id, () => realm(s)]));
export const realmSpec = (id: string) => SPECS.find((s) => s.id === id);
