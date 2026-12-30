// Время суток и погода: небо, солнце, туман, цветокоррекция. Общий набор для глав «Всемирной истории».
import type { Look } from './level';

const day = (o: Omit<Partial<Look>, 'grade'> & { grade?: Partial<Look['grade']> }): Look => ({
  sky: { top: 0x2a5a94, horizon: 0xb4cad8, glow: 0xfff0d0, sun: 0xfff4dc, sunSize: 0.0005, clouds: 0.42, cloudDark: 0x8a9cac, cloudLit: 0xffffff, stars: 0 },
  sunDir: [-0.5, 0.72, 0.42],
  sun: { color: 0xfff0d4, power: 5.6 },
  env: 1,
  hemi: { sky: 0xa8c8ec, ground: 0x7a6a4c, power: 1.1 },
  fogColor: 0x9ab0c0,
  fogSun: 0xe8d8b8,
  fog: [0.006, 0.09, 0, 0.0026],
  wind: [0.8, 0.5],
  weather: 'dust',
  ...o,
  grade: { exposure: 1.0, shadows: 0x70829a, lights: 0xa09880, saturation: 1.02, contrast: 0.34, bloom: 0.1, rays: 0.55, ...o.grade },
});

export const MOODS = {
  /** ясный день у моря */
  day: day({}),
  /** жаркое марево */
  heat: day({
    sky: { top: 0x4a7a9c, horizon: 0xe4cfa8, glow: 0xfff0c0, sun: 0xfff4d8, sunSize: 0.0007, clouds: 0.22, cloudDark: 0xb8a888, cloudLit: 0xfff4e0, stars: 0 },
    sun: { color: 0xffe8bc, power: 6 }, hemi: { sky: 0xc8c8c0, ground: 0x9a7a4c, power: 1.1 }, fogColor: 0xc4ac88, fogSun: 0xf0d8a8, fog: [0.009, 0.1, 0, 0.0038], grade: { exposure: 0.92, lights: 0xac9a74, saturation: 0.98 },
  }),
  /** рассвет */
  dawn: day({
    sky: { top: 0x36567e, horizon: 0xd8b8a8, glow: 0xffc890, sun: 0xffe0b0, sunSize: 0.0008, clouds: 0.48, cloudDark: 0x6a6a80, cloudLit: 0xffd4b0, stars: 0.1 },
    sunDir: [-0.6, 0.34, 0.7], sun: { color: 0xffcf9a, power: 5.6 }, env: 1.1, hemi: { sky: 0x9ab0d8, ground: 0x7a6450, power: 1.1 }, fogColor: 0x8c8c9c, fogSun: 0xf0b080, fog: [0.016, 0.1, 1, 0.0036], grade: { exposure: 1.12, shadows: 0x687a98, lights: 0xa8967a, rays: 0.95 },
  }),
  /** закат */
  dusk: day({
    sky: { top: 0x2c3a6a, horizon: 0xc88c6c, glow: 0xff9440, sun: 0xffc070, sunSize: 0.0011, clouds: 0.5, cloudDark: 0x4a3048, cloudLit: 0xffa468, stars: 0 },
    sunDir: [0.42, 0.2, 0.88], sun: { color: 0xffb070, power: 5.6 }, env: 0.9, hemi: { sky: 0x8a80b0, ground: 0x7a5228, power: 0.8 }, fogColor: 0x7c6468, fogSun: 0xe89a58, fog: [0.012, 0.12, 0, 0.003], grade: { exposure: 0.98, shadows: 0x5e6898, lights: 0xac9672, saturation: 0.96, bloom: 0.13, rays: 1 }, weather: 'leaves',
  }),
  /** туманное утро */
  mist: day({
    sky: { top: 0x6a7c8c, horizon: 0xc0c4c0, glow: 0xffe8c8, sun: 0xfff0d8, sunSize: 0.0006, clouds: 0.7, cloudDark: 0x84909a, cloudLit: 0xe8e4d8, stars: 0 },
    sunDir: [-0.4, 0.42, 0.8], sun: { color: 0xffe8c4, power: 3.6 }, env: 1.3, hemi: { sky: 0xbcc8d0, ground: 0x6a6454, power: 1.4 }, fogColor: 0x9aa2a2, fogSun: 0xe4d4b0, fog: [0.05, 0.16, 0.5, 0.008], grade: { exposure: 1.05, shadows: 0x74848c, lights: 0xa09680, saturation: 0.92, contrast: 0.3, rays: 0.9 }, weather: 'leaves',
  }),
  /** ливень */
  storm: day({
    sky: { top: 0x2a3440, horizon: 0x6a747c, glow: 0x9aa4a8, sun: 0xc8d0d4, sunSize: 0.0001, clouds: 0.85, cloudDark: 0x2a3038, cloudLit: 0x8a9298, stars: 0 },
    sunDir: [-0.3, 0.7, 0.5], sun: { color: 0xc0d0e0, power: 2.4 }, env: 1.5, hemi: { sky: 0x8a9cac, ground: 0x4a4a44, power: 1.7 }, fogColor: 0x5a666e, fogSun: 0x8a949a, fog: [0.02, 0.08, 0, 0.0085], wind: [2.2, 0.8], grade: { exposure: 1.32, shadows: 0x62788c, lights: 0x94948c, saturation: 0.82, contrast: 0.36, rays: 0.1 }, weather: 'rain',
  }),
  /** ночь с пожарами */
  night: day({
    sky: { top: 0x0c1628, horizon: 0x3a3236, glow: 0x9a6a4a, sun: 0xc8d4ee, sunSize: 0.0004, clouds: 0.55, cloudDark: 0x0e1420, cloudLit: 0x4a4854, stars: 0.8, fire: 0x7a3014 },
    sunDir: [-0.5, 0.45, 0.7], sun: { color: 0x9ab4e6, power: 2.7 }, env: 1.5, hemi: { sky: 0x5a6c94, ground: 0x4a3424, power: 2 }, fogColor: 0x2a2628, fogSun: 0x8a5a3a, fog: [0.022, 0.13, 0, 0.0065], wind: [0.7, -0.6], grade: { exposure: 1.5, shadows: 0x546690, lights: 0xa89270, saturation: 0.95, contrast: 0.36, bloom: 0.2, rays: 0.35 }, weather: 'embers',
  }),
  /** зима */
  snow: day({
    sky: { top: 0x5a708c, horizon: 0xc4ccd4, glow: 0xf0e8dc, sun: 0xfff4e8, sunSize: 0.0004, clouds: 0.66, cloudDark: 0x8894a4, cloudLit: 0xeef0f4, stars: 0 },
    sunDir: [0.5, 0.42, 0.62], sun: { color: 0xffecd4, power: 3.8 }, env: 1.05, hemi: { sky: 0xb4c4dc, ground: 0x8c8c94, power: 1.15 }, fogColor: 0xa4b0bc, fogSun: 0xe0d8cc, fog: [0.016, 0.1, 0, 0.0055], wind: [1.6, 0.6], grade: { exposure: 0.92, shadows: 0x74889c, lights: 0x9a968c, saturation: 0.88 }, weather: 'snow',
  }),
  /** весна, цветёт вишня */
  spring: day({
    sky: { top: 0x4a80b4, horizon: 0xe0d4d4, glow: 0xffe8d0, sun: 0xfff0dc, sunSize: 0.0005, clouds: 0.45, cloudDark: 0xa4a8bc, cloudLit: 0xfff6f4, stars: 0 },
    sunDir: [-0.55, 0.52, 0.6], fogColor: 0xb0b0bc, fogSun: 0xf4d8c4, fog: [0.012, 0.1, 0, 0.0036], grade: { exposure: 1.0, lights: 0xa8988c, rays: 0.7 }, weather: 'petals',
  }),
} satisfies Record<string, Look>;
export type MoodId = keyof typeof MOODS;
