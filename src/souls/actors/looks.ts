// Облик воинов: цвета и снаряжение. Воины эпохи показаны нейтрально и с уважением.
import type { FigureOptions } from './figure';

type Kit = Omit<FigureOptions, 'detail'>;

export const KIT = {
  /** Безымянный сарбаз — герой игрока */
  hero: {
    look: { id: 'hero', coat: 0x27406a, trim: 0xd2a544, hem: 0.44, trousers: 0x2c2622, boots: 0x3c2414, armor: 'lamellar', armorColor: 0x9a958a, hat: 'dulyga', plume: 0x8c1822, beard: 'short', furCollar: 0x6a6055, cape: 0x4a443c },
    weapon: 'sabre', shield: { color: 0x7a1c22, trim: 0xd6aa4a },
  },
  /** Юный Әбілмансұр (Сабалақ) в главе о поединке */
  abylai: {
    look: { id: 'abylai', coat: 0x7d6a4c, trim: 0xb58a3c, hem: 0.46, trousers: 0x3a2f26, boots: 0x3a2415, armor: 'leather', armorColor: 0x5a3a22, hat: 'tymaq', hatColor: 0x6a4526, beard: 'none', furCollar: 0x5c4026, cape: 0x54402c },
    weapon: 'sabre', shield: { color: 0x3a2a1c, trim: 0xc09a4c },
  },
  aksakal: {
    look: { id: 'aksakal', coat: 0x8a8474, trim: 0xb8944a, hem: 0.2, trousers: 0x4a4238, boots: 0x3a2a1c, armor: 'none', hat: 'kalpak', hatColor: 0xe0d8c4, beard: 'long', beardColor: 0xd8d4cc, furCollar: 0xb0a898 },
    weapon: 'staff',
  },
  // ── Отрар: войско Чингисхана ──
  mongolSword: {
    look: { id: 'msword', coat: 0x4a3b30, trim: 0x8a6a3a, hem: 0.42, trousers: 0x2e2620, boots: 0x2c1e14, armor: 'leather', armorColor: 0x6a3f24, hat: 'mongol', hatColor: 0x7a7468, beard: 'short' },
    weapon: 'sabre', shield: { color: 0x4a3524, trim: 0x8a6c3e },
  },
  mongolSpear: {
    look: { id: 'mspear', coat: 0x5a4a34, trim: 0x7a5a30, hem: 0.44, trousers: 0x342a20, boots: 0x2c1e14, armor: 'leather', armorColor: 0x54381f, hat: 'hood', hatColor: 0x3c2c1e, beard: 'short' },
    weapon: 'spear', twoHand: 0.55,
  },
  mongolArcher: {
    look: { id: 'marcher', coat: 0x54503c, trim: 0x8a7040, hem: 0.46, trousers: 0x30281e, boots: 0x2c1e14, armor: 'none', hat: 'tymaq', hatColor: 0x3c2c1e, beard: 'none' },
    weapon: 'bow',
  },
  mongolHeavy: {
    look: { id: 'mheavy', scale: 1.14, bulk: 1.16, coat: 0x33282a, trim: 0x8c6a34, hem: 0.44, trousers: 0x261f1c, boots: 0x241810, armor: 'lamellar', armorColor: 0x5c564e, hat: 'mongol', hatColor: 0x6a655c, plume: 0x1a1614, beard: 'long', furCollar: 0x2e241c },
    weapon: 'mace',
  },
  /** Босс Отрара: командир осады (вымышленный безымянный персонаж) */
  bossOtrar: {
    look: { id: 'botrar', scale: 1.36, bulk: 1.16, coat: 0x2a1c1e, trim: 0xc08a34, hem: 0.36, trousers: 0x1e1816, boots: 0x1e140e, armor: 'lamellar', armorColor: 0x4c4844, hat: 'mongol', hatColor: 0x8a7a58, plume: 0x0e0c0c, beard: 'long', furCollar: 0x1e1814, cape: 0x221a16 },
    weapon: 'axe', twoHand: 0.42,
  },
  // ── Орбұлақ: джунгарское войско ──
  dzSword: {
    look: { id: 'dsword', coat: 0x33465a, trim: 0xb0843c, hem: 0.4, trousers: 0x2a2826, boots: 0x2a1c12, armor: 'lamellar', armorColor: 0x7c7a76, hat: 'dulyga', hatColor: 0x8a8880, plume: 0x20283c, beard: 'none' },
    weapon: 'sabre', shield: { color: 0x26364a, trim: 0xb08a44 },
  },
  dzSpear: {
    look: { id: 'dspear', coat: 0x4c3a4a, trim: 0xa07a3a, hem: 0.42, trousers: 0x2c2624, boots: 0x2a1c12, armor: 'leather', armorColor: 0x5a3c28, hat: 'mongol', hatColor: 0x807a70, plume: 0x7a1a20, beard: 'none' },
    weapon: 'spear', twoHand: 0.55,
  },
  dzArcher: {
    look: { id: 'darcher', coat: 0x445240, trim: 0xa08040, hem: 0.44, trousers: 0x2c2822, boots: 0x2a1c12, armor: 'none', hat: 'tymaq', hatColor: 0x5a4430, beard: 'none', furCollar: 0x5a4a38 },
    weapon: 'bow',
  },
  dzHeavy: {
    look: { id: 'dheavy', scale: 1.15, bulk: 1.18, coat: 0x2c3040, trim: 0xb08a40, hem: 0.4, trousers: 0x22201e, boots: 0x22170f, armor: 'lamellar', armorColor: 0x64625e, hat: 'dulyga', hatColor: 0x74726c, plume: 0x5a1018, beard: 'short', furCollar: 0x4a4038 },
    weapon: 'axe', twoHand: 0.4,
  },
  /** Босс Орбұлақа: нойон авангарда (вымышленный безымянный персонаж) */
  bossOrbulak: {
    look: { id: 'borb', scale: 1.34, bulk: 1.14, coat: 0x1e2c44, trim: 0xd0a040, hem: 0.34, trousers: 0x1e1c1c, boots: 0x1e140e, armor: 'lamellar', armorColor: 0x8a8478, hat: 'dulyga', hatColor: 0xb49a5c, plume: 0x14203a, beard: 'long', furCollar: 0x8a8274, cape: 0x3a3a40 },
    weapon: 'spear', twoHand: 0.6,
  },
  /** Шарыш — джунгарский батыр из предания о поединке */
  sharysh: {
    look: { id: 'sharysh', scale: 1.42, bulk: 1.22, coat: 0x3a1418, trim: 0xd8a848, hem: 0.34, trousers: 0x201a1a, boots: 0x20140e, armor: 'lamellar', armorColor: 0x3e3c40, hat: 'dulyga', hatColor: 0x4a484c, plume: 0x9a1420, beard: 'long', furCollar: 0x3a2c22, cape: 0x4c1418 },
    weapon: 'greatsabre', twoHand: -0.14,
  },
} satisfies Record<string, Kit>;

export type KitId = keyof typeof KIT;
