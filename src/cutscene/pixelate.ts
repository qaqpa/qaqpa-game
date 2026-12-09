// Превращает векторный рисунок (SVG) в пиксель-арт: растеризация в маленьком разрешении,
// ограниченная палитра (median cut), лёгкий упорядоченный дизеринг и тёмная обводка силуэта.
// Результат — маленький холст, который показывается без сглаживания (image-rendering: pixelated).

export type Palette = [number, number, number][];

export interface PixelOpts {
  colors?: number; // сколько цветов в палитре
  dither?: number; // сила дизеринга (0 — без него), в единицах яркости 0..255
  outline?: string | null; // цвет обводки силуэта (null — без обводки)
  palette?: Palette; // готовая палитра (чтобы кадры одного персонажа не «мигали»)
  shade?: boolean; // светотень: свет слева, жёсткая тень справа (объём, как в рисованном пиксель-арте)
}

export interface PixelResult {
  canvas: HTMLCanvasElement;
  palette: Palette;
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16 - 0.5);

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (e) => {
      URL.revokeObjectURL(url);
      reject(e);
    };
    img.src = url;
  });
}

/** Палитра методом median cut по непрозрачным пикселям */
function medianCut(data: Uint8ClampedArray, colors: number): Palette {
  const px: [number, number, number][] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 127) px.push([data[i], data[i + 1], data[i + 2]]);
  if (!px.length) return [[0, 0, 0]];
  let boxes = [px];
  while (boxes.length < colors) {
    // делим коробку с самым большим разбросом
    let bi = -1, bestRange = -1, bestCh = 0;
    boxes.forEach((b, i) => {
      if (b.length < 2) return;
      for (let ch = 0; ch < 3; ch++) {
        let lo = 255, hi = 0;
        for (const p of b) {
          if (p[ch] < lo) lo = p[ch];
          if (p[ch] > hi) hi = p[ch];
        }
        if (hi - lo > bestRange) {
          bestRange = hi - lo;
          bi = i;
          bestCh = ch;
        }
      }
    });
    if (bi < 0 || bestRange <= 2) break;
    const b = boxes[bi].sort((a, c) => a[bestCh] - c[bestCh]);
    const mid = b.length >> 1;
    boxes.splice(bi, 1, b.slice(0, mid), b.slice(mid));
  }
  return boxes.map((b) => {
    let r = 0, g = 0, bl = 0;
    for (const p of b) {
      r += p[0];
      g += p[1];
      bl += p[2];
    }
    return [Math.round(r / b.length), Math.round(g / b.length), Math.round(bl / b.length)];
  });
}

function nearest(pal: Palette, r: number, g: number, b: number) {
  let best = 0, bd = Infinity;
  for (let i = 0; i < pal.length; i++) {
    const p = pal[i];
    // взвешенное расстояние: глаз чувствительнее к зелёному
    const d = (p[0] - r) ** 2 * 0.3 + (p[1] - g) ** 2 * 0.59 + (p[2] - b) ** 2 * 0.11;
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return pal[best];
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export async function pixelate(svg: string, w: number, h: number, opts: PixelOpts = {}): Promise<PixelResult> {
  const img = await loadSvg(svg);
  // рисуем крупнее и уменьшаем: так мелкие детали усредняются, а не теряются
  const big = document.createElement('canvas');
  big.width = w * 3;
  big.height = h * 3;
  big.getContext('2d')!.drawImage(img, 0, 0, big.width, big.height);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(big, 0, 0, w, h);
  return pixelateCanvas(canvas, opts);
}

/** То же для уже нарисованного холста (изменяет его на месте) */
export function pixelateCanvas(canvas: HTMLCanvasElement, opts: PixelOpts = {}): PixelResult {
  const { colors = 32, dither = 14, outline = '#120a10' } = opts;
  const w = canvas.width, h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const im = ctx.getImageData(0, 0, w, h);
  const d = im.data;
  if (opts.shade) shadeLeftLight(d, w, h);
  const palette = opts.palette ?? medianCut(d, colors);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] < 128) {
        d[i + 3] = 0;
        continue;
      }
      const t = BAYER[(y & 3) * 4 + (x & 3)] * dither;
      const c = nearest(palette, d[i] + t, d[i + 1] + t, d[i + 2] + t);
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
      d[i + 3] = 255;
    }
  if (outline) {
    const [or, og, ob] = hexToRgb(outline);
    const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] === 255;
    const edge: number[] = [];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        if (!solid(x, y)) continue;
        if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || (!solid(x, y + 1) && y < h - 1)) edge.push((y * w + x) * 4);
      }
    for (const i of edge) {
      d[i] = or;
      d[i + 1] = og;
      d[i + 2] = ob;
    }
  }
  ctx.putImageData(im, 0, 0);
  return { canvas, palette };
}

/** Свет слева-сверху: правая часть каждой строки силуэта темнее (жёсткая граница), левый край с бликом */
function shadeLeftLight(d: Uint8ClampedArray, w: number, h: number) {
  for (let y = 0; y < h; y++) {
    let l = -1, r = -1;
    for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 127) (l < 0 && (l = x), (r = x));
    if (l < 0 || r - l < 6) continue;
    const span = r - l, half = l + span * 0.72, deep = l + span * 0.86, rimTo = l + Math.max(1, span * 0.06);
    for (let x = l; x <= r; x++) {
      const i = (y * w + x) * 4;
      if (d[i + 3] <= 127) continue;
      // тень чуть холоднее (синее), блик чуть теплее
      const k = x > deep ? 0.76 : x > half ? 0.88 : x < rimTo ? 1.12 : 1;
      if (k === 1) continue;
      d[i] = Math.min(255, d[i] * k * (k < 1 ? 0.96 : 1.02));
      d[i + 1] = Math.min(255, d[i + 1] * k);
      d[i + 2] = Math.min(255, d[i + 2] * k * (k < 1 ? 1.08 : 0.98));
    }
  }
}

/** Вставить CSS в SVG (для кадров: рот открыт/закрыт, моргание) */
export function withStyle(svg: string, css: string) {
  return svg.replace(/<svg([^>]*)>/, `<svg$1><style>${css}</style>`);
}
