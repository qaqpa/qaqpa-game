// Приёмы: какая анимация, когда бьёт, сколько урона, как далеко шаг. Время — в долях длительности.
import type { ClipId } from '../actors/clips';

export interface Hit {
  /** окно удара */
  at: [number, number];
  /** урон = число × сила бойца */
  dmg: number;
  range: number;
  /** половина угла поражения, рад */
  arc: number;
  /** удар по площади: радиус вокруг точки в range метрах впереди */
  aoe?: number;
  /** сбивает с ног */
  knock?: boolean;
  /** нельзя парировать */
  heavy?: boolean;
}

export interface Move {
  clip: ClipId;
  dur: number;
  hits: Hit[];
  /** шаг вперёд: от, до, метры */
  step?: [number, number, number];
  /** до какого момента доворачивается к цели */
  track?: number;
  /** прыжок к цели: от, до (доли) */
  leap?: [number, number];
  /** с какой дистанции применять */
  from?: number;
  to?: number;
  weight?: number;
  /** продолжение серии */
  next?: MoveId[];
  shoot?: number;
}

const arc = (deg: number) => (deg * Math.PI) / 360;

export const MOVES = {
  // ── герой ──
  light1: { clip: 'light1', dur: 0.78, step: [0.28, 0.48, 0.85], hits: [{ at: [0.4, 0.56], dmg: 1, range: 2.05, arc: arc(170) }] },
  light2: { clip: 'light2', dur: 0.72, step: [0.24, 0.46, 0.8], hits: [{ at: [0.36, 0.52], dmg: 1.05, range: 2.05, arc: arc(170) }] },
  light3: { clip: 'light3', dur: 0.95, step: [0.3, 0.5, 1.05], hits: [{ at: [0.42, 0.56], dmg: 1.45, range: 2.2, arc: arc(110) }] },
  heavy: { clip: 'heavy', dur: 1.05, step: [0.34, 0.52, 1.35], hits: [{ at: [0.42, 0.57], dmg: 2.1, range: 2.35, arc: arc(140) }] },
  dashAttack: { clip: 'dashAttack', dur: 0.95, step: [0.08, 0.5, 2.7], hits: [{ at: [0.38, 0.58], dmg: 1.4, range: 2.3, arc: arc(80) }] },
  riposte: { clip: 'riposte', dur: 1.15, step: [0.25, 0.42, 0.55], hits: [{ at: [0.38, 0.5], dmg: 5.2, range: 2.8, arc: arc(120), heavy: true }] },
  art: { clip: 'art', dur: 1.5, hits: [{ at: [0.52, 0.62], dmg: 3, range: 0, arc: 0, aoe: 4.8, knock: true, heavy: true }] },
  // ── воины ──
  cut: { clip: 'light1', dur: 1.35, step: [0.3, 0.48, 1.0], track: 0.34, hits: [{ at: [0.4, 0.54], dmg: 1, range: 2.1, arc: arc(130) }], from: 0, to: 2.6, weight: 3 },
  cut2: { clip: 'light1', dur: 1.2, step: [0.3, 0.48, 1.0], track: 0.34, hits: [{ at: [0.4, 0.54], dmg: 0.9, range: 2.1, arc: arc(130) }], from: 0, to: 2.6, weight: 2, next: ['cut2b'] },
  cut2b: { clip: 'light2', dur: 1.05, step: [0.26, 0.46, 0.9], track: 0.28, hits: [{ at: [0.36, 0.5], dmg: 1, range: 2.1, arc: arc(130) }] },
  chop: { clip: 'light3', dur: 1.5, step: [0.32, 0.5, 1.4], track: 0.38, hits: [{ at: [0.44, 0.56], dmg: 1.4, range: 2.25, arc: arc(90) }], from: 1.5, to: 3.6, weight: 2 },
  bash: { clip: 'shieldBash', dur: 0.95, step: [0.4, 0.54, 0.9], track: 0.4, hits: [{ at: [0.48, 0.6], dmg: 0.6, range: 1.6, arc: arc(120) }], from: 0, to: 1.7, weight: 1.5 },
  thrust: { clip: 'spearThrust', dur: 1.25, step: [0.4, 0.54, 1.1], track: 0.42, hits: [{ at: [0.49, 0.64], dmg: 1.05, range: 3.0, arc: arc(46) }], from: 0, to: 3.9, weight: 3 },
  thrust2: { clip: 'spearThrust', dur: 1.05, step: [0.4, 0.54, 0.7], track: 0.42, hits: [{ at: [0.49, 0.64], dmg: 0.9, range: 3.0, arc: arc(46) }], from: 1.5, to: 3.8, weight: 1.5, next: ['thrust'] },
  sweep: { clip: 'spearSweep', dur: 1.45, step: [0.4, 0.56, 0.6], track: 0.4, hits: [{ at: [0.5, 0.66], dmg: 1.1, range: 2.7, arc: arc(190) }], from: 0, to: 2.8, weight: 1.5 },
  shoot: { clip: 'bowShoot', dur: 2.0, track: 0.72, hits: [], shoot: 0.775, from: 4, to: 24, weight: 3 },
  smash: { clip: 'smash', dur: 1.75, step: [0.42, 0.58, 1.3], track: 0.44, hits: [{ at: [0.555, 0.64], dmg: 1.5, range: 1.7, arc: arc(80), aoe: 1.5, knock: true, heavy: true }], from: 0, to: 3.6, weight: 2 },
  swing: { clip: 'maceSwing', dur: 1.45, step: [0.36, 0.56, 1.1], track: 0.4, hits: [{ at: [0.48, 0.63], dmg: 1.1, range: 2.3, arc: arc(180) }], from: 0, to: 3, weight: 2.5 },
  swing2: { clip: 'maceSwing', dur: 1.35, step: [0.36, 0.56, 1.1], track: 0.4, hits: [{ at: [0.48, 0.63], dmg: 1, range: 2.3, arc: arc(180) }], from: 0, to: 3, weight: 1.5, next: ['smash'] },
  // ── боссы (двуручное оружие) ──
  gSweep: { clip: 'greatSweepR', dur: 1.5, step: [0.36, 0.58, 1.6], track: 0.46, hits: [{ at: [0.5, 0.66], dmg: 1, range: 3.5, arc: arc(200) }], from: 0, to: 4.4, weight: 2.5 },
  gCombo: { clip: 'greatSweepR', dur: 1.4, step: [0.36, 0.58, 1.6], track: 0.46, hits: [{ at: [0.5, 0.66], dmg: 0.9, range: 3.5, arc: arc(200) }], from: 0, to: 4.4, weight: 3, next: ['gSweepL'] },
  gSweepL: { clip: 'greatSweepL', dur: 1.2, step: [0.3, 0.54, 1.5], track: 0.4, hits: [{ at: [0.46, 0.64], dmg: 0.95, range: 3.5, arc: arc(200) }], next: ['gSlam'] },
  gSlam: { clip: 'greatSlam', dur: 1.7, step: [0.46, 0.62, 1.5], track: 0.5, hits: [{ at: [0.595, 0.68], dmg: 1.45, range: 2.4, arc: arc(90), aoe: 2.4, knock: true, heavy: true }], from: 1, to: 5, weight: 2 },
  gThrust: { clip: 'greatThrust', dur: 1.45, step: [0.42, 0.58, 3.4], track: 0.46, hits: [{ at: [0.52, 0.68], dmg: 1.2, range: 3.7, arc: arc(50) }], from: 3, to: 7.5, weight: 2.5 },
  gSpin: { clip: 'greatSpin', dur: 1.9, step: [0.36, 0.76, 3], track: 0.3, hits: [{ at: [0.38, 0.5], dmg: 0.7, range: 3.4, arc: arc(360), heavy: true }, { at: [0.53, 0.64], dmg: 0.7, range: 3.4, arc: arc(360), heavy: true }, { at: [0.67, 0.78], dmg: 0.8, range: 3.4, arc: arc(360), heavy: true }], from: 0, to: 5, weight: 1.6 },
  gLeap: { clip: 'leap', dur: 1.7, leap: [0.3, 0.68], track: 0.55, hits: [{ at: [0.68, 0.76], dmg: 1.5, range: 1.8, arc: arc(120), aoe: 3, knock: true, heavy: true }], from: 5, to: 15, weight: 3 },
  pThrust: { clip: 'spearThrust', dur: 1.15, step: [0.38, 0.54, 2.0], track: 0.44, hits: [{ at: [0.49, 0.64], dmg: 0.9, range: 4.1, arc: arc(44) }], from: 1.5, to: 6.5, weight: 3, next: ['pThrust2'] },
  pThrust2: { clip: 'spearThrust', dur: 0.95, step: [0.38, 0.54, 1.7], track: 0.4, hits: [{ at: [0.49, 0.64], dmg: 0.9, range: 4.1, arc: arc(44) }], next: ['pSweep'] },
  pSweep: { clip: 'spearSweep', dur: 1.4, step: [0.4, 0.58, 1.2], track: 0.42, hits: [{ at: [0.5, 0.67], dmg: 1.1, range: 3.7, arc: arc(210) }], from: 0, to: 4, weight: 2.5 },
} satisfies Record<string, Omit<Move, 'next'> & { next?: string[] }>;

export type MoveId = keyof typeof MOVES;
export const move = (id: MoveId): Move => MOVES[id] as Move;
