// Поза — 40 чисел: таз, позвоночник, цели для кистей и стоп, направление оружия.
// Анимации задают цели, а руки и ноги «дотягиваются» сами (обратная кинематика в figure.ts).
// Координаты: +Z — вперёд, +X — влево от персонажа, +Y — вверх. Кисти — относительно грудной кости.

export const POSE_SIZE = 40;
export type Pose = Float32Array;

export const F = {
  hip: 0, hipR: 3, spine: 6, chest: 9, head: 12,
  hR: 15, wR: 18, hL: 21, wL: 24, fL: 27, fR: 30,
  pL: 33, pR: 34, eR: 35, eL: 36, tuck: 37, roll: 38, spin: 39,
} as const;
type Field = keyof typeof F;
const SCALARS = new Set<Field>(['pL', 'pR', 'eR', 'eL', 'tuck', 'roll', 'spin']);

export type PoseDef = Partial<Record<Field, number | [number, number, number]>>;

export function applyDef(p: Pose, d: PoseDef) {
  for (const key in d) {
    const k = key as Field, v = d[k]!;
    if (typeof v === 'number') p[F[k]] = v;
    else {
      p[F[k]] = v[0];
      p[F[k] + 1] = v[1];
      p[F[k] + 2] = v[2];
    }
  }
  return p;
}

export function makePose(...defs: PoseDef[]): Pose {
  const p = new Float32Array(POSE_SIZE);
  defs.forEach((d) => applyDef(p, d));
  return p;
}

/** Нижняя часть тела (таз и ноги) — чтобы бить или пить на ходу */
const LOWER = new Uint8Array(POSE_SIZE);
for (const k of ['hip', 'hipR', 'fL', 'fR', 'pL', 'pR', 'tuck', 'roll', 'spin'] as Field[]) for (let i = 0; i < (SCALARS.has(k) ? 1 : 3); i++) LOWER[F[k] + i] = 1;

/** out = a + (b − a)·w; mask: 'all' | 'upper' */
export function blend(out: Pose, a: Pose, b: Pose, w: number, upperOnly = false) {
  for (let i = 0; i < POSE_SIZE; i++) out[i] = upperOnly && LOWER[i] ? a[i] : a[i] + (b[i] - a[i]) * w;
}

// ───────── Стойки ─────────
const BASE: PoseDef = {
  hip: [0, -0.045, 0], hipR: [0.02, -0.3, 0], spine: [0.05, 0.06, 0], chest: [0.05, 0.06, 0], head: [-0.05, 0.22, 0],
  hR: [-0.27, -0.2, 0.2], wR: [0.12, 0.72, 0.68], hL: [0.17, -0.1, 0.3], wL: [-0.35, 0.95, 0.1],
  fL: [0.13, 0, 0.17], fR: [-0.15, 0, -0.17], pL: 0, pR: 0, eR: 0, eL: 0, tuck: 0, roll: 0, spin: 0,
};

export type StanceId = 'sword' | 'great' | 'spear' | 'mace' | 'bow' | 'calm';
export const STANCE: Record<StanceId, Pose> = {
  sword: makePose(BASE),
  great: makePose(BASE, { hR: [-0.28, -0.14, 0.12], wR: [-0.25, 0.75, -0.62], hL: [-0.05, -0.18, 0.28], hipR: [0.02, 0.35, 0], chest: [0.05, -0.1, 0], head: [-0.05, -0.2, 0], fL: [0.15, 0, -0.18], fR: [-0.16, 0, 0.2] }),
  spear: makePose(BASE, { hR: [-0.27, -0.27, -0.04], wR: [0.1, 0.13, 0.98], hipR: [0.02, -0.5, 0], head: [-0.05, 0.42, 0] }),
  mace: makePose(BASE, { hR: [-0.3, -0.02, 0.08], wR: [-0.1, 0.75, -0.6] }),
  bow: makePose(BASE, { hL: [0.12, -0.25, 0.3], wL: [-0.3, 0.75, 0.55], hR: [-0.2, -0.36, 0.14], wR: [0, 0.1, 1] }),
  calm: makePose(BASE, { hip: [0, -0.012, 0], hipR: [0, 0, 0], spine: [0.02, 0, 0], chest: [0.02, 0, 0], head: [0.02, 0, 0], hR: [-0.3, -0.5, 0.05], wR: [-0.05, -0.55, 0.83], hL: [0.3, -0.5, 0.05], wL: [0.2, 0.3, 0.9], fL: [0.11, 0, 0.02], fR: [-0.11, 0, -0.02] }),
};

// ───────── Ходьба и бег ─────────
const TAU = Math.PI * 2;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const sat = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Сколько фазы (циклов) проходит за секунду при скорости v */
export function gaitRate(v: number) {
  const r = sat((v - 1.8) / 3.4);
  const stance = mix(0.6, 0.36, r), S = mix(0.3, 0.6, r) * sat(v / 0.9 + 0.25);
  return v < 0.05 ? 0 : (stance * v) / (2 * S);
}

