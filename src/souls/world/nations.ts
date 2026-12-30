// «Зал народов»: шесть қақп — шесть стран, у каждой свой узор и цвета. Рассвет над облаками.
import { countries } from '../../content/souls';
import { save } from '../../save/souls';
import type { KitId } from '../actors/looks';
import type { OrnamentId } from '../engine/textures';
import { hub, summit } from './hub';

const STYLE: Record<string, { cloth: [number, number]; glow: number; style: OrnamentId }> = {
  greece: { cloth: [0x1c4a8c, 0xf0ead8], glow: 0x7ab8ff, style: 'meander' },
  turkiye: { cloth: [0xa01c20, 0xf0dca0], glow: 0xff6a50, style: 'star' },
  japan: { cloth: [0xece4d4, 0xb02a28], glow: 0xffb0c0, style: 'waves' },
  korea: { cloth: [0x1f5a5a, 0xe8d8a8], glow: 0x80e0d0, style: 'lattice' },
  france: { cloth: [0x20387c, 0xe8c860], glow: 0x90a0ff, style: 'lozenge' },
  egypt: { cloth: [0xc89a40, 0x1c5a7a], glow: 0xffd060, style: 'lotus' },
};
const STEP = 0.62;
/** пройдена вся страна — огонь у врат золотой и ярче */
const gold = (id: string) => Object.keys(countries.find((c) => c.id === id)!.chapters).every((c) => save.done.includes(c));
const HEROES: KitId[] = ['greekHero', 'ottomanHero', 'samuraiHero', 'koreanHero', 'jeanne'];

export const nations = summit({
  id: 'world',
  R: 20,
  stones: 2.2,
  look: {
    ...hub.look,
    sky: { top: 0x24447c, horizon: 0xe0a888, glow: 0xffb878, sun: 0xffe4b8, sunSize: 0.0009, clouds: 0.5, cloudDark: 0x5a5478, cloudLit: 0xffc8a0, stars: 0.25 },
    sunDir: [0.4, 0.24, 0.88],
    sun: { color: 0xffc490, power: 5 },
    env: 1.05,
    hemi: { sky: 0x8a9cd0, ground: 0x5a4a44, power: 1 },
    fogColor: 0x8a84a0,
    fogSun: 0xf0b088,
    grade: { exposure: 1.02, shadows: 0x646e98, lights: 0xa8947a, saturation: 1, contrast: 0.33, bloom: 0.14, rays: 0.9 },
    weather: 'dust',
  },
  gates: countries.map((c, i) => ({ mark: `country:${c.id}`, a: (i - 2.5) * STEP, cloth: STYLE[c.id].cloth, style: STYLE[c.id].style, glow: () => (gold(c.id) ? 0xffc040 : STYLE[c.id].glow) })),
  statues: HEROES.map((kit, i) => ({ kit, a: (i - 2) * STEP, pose: (['sword', 'lift', 'sword', 'guard', 'calm'] as const)[i] })),
});
