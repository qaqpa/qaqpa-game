// Пиксель-арт для катсцен: портреты (3 кадра: обычный, говорит, моргает) и фоны.
// Рисуются один раз из векторных исходников (portraits*.ts, backgrounds*.ts) и кэшируются.
import type { BgId, SpeakerId } from '../content/types';
import { portraitSvg } from './portraits';
import { backgroundSvg } from './backgrounds';
import { pixelate, withStyle } from './pixelate';

/** Размер портрета в пикселях (на экране ≈ 3 экранных пикселя на 1 пиксель арта) */
export const PORTRAIT = { w: 160, h: 240 };
/** Размер фона катсцены (16:9) */
export const BG = { w: 384, h: 216 };

export interface PortraitFrames {
  base: string;
  talk: string;
  blink: string;
}

const portraits = new Map<SpeakerId, Promise<PortraitFrames>>();
const bgs = new Map<BgId, Promise<string>>();

export function portraitFrames(id: SpeakerId): Promise<PortraitFrames> {
  let p = portraits.get(id);
  if (!p) {
    p = (async () => {
      const svg = portraitSvg(id);
      const opts = { colors: 44, dither: 10, shade: true };
      const base = await pixelate(withStyle(svg, '.mouth-open{display:none}.lid{display:none}'), PORTRAIT.w, PORTRAIT.h, opts);
      const same = { ...opts, palette: base.palette };
      const talk = await pixelate(withStyle(svg, '.mouth-closed{display:none}.lid{display:none}'), PORTRAIT.w, PORTRAIT.h, same);
      const blink = await pixelate(withStyle(svg, '.mouth-open{display:none}'), PORTRAIT.w, PORTRAIT.h, same);
      return { base: base.canvas.toDataURL(), talk: talk.canvas.toDataURL(), blink: blink.canvas.toDataURL() };
    })();
    portraits.set(id, p);
  }
  return p;
}

export function backgroundImage(id: BgId): Promise<string> {
  let p = bgs.get(id);
  if (!p) {
    p = pixelate(backgroundSvg(id), BG.w, BG.h, { colors: 64, dither: 16, outline: null }).then((r) => r.canvas.toDataURL());
    bgs.set(id, p);
  }
  return p;
}
