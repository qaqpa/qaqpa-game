// Воины разных народов для режима «Всемирная история» и главы о Томирис.
// Одна «армия» = меч, копьё, лук, тяжёлый воин, командир. Все командиры — вымышленные безымянные персонажи.
import type { FigureOptions } from './figure';
import type { Look } from './body';

export type Kit = Omit<FigureOptions, 'detail'>;
type Base = Omit<Look, 'id'>;

/** Собрать армию из общего облика и отличий по ролям */
function army<K extends string>(name: K, base: Base, boss: { look: Partial<Look>; weapon: Kit['weapon']; twoHand: number }, o: {
  sword?: Partial<Look>; spear?: Partial<Look>; archer?: Partial<Look>; heavy?: Partial<Look>;
  blade: Kit['weapon']; bladeHand?: number; shield?: Kit['shield']; pole?: Kit['weapon']; heavyArm: Kit['weapon']; heavyHand: number;
}) {
  const look = (role: string, x: Partial<Look> = {}): Look => ({ ...base, ...x, id: `${name}${role}` });
  return {
    [`${name}Sword`]: { look: look('Sword', o.sword), weapon: o.blade, shield: o.shield, twoHand: o.bladeHand },
    [`${name}Spear`]: { look: look('Spear', o.spear), weapon: o.pole ?? 'spear', twoHand: 0.55 },
    [`${name}Archer`]: { look: look('Archer', { armor: 'none', plume: undefined, ...o.archer }), weapon: 'bow' },
    [`${name}Heavy`]: { look: look('Heavy', { scale: 1.14, bulk: 1.16, ...o.heavy }), weapon: o.heavyArm, twoHand: o.heavyHand },
    [`${name}Boss`]: { look: look('Boss', { scale: 1.34, bulk: 1.14, ...boss.look }), weapon: boss.weapon, twoHand: boss.twoHand },
  } as Record<`${K}${'Sword' | 'Spear' | 'Archer' | 'Heavy' | 'Boss'}`, Kit>;
}

const mail = { armor: 'mail', armorColor: 0x85837c } as const;

