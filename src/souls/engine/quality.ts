// Уровни графики. Игра сама понижает уровень, если кадров мало (см. AutoQuality).
export type QualityId = 'low' | 'mid' | 'high';

export interface Quality {
  id: QualityId;
  /** плотность пикселей экрана (к CSS-пикселям), не больше плотности самого экрана */
  dpr: number;
  /** доля этого разрешения, в которой рисуется сцена; до экрана её дотягивает бикубический фильтр */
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
  low: { id: 'low', dpr: 1.25, scale: 0.8, msaa: 0, shadow: 1024, ao: false, bloomMips: 4, rays: false, density: 0.3, texture: 256, lights: 2 },
  mid: { id: 'mid', dpr: 1.5, scale: 0.85, msaa: 2, shadow: 2048, ao: false, bloomMips: 5, rays: true, density: 0.65, texture: 512, lights: 3 },
  high: { id: 'high', dpr: 2, scale: 0.9, msaa: 4, shadow: 2048, ao: true, bloomMips: 6, rays: true, density: 1, texture: 512, lights: 4 },
};

const ORDER: QualityId[] = ['low', 'mid', 'high'];
/** Ступени динамического разрешения: сначала незаметно мельчим сцену, и только потом отключаем эффекты */
const STEPS = [1, 0.87, 0.75];

/** Следит за частотой кадров: сначала снижает разрешение сцены, потом уровень графики; при запасе возвращает разрешение */
export class AutoQuality {
  private acc = 0;
  private frames = 0;
  private bad = 0;
  private good = 0;
  private step = 0;
  /** после неудачного повышения больше не пробуем: картинка не должна «дышать» */
  private tries = 0;

  get res() {
    return STEPS[this.step];
  }

  /** Вернёт новый уровень и/или разрешение, если пора что-то менять */
  tick(dt: number, current: QualityId): { id: QualityId; res: number } | null {
    if (dt > 0.5) return null; // вкладка была в фоне
    this.acc += dt;
    this.frames++;
    if (this.acc < 1.5) return null;
    const fps = this.frames / this.acc;
    this.acc = this.frames = 0;
    this.bad = fps < 40 ? this.bad + (fps < 24 ? 2 : 1) : 0;
    this.good = fps > 56 ? this.good + 1 : 0;
    if (this.bad >= 2) {
      this.bad = 0;
      this.tries++;
      const i = ORDER.indexOf(current);
      if (this.step < STEPS.length - 1) this.step++;
      else if (i > 0) {
        this.step = 0;
        return { id: ORDER[i - 1], res: this.res };
      } else return null;
      return { id: current, res: this.res };
    }
    if (this.good >= 12 && this.step > 0 && this.tries < 2) {
      this.good = 0;
      this.step--;
      return { id: current, res: this.res };
    }
    return null;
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