/**
 * Шаги: пишет в out позу ходьбы поверх стойки base.
 * dx, dz — направление движения относительно взгляда персонажа; guard — держит ли оружие наготове.
 */
export function gait(out: Pose, base: Pose, v: number, dx: number, dz: number, phase: number, guard: number, breath: number) {
  out.set(base);
  const m = sat(v / 1.1);
  const r = sat((v - 1.8) / 3.4);
  const stance = mix(0.6, 0.36, r), S = mix(0.3, 0.6, r) * sat(v / 0.9 + 0.25);
  const lift = mix(0.09, 0.26, r);
  const foot = (ph: number, at: number, pitchAt: number, side: number, bz: number) => {
    const f = ph - Math.floor(ph);
    let s: number, y: number, pitch: number;
    if (f < stance) {
      const u = f / stance;
      s = mix(S, -S, u);
      y = 0;
      pitch = u < 0.18 ? mix(-0.28, 0, u / 0.18) * dz : sat((u - 0.62) / 0.38) * mix(0.45, 0.75, r) * Math.max(0.2, dz);
      y += sat((u - 0.62) / 0.38) * 0.05;
    } else {
      const u = (f - stance) / (1 - stance);
      const e = u * u * (3 - 2 * u);
      s = mix(-S, S, e);
      y = Math.sin(Math.PI * Math.pow(u, 0.8)) * lift + (1 - u) * 0.05;
      pitch = mix(mix(0.5, 1.0, r), -0.28, e) * Math.max(0.2, dz);
    }
    const x0 = base[at], y0 = base[at + 1], z0 = base[at + 2];
    out[at] = mix(x0, side * mix(0.1, 0.06, r) + dx * s, m);
    out[at + 1] = mix(y0, y, m);
    out[at + 2] = mix(z0, bz * (1 - r) + dz * s, m);
    out[pitchAt] = mix(base[pitchAt], pitch, m);
    return s / S;
  };
  const sl = foot(phase, F.fL, F.pL, 1, guard * 0.06);
  foot(phase + 0.5, F.fR, F.pR, -1, -guard * 0.06);
  const sw = Math.sin(phase * TAU + 0.6);
  // таз: качание, наклон в сторону движения
  out[F.hip] += sw * 0.02 * m;
  out[F.hip + 1] += (-mix(0.015, 0.075, r) + Math.cos(phase * TAU * 2 + mix(0.6, 2.4, r)) * mix(0.014, 0.036, r)) * m;
  out[F.hipR] += mix(0.02, 0.14, r) * dz * m;
  out[F.hipR + 1] = mix(out[F.hipR + 1], out[F.hipR + 1] * 0.25 * guard + sl * mix(0.1, 0.2, r) * -dz, m);
  out[F.hipR + 2] += sw * 0.035 * m - dx * 0.05 * m;
  out[F.spine] += mix(0.03, 0.17, r) * dz * m;
  out[F.spine + 2] += -sw * 0.03 * m;
  const twist = -sl * mix(0.1, 0.32, r) * m;
  out[F.chest + 1] = mix(out[F.chest + 1], out[F.chest + 1] * guard - twist, m);
  out[F.chest] += 0.04 * r;
  out[F.head] += -mix(0.04, 0.22, r) * dz * m;
  out[F.head + 1] = mix(out[F.head + 1], out[F.head + 1] * guard + twist * 0.7, m);
  // руки: в беге раскачиваются, наготове — почти неподвижны
  const run = m * (1 - guard);
  const a = mix(0.13, 0.27, r);
  const lerpAt = (i: number, x: number) => (out[i] = mix(out[i], x, run));
  lerpAt(F.hR, -0.3); lerpAt(F.hR + 1, mix(-0.42, -0.2, r)); lerpAt(F.hR + 2, 0.06 + sl * a);
  lerpAt(F.wR, -0.2); lerpAt(F.wR + 1, mix(-0.35, 0.12, r) + sl * 0.15); lerpAt(F.wR + 2, mix(-0.9, -0.95, r));
  lerpAt(F.hL, 0.27); lerpAt(F.hL + 1, mix(-0.42, -0.2, r)); lerpAt(F.hL + 2, 0.08 - sl * a);
  lerpAt(F.wL, 0.25); lerpAt(F.wL + 1, 0.7); lerpAt(F.wL + 2, 0.6);
  out[F.hR + 1] += Math.cos(phase * TAU * 2) * 0.012 * m;
  out[F.hL + 1] += Math.cos(phase * TAU * 2) * 0.012 * m;
  // дыхание
  const b = Math.sin(breath * 1.9);
  out[F.hip + 1] += b * 0.005;
  out[F.spine] += b * 0.012;
  out[F.chest] += -b * 0.02;
  out[F.hR + 1] += b * 0.011;
  out[F.hL + 1] += b * 0.011;
}