export const WORLD_KIT = {
  // ── герои ──
  sakaHero: {
    look: { id: 'sakahero', coat: 0x8c2a1c, trim: 0xe0b04a, hem: 0.46, trousers: 0x4a2c20, boots: 0x3c2414, armor: 'lamellar', armorColor: 0xc89a48, hat: 'saka', hatColor: 0x8c2a1c, beard: 'none', furCollar: 0x6a5038, cape: 0x4a3426 },
    weapon: 'xiphos', shield: { color: 0x5a3420, trim: 0xd8a848 },
  },
  tomyris: {
    look: { id: 'tomyris', bulk: 0.9, coat: 0x7a1c2a, trim: 0xe6b850, hem: 0.18, trousers: 0x3a2420, boots: 0x3c2414, armor: 'lamellar', armorColor: 0xd0a24c, hat: 'saka', hatColor: 0x6a1420, beard: 'none', hair: 0x17100c, furCollar: 0x8a7258, cape: 0x5a1420 },
    weapon: 'staff',
  },
  greekHero: {
    look: { id: 'greekhero', coat: 0x8a1c1c, trim: 0xd8b060, hem: 0.52, trousers: 0x5a3a2a, boots: 0xb08040, armor: 'plate', armorColor: 0xb88a48, hat: 'corinthian', hatColor: 0xb88a48, plume: 0x9a1a1a, beard: 'none', bareArms: true, bareLegs: true, cape: 0x7a1616 },
    weapon: 'xiphos', shield: { color: 0x8a1c1c, trim: 0xd8b060, shape: 'aspis' },
  },
  macedonHero: {
    look: { id: 'macedonhero', coat: 0x4a2a6a, trim: 0xe0c070, hem: 0.5, trousers: 0x5a3a2a, boots: 0xb08040, armor: 'linen', armorColor: 0xe0d6c0, hat: 'corinthian', hatColor: 0xc09a58, plume: 0xe8e0d0, beard: 'none', bareArms: true, bareLegs: true, cape: 0x4a2a6a },
    weapon: 'xiphos', shield: { color: 0xc8a050, trim: 0xf0d890, shape: 'aspis' },
  },
  seljukHero: {
    look: { id: 'seljukhero', coat: 0x1f5a62, trim: 0xd8b058, hem: 0.36, trousers: 0x6a5a44, boots: 0x4a2c18, armor: 'lamellar', armorColor: 0x8e8a80, hat: 'turban', beard: 'short', cape: 0x20464e },
    weapon: 'sabre', shield: { color: 0x1f5a62, trim: 0xe0c070 },
  },
  ottomanHero: {
    look: { id: 'ottomanhero', coat: 0xa02020, trim: 0xe0c060, hem: 0.3, trousers: 0x2a3a5a, boots: 0x9a7020, ...mail, hat: 'turban', beard: 'short', cape: 0x7a1414 },
    weapon: 'sabre', shield: { color: 0xa02020, trim: 0xe8d080 },
  },
  samuraiHero: {
    look: { id: 'jhero', coat: 0x22304a, trim: 0xb02a24, hem: 0.36, trousers: 0x2a2a34, boots: 0x2a2220, armor: 'lamellar', armorColor: 0x3a3c4a, hat: 'kabuto', hatColor: 0x20222c, beard: 'none', cape: 0x8a1e1c },
    weapon: 'katana', twoHand: -0.1,
  },
  koreanHero: {
    look: { id: 'koreanhero', coat: 0x7a1c24, trim: 0xe0c070, hem: 0.3, trousers: 0x2c3444, boots: 0x20202a, armor: 'lamellar', armorColor: 0x6a6660, hat: 'tugu', plume: 0x8a1418, beard: 'short', cape: 0x2a3c60 },
    weapon: 'sword', shield: { color: 0x7a1c24, trim: 0xd8b868 },
  },
  frenchHero: {
    look: { id: 'frenchhero', coat: 0x20409a, trim: 0xe6c460, hem: 0.26, trousers: 0x4a4a50, boots: 0x4a3a2c, ...mail, hat: 'nasal', beard: 'none', cape: 0x20409a },
    weapon: 'sword', shield: { color: 0x20409a, trim: 0xe6c460, shape: 'heater' },
  },
  frenchPlate: {
    look: { id: 'frenchplate', coat: 0x20409a, trim: 0xe6c460, hem: 0.42, trousers: 0x5a5a62, boots: 0x6a6a70, armor: 'plate', armorColor: 0xa8a8ac, hat: 'kettle', beard: 'none', cape: 0xe0dccc },
    weapon: 'sword', shield: { color: 0x20409a, trim: 0xe6c460, shape: 'heater' },
  },
  egyptHero: {
    look: { id: 'egypthero', skin: 0x8a5634, coat: 0xe8dfca, trim: 0x2a5aa0, hem: 0.5, trousers: 0x8a5634, boots: 0x9a6a30, armor: 'linen', armorColor: 0xd8c8a0, hat: 'nemes', beard: 'none', bareArms: true, bareLegs: true },
    weapon: 'khopesh', shield: { color: 0xd8b070, trim: 0x2a5aa0, shape: 'tall' },
  },
  mamlukHero: {
    look: { id: 'mamlukhero', skin: 0x96643c, coat: 0xd0a030, trim: 0x7a1c1c, hem: 0.28, trousers: 0x6a2020, boots: 0x5a3418, armor: 'lamellar', armorColor: 0x9a8a60, hat: 'turban', beard: 'short', cape: 0xb08420 },
    weapon: 'sabre', shield: { color: 0xc09030, trim: 0x7a1c1c },
  },
  // ── собеседники ──
  jeanne: { look: { id: 'jeanne', bulk: 0.9, coat: 0xe4e0d4, trim: 0x20409a, hem: 0.4, trousers: 0x5a5a62, boots: 0x6a6a70, armor: 'plate', armorColor: 0xb8b8bc, hat: 'bare', hair: 0x4a2c18, beard: 'none', cape: 0xe4e0d4 }, weapon: 'sword' },

  // ── армии ──
  ...army('persian', { skin: 0x9c6a42, coat: 0x6a3a7a, trim: 0xe0b048, hem: 0.24, trousers: 0xb0702c, boots: 0x5a3a20, armor: 'none', hat: 'tiara', hatColor: 0xd0a850, beard: 'short' },
    { look: { coat: 0x20406a, armor: 'lamellar', armorColor: 0xc89c4c, hatColor: 0xe0c070, beard: 'long', cape: 0x5a2070, trim: 0xf0c860 }, weapon: 'spear', twoHand: 0.6 },
    { sword: { armor: 'linen', armorColor: 0xc8b890 }, spear: { coat: 0xa85a2a, hatColor: 0xb89040 }, archer: { coat: 0x2f6a6a }, heavy: { coat: 0x2a3a5a, armor: 'lamellar', armorColor: 0x9a8250, beard: 'long' }, blade: 'xiphos', shield: { color: 0xa87a3a, trim: 0x5a2a5a, shape: 'tall' }, heavyArm: 'axe', heavyHand: 0.4 }),
  ...army('byzantine', { coat: 0x7a2438, trim: 0xd8b048, hem: 0.34, trousers: 0x4a4038, boots: 0x6a3a20, armor: 'lamellar', armorColor: 0x8a8478, hat: 'nasal', beard: 'short' },
    { look: { coat: 0x5a1a4a, armorColor: 0xc0a050, hatColor: 0xc8a858, cape: 0x6a1c50, plume: 0xb02030, beard: 'long' }, weapon: 'axe', twoHand: 0.42 },
    { spear: { coat: 0x3a4a6a, ...mail }, archer: { coat: 0x5a5038, hat: 'kettle' }, heavy: { armorColor: 0x6a665c, plume: 0x8a1c2a, cape: 0x4a1a2a }, blade: 'sword', shield: { color: 0x7a2438, trim: 0xe0c060 }, heavyArm: 'mace', heavyHand: 0 }),
  ...army('hungarian', { coat: 0x2a5a3a, trim: 0xd8c8a0, hem: 0.38, trousers: 0x5a2a24, boots: 0x3a2418, ...mail, hat: 'kettle', beard: 'short' },
    { look: { coat: 0x7a2020, armor: 'plate', armorColor: 0x9a9aa0, hat: 'greathelm', hatColor: 0x9a9aa0, plume: 0xd0c0a0, cape: 0x2a5a3a, beard: 'none' }, weapon: 'greatsword', twoHand: -0.16 },
    { spear: { coat: 0x7a2c24 }, archer: { hat: 'hood', hatColor: 0x4a4a34 }, heavy: { armor: 'plate', armorColor: 0x8a8a90 }, blade: 'sword', shield: { color: 0x2a5a3a, trim: 0xe0d0a0, shape: 'heater' }, heavyArm: 'mace', heavyHand: 0 }),
  // войско рода-соперника в Японии: тёмно-зелёные цвета
  ...army('samurai', { coat: 0x3a4a34, trim: 0xc8a850, hem: 0.4, trousers: 0x34302a, boots: 0x2a2220, armor: 'lamellar', armorColor: 0x3c3830, hat: 'jingasa', beard: 'none' },
    { look: { coat: 0x2c2018, armorColor: 0x5a1c1a, hat: 'kabuto', hatColor: 0x3a1614, cape: 0x26302a, trim: 0xe0b850 }, weapon: 'odachi', twoHand: -0.16 },
    { sword: { hat: 'kabuto', hatColor: 0x2c2a26 }, archer: { coat: 0x4a5a48 }, heavy: { hat: 'kabuto', hatColor: 0x20201e, armorColor: 0x4a2a20 }, blade: 'katana', bladeHand: -0.1, heavyArm: 'odachi', heavyHand: -0.16 }),
  ...army('sui', { coat: 0x9a3a24, trim: 0xe0b850, hem: 0.34, trousers: 0x3a3430, boots: 0x20201e, armor: 'lamellar', armorColor: 0x7a7668, hat: 'dulyga', hatColor: 0x7a7668, plume: 0x9a2a1c, beard: 'short' },
    { look: { coat: 0x6a1c1c, armorColor: 0xb08c44, hatColor: 0xb89448, cape: 0x7a2018, beard: 'long' }, weapon: 'glaive', twoHand: 0.6 },
    { spear: { coat: 0x4a5a6a }, archer: { coat: 0x6a5a34, hat: 'jingasa', hatColor: 0x5a4a30 }, heavy: { armorColor: 0x5c584c }, blade: 'sword', shield: { color: 0x8a2c1c, trim: 0xe0b850, shape: 'tall' }, heavyArm: 'mace', heavyHand: 0 }),
  ...army('khitan', { coat: 0x3a4a5a, trim: 0xb0a080, hem: 0.36, trousers: 0x3a302a, boots: 0x2c1e14, armor: 'lamellar', armorColor: 0x5a5a58, hat: 'mongol', hatColor: 0x6a6a64, plume: 0x2a2a30, beard: 'short', furCollar: 0x5a4a3c },
    { look: { coat: 0x24303c, armorColor: 0x8a8a84, hatColor: 0xa0a094, cape: 0x3a3634, furCollar: 0xa09484, beard: 'long' }, weapon: 'mace', twoHand: 0.34 },
    { spear: { coat: 0x5a4a34, armor: 'leather', armorColor: 0x4a3424 }, archer: { hat: 'tymaq', hatColor: 0x5a4a3a }, blade: 'sabre', shield: { color: 0x3a4450, trim: 0xa09070 }, heavyArm: 'axe', heavyHand: 0.4 }),
  ...army('english', { coat: 0xb03028, trim: 0xe8e0d0, hem: 0.4, trousers: 0x4a4038, boots: 0x3c2a1c, ...mail, hat: 'kettle', beard: 'short' },
    { look: { coat: 0xe0d8c8, trim: 0xb02a24, armor: 'plate', armorColor: 0x86868c, hat: 'greathelm', hatColor: 0x86868c, plume: 0xb02a24, cape: 0x8a201c, beard: 'none' }, weapon: 'greatsword', twoHand: -0.16 },
    { spear: { coat: 0xd8d0c0, trim: 0xb03028 }, archer: { coat: 0x4a5a34, trim: 0x8a7a50, hat: 'hood', hatColor: 0x3a4a2a }, heavy: { armor: 'plate', armorColor: 0x76767c, hat: 'greathelm', hatColor: 0x76767c }, blade: 'sword', shield: { color: 0xe0d8c8, trim: 0xb03028, shape: 'heater' }, pole: 'glaive', heavyArm: 'mace', heavyHand: 0 }),
  // коалиция при Бувине: чёрно-жёлтые цвета
  ...army('imperial', { coat: 0xc09a30, trim: 0x1c1a1c, hem: 0.3, trousers: 0x3c3830, boots: 0x3c2a1c, ...mail, hat: 'nasal', beard: 'short' },
    { look: { coat: 0xd0a838, armor: 'mail', armorColor: 0x5c5a58, hat: 'greathelm', hatColor: 0x6a6a6c, plume: 0x1c1a1c, cape: 0x1c1a1c, beard: 'none' }, weapon: 'greatsword', twoHand: -0.16 },
    { spear: { coat: 0x3a4a34, hat: 'kettle' }, archer: { coat: 0x5a4a34, hat: 'hood', hatColor: 0x4a3a28 }, heavy: { hat: 'greathelm' }, blade: 'sword', shield: { color: 0xc89c30, trim: 0x1c1a1c, shape: 'heater' }, heavyArm: 'axe', heavyHand: 0.4 }),
  ...army('hittite', { skin: 0x9a6640, coat: 0x9a4a2c, trim: 0xe0c890, hem: 0.12, trousers: 0x5a4030, boots: 0x6a4424, armor: 'linen', armorColor: 0xb89a70, hat: 'tiara', hatColor: 0xb08040, beard: 'none', hair: 0x17100c, bareArms: true },
    { look: { coat: 0x5a2a4a, armor: 'lamellar', armorColor: 0xb88a48, hatColor: 0xd0a050, cape: 0x6a2a24, beard: 'long' }, weapon: 'spear', twoHand: 0.6 },
    { spear: { coat: 0x3a5a5a }, archer: { coat: 0xb08a50 }, heavy: { armor: 'lamellar', armorColor: 0x9a7a44, beard: 'long' }, blade: 'khopesh', shield: { color: 0x7a3a24, trim: 0xe0c080, shape: 'tall' }, heavyArm: 'axe', heavyHand: 0.4 }),
  ...army('crusader', { coat: 0xe4decc, trim: 0x9a2020, hem: 0.24, trousers: 0x5a5448, boots: 0x4a3420, ...mail, hat: 'nasal', beard: 'short' },
    { look: { coat: 0xece6d6, trim: 0xc8a040, hat: 'greathelm', hatColor: 0xb0a890, plume: 0xc8a040, cape: 0xe4decc, beard: 'none' }, weapon: 'greatsword', twoHand: -0.16 },
    { spear: { coat: 0x3c3a3c, trim: 0xe4decc, hat: 'kettle' }, archer: { coat: 0xb0a080, hat: 'kettle' }, heavy: { hat: 'greathelm', hatColor: 0x8a8880 }, blade: 'sword', shield: { color: 0xe4decc, trim: 0x9a2020, shape: 'heater' }, heavyArm: 'mace', heavyHand: 0 }),
} satisfies Record<string, Kit>;
