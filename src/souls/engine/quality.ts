// Уровни графики. Игра сама понижает уровень, если кадров мало (см. AutoQuality).
export type QualityId = 'low' | 'mid' | 'high';

export interface Quality {
  id: QualityId;
  /** множитель разрешения рендера (к CSS-пикселям) */
  scale: number;
  msaa: number;
  shadow: number; // размер карты теней, 0 — без теней
  ao: boolean;
  bloomMips: number;
  rays: boolean;
  /** доля травинок и мелкого декора */
  density: number;
  texture: number; // размер процедурных текстур
  lights: number; // сколько костров/факелов светят одновременно
}

export const QUALITY: Record<QualityId, Quality> = {
  low: { id: 'low', scale: 0.7, msaa: 0, shadow: 1024, ao: false, bloomMips: 4, rays: false, density: 0.3, texture: 256, lights: 2 },
  mid: { id: 'mid', scale: 1, msaa: 2, shadow: 2048, ao: false, bloomMips: 5, rays: true, density: 0.65, texture: 512, lights: 3 },
  high: { id: 'high', scale: 1.35, msaa: 4, shadow: 2048, ao: true, bloomMips: 6, rays: true, density: 1, texture: 512, lights: 4 },
};

const ORDER: QualityId[] = ['low', 'mid', 'high'];

/** Следит за частотой кадров и просит уровень ниже, если устройство не справляется */
export class AutoQuality {
  private acc = 0;
  private frames = 0;
  private bad = 0;

  /** Вернёт новый уровень, если пора понизить графику */
  tick(dt: number, current: QualityId): QualityId | null {
    if (dt > 0.5) return null; // вкладка была в фоне
    this.acc += dt;
    this.frames++;
    if (this.acc < 2) return null;
    const fps = this.frames / this.acc;
    this.acc = this.frames = 0;
    this.bad = fps < 34 ? this.bad + 1 : 0;
    if (this.bad < 3) return null;
    this.bad = 0;
    const i = ORDER.indexOf(current);
    return i > 0 ? ORDER[i - 1] : null;
  }
}

/** Стартовый уровень: телефоны — низкий, обычные ноутбуки — средний, мощные — высокий */
export function guessQuality(gl: WebGL2RenderingContext | WebGLRenderingContext): QualityId {
  if (window.matchMedia('(pointer: coarse)').matches) return 'low';
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const name = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (/swiftshader|llvmpipe|software/i.test(name)) return 'low';
  if (/(rtx|gtx 1[06]|radeon rx|apple m\d|geforce)/i.test(name)) return 'high';
  return 'mid';
}
