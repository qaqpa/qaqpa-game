// Характеристики воинов и боссов. Боссы Отрара и Орбұлақа — вымышленные безымянные командиры.
import { KIT, type KitId } from '../actors/looks';
import type { StanceId } from '../actors/pose';
import type { EnemyType } from '../world/level';
import { realmSpec } from '../world/realms';
import type { MoveId } from './moves';

export interface Brain {
  hp: number;
  damage: number;
  walk: number;
  run: number;
  /** сколько урона подряд выдерживает, не сбиваясь */
  poise: number;
  stance: StanceId;
  moves: MoveId[];
  /** желаемая дистанция, когда ждёт очереди напасть */
  ring: number;
  ruh: number;
}

export const TYPES: Record<EnemyType, Brain> = {
  sword: { hp: 62, damage: 19, walk: 1.35, run: 3.9, poise: 12, stance: 'sword', moves: ['cut', 'cut2', 'chop', 'bash'], ring: 3.6, ruh: 34 },
  spear: { hp: 56, damage: 21, walk: 1.3, run: 3.7, poise: 12, stance: 'spear', moves: ['thrust', 'thrust2', 'sweep'], ring: 4.2, ruh: 38 },
  archer: { hp: 40, damage: 17, walk: 1.5, run: 3.8, poise: 5, stance: 'bow', moves: ['shoot'], ring: 11, ruh: 40 },
  heavy: { hp: 150, damage: 28, walk: 1.2, run: 3.3, poise: 60, stance: 'mace', moves: ['smash', 'swing', 'swing2'], ring: 3.6, ruh: 110 },
};

export interface BossDef extends Brain {
  kit: KitId;
  /** приёмы второй фазы (ниже половины здоровья) */
  moves2: MoveId[];
  /** особенность второй фазы */
  rage: 'volley' | 'guards' | 'fury';
}

const BOSSES: Record<string, BossDef> = {
  otrar: { kit: 'bossOtrar', hp: 640, damage: 21, walk: 1.5, run: 4, poise: 150, stance: 'great', ring: 4.6, ruh: 700, rage: 'volley', moves: ['gSweep', 'gCombo', 'gSlam', 'gThrust'], moves2: ['gCombo', 'gSlam', 'gSpin', 'gLeap', 'gThrust'] },
  orbulak: { kit: 'bossOrbulak', hp: 660, damage: 16, walk: 1.6, run: 4.3, poise: 150, stance: 'spear', ring: 5, ruh: 900, rage: 'guards', moves: ['pThrust', 'pSweep', 'gThrust'], moves2: ['pThrust', 'pSweep', 'gSpin', 'gLeap'] },
  steppe: { kit: 'sharysh', hp: 840, damage: 24, walk: 1.6, run: 4.4, poise: 165, stance: 'great', ring: 4.8, ruh: 1200, rage: 'fury', moves: ['gCombo', 'gSweep', 'gSlam', 'gThrust', 'gLeap'], moves2: ['gCombo', 'gSpin', 'gLeap', 'gThrust', 'gSlam'] },
};

/** Главы «Всемирной истории» идут тройками: каждая следующая чуть труднее, у командиров разные приёмы второй фазы */
const RAGE: BossDef['rage'][] = ['guards', 'volley', 'fury'];
export function bossOf(id: string): BossDef {
  if (BOSSES[id]) return BOSSES[id];
  const s = realmSpec(id)!, n = s.tier;
  const kit = (s.foe === 'mongol' ? 'bossOtrar' : `${s.foe}Boss`) as KitId;
  const pole = ['spear', 'glaive'].includes(KIT[kit].weapon ?? '');
  const base = pole ? BOSSES.orbulak : n === 2 ? BOSSES.steppe : BOSSES.otrar;
  return { ...base, kit, hp: 600 + n * 90, damage: (pole ? 15 : 20) + n * 2, ruh: 700 + n * 200, rage: RAGE[(n + id.length) % 3] };
}
