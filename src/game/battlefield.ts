// Процедурный пиксель-арт поля боя: предгорья, скальные стены ущелья, степная трава, тропа.
// Для обороны Орбұлақа (defense = true): окоп с бруствером, лагерь сарбазов слева, родник, стрелы в земле.
import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { canvasTex, rng } from './textures';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), w, h);
};

const ROCK = { hi: '#a8978a', light: '#8a7a6e', mid: '#6e6058', dark: '#4e433e', deep: '#2f2826', line: '#1e1918' };
const GRASS = ['#5a7a3a', '#64843f', '#6e8e46', '#526f34', '#7a9a50'];
const DRY = ['#8a8a4a', '#9a9454', '#7e7c42'];

/** Шум для неровных краёв */
const wave = (x: number, seed: number) => Math.sin(x / 17 + seed) * 2.2 + Math.sin(x / 6.3 + seed * 2) * 1.2 + Math.sin(x / 41 + seed * 0.5) * 3;

function ground(c: Ctx, r: () => number, defense: boolean) {
  // базовый тон по клеткам 2×2 с редкими вкраплениями сухой травы
  for (let y = 0; y < GAME_H; y += 2)
    for (let x = 0; x < GAME_W; x += 2) {
      const v = r();
      c.fillStyle = v < 0.06 ? DRY[Math.floor(r() * 3)] : GRASS[Math.floor(r() * r() * 4)];
      c.fillRect(x, y, 2, 2);
    }
  // крупные пятна: светлые поляны и тёмные низины
  for (let i = 0; i < 22; i++) {
    const cx = r() * GAME_W, cy = 40 + r() * (GAME_H - 50), rad = 14 + r() * 36, light = r() > 0.5;
    for (let y = -rad; y < rad; y += 2)
      for (let x = -rad * 1.4; x < rad * 1.4; x += 2) {
        const d = Math.hypot(x / 1.4, y) / rad;
        if (d > 1 || r() < d * 0.85) continue;
        c.fillStyle = light ? 'rgba(200,230,120,0.10)' : 'rgba(20,40,15,0.14)';
        c.fillRect(Math.round((cx + x) / 2) * 2, Math.round((cy + y) / 2) * 2, 2, 2);
      }
  }
  // проплешины сухой земли
  for (let i = 0; i < (defense ? 14 : 8); i++) {
    const cx = r() * GAME_W, cy = 50 + r() * (GAME_H - 70), rad = 4 + r() * 9;
    for (let y = -rad; y < rad; y++)
      for (let x = -rad * 1.6; x < rad * 1.6; x++) {
        const d = Math.hypot(x / 1.6, y) / rad;
        if (d > 1 || (d > 0.7 && r() < 0.5)) continue;
        px(c, r() > 0.5 ? '#8a6e48' : '#7a603e', cx + x, cy + y);
      }
  }
}

function path(c: Ctx, r: () => number, wide: boolean) {
  const cols = ['#9a7a50', '#8a6c46', '#a4865a', '#7c6040'];
  let py = GAME_H * (0.5 + (r() - 0.5) * 0.15);
  for (let x = 0; x < GAME_W; x += 2) {
    py += (r() - 0.5) * 2.4;
    py = Phaser.Math.Clamp(py, 100, 180);
    const w = 11 + Math.sin(x / 30) * 3 + (wide ? 9 : 0);
    for (let y = -w; y < w; y += 2) {
      if (Math.abs(y) > w - 3 && r() > 0.5) continue;
      c.fillStyle = cols[Math.floor(r() * cols.length)];
      c.fillRect(x, Math.round(py + y), 2, 2);
    }
    // колеи и следы
    if (x % 6 === 0) px(c, '#6e5436', x, py - w * 0.35, 2, 1), px(c, '#6e5436', x + 2, py + w * 0.3, 2, 1);
    if (r() < 0.08) px(c, '#c0a478', x, py + (r() - 0.5) * w, 1, 1);
  }
}

function tufts(c: Ctx, r: () => number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * GAME_W), y = 40 + Math.floor(r() * (GAME_H - 50));
    const tall = r() > 0.7;
    px(c, '#3e5a26', x, y, 1, tall ? 3 : 2);
    px(c, '#3e5a26', x + 2, y, 1, 2);
    px(c, '#86ae58', x + 1, y - (tall ? 2 : 1), 1, tall ? 3 : 2);
    if (tall) px(c, '#a4c46e', x + 1, y - 2, 1, 1);
  }
  // полынь (серо-голубые кустики степи)
  for (let i = 0; i < n / 5; i++) {
    const x = Math.floor(r() * GAME_W), y = 44 + Math.floor(r() * (GAME_H - 56));
    px(c, '#5e7466', x, y, 4, 2);
    px(c, '#8aa49a', x + 1, y - 1, 2, 1);
    px(c, '#9cb6aa', x, y, 1, 1);
  }
}

function flowers(c: Ctx, r: () => number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * GAME_W), y = 44 + Math.floor(r() * (GAME_H - 56));
    px(c, '#2e5a22', x + 1, y + 2, 1, 2);
    px(c, r() > 0.3 ? '#e03848' : '#f2c14e', x, y, 3, 2);
    px(c, r() > 0.3 ? '#e03848' : '#f2c14e', x + 1, y - 1, 1, 1);
    px(c, 'rgba(255,255,255,0.4)', x, y, 1, 1);
  }
}

function pebbles(c: Ctx, r: () => number, n: number) {
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * GAME_W), y = 44 + Math.floor(r() * (GAME_H - 56));
    const big = r() > 0.8;
    px(c, ROCK.line, x - 1, y, big ? 5 : 3, big ? 3 : 2);
    px(c, ROCK.light, x, y, big ? 3 : 2, 1);
    px(c, ROCK.mid, x, y + 1, big ? 3 : 2, big ? 1 : 1);
    if (big) px(c, ROCK.hi, x, y, 1, 1);
  }
}

/** Скальная стена ущелья сверху: блоки камня со светом слева-сверху, пласты, трещины, трава по кромке */
function topCliff(c: Ctx, r: () => number, seed: number) {
  const base = 32;
  const edge = (x: number) => Math.round(base + wave(x, seed));
  // блоки-столбцы разной ширины
  for (let x0 = 0; x0 < GAME_W; ) {
    const bw = 6 + Math.floor(r() * 14);
    const tone = r(), lit = r() < 0.55;
    const ledges = [6 + Math.floor(r() * 8), 16 + Math.floor(r() * 8)]; // горизонтальные уступы
    for (let x = x0; x < Math.min(GAME_W, x0 + bw); x++) {
      const top = edge(x);
      for (let y = 0; y < top; y++) {
        const strata = (y + Math.floor(x0 / 3)) % 11 === 0;
        let col = tone > 0.78 ? ROCK.light : tone > 0.3 ? ROCK.mid : ROCK.dark;
        if (ledges.includes(y)) col = ROCK.hi; // кромка уступа на свету
        else if (ledges.includes(y - 1)) col = ROCK.deep; // тень под уступом
        else if (x === x0 && lit) col = ROCK.light; // освещённая грань блока
        else if (x === x0 + bw - 1) col = ROCK.deep; // теневая грань
        else if (strata) col = ROCK.dark;
        if (y > top - 5) col = y > top - 2 ? ROCK.line : ROCK.deep; // низ стены в тени
        px(c, col, x, y);
      }
      // трещины
      if (r() < 0.05) for (let y = 6 + r() * 10, k = 0; k < 8; k++, y++) px(c, ROCK.line, x + (k % 3 === 0 ? 1 : 0), y);
    }
    x0 += bw;
  }
  // трава и кусты по верхней кромке
  for (let x = 0; x < GAME_W; x++) {
    const h = 2 + Math.round(Math.abs(Math.sin(x / 7 + seed)) * 3);
    px(c, '#3e6a2e', x, 0, 1, h);
    px(c, '#5a8a3e', x, 0, 1, h - 1);
    if (r() < 0.15) px(c, '#2e5222', x, h, 1, 2);
  }
  // тень от стены на землю
  for (let x = 0; x < GAME_W; x++) {
    const top = edge(x);
    for (let k = 0; k < 8; k++) px(c, `rgba(15,8,10,${0.32 - k * 0.04})`, x, top + k);
  }
}

/** Нижний край: валуны предгорья (видны сверху) */
function bottomRocks(c: Ctx, r: () => number) {
  px(c, ROCK.deep, 0, GAME_H - 12, GAME_W, 12);
  for (let x = -6; x < GAME_W + 6; ) {
    const w = 10 + Math.floor(r() * 16), h = 8 + Math.floor(r() * 6), y = GAME_H - h + 2;
    for (let yy = 0; yy < h; yy++) {
      const t = yy / h, half = (w / 2) * Math.sqrt(Math.max(0.05, 1 - (1 - Math.min(1, t * 1.6)) ** 2));
      const cx = x + w / 2;
      for (let xx = -half; xx < half; xx++) {
        const edgePx = xx < -half + 1 || xx > half - 2 || yy === 0;
        px(c, edgePx ? ROCK.line : yy < 3 ? (xx < 0 ? ROCK.hi : ROCK.light) : xx > half * 0.4 ? ROCK.dark : ROCK.mid, cx + xx, y + yy);
      }
    }
    x += w - 2;
  }
}

/** Боковые края */
function sides(c: Ctx) {
  for (const x0 of [0, GAME_W - 8]) {
    px(c, ROCK.deep, x0, 30, 8, GAME_H - 30);
    px(c, ROCK.dark, x0 === 0 ? 7 : x0, 34, 1, GAME_H - 46);
  }
}

/** Окоп (ор) с бруствером и дощатым настилом */
function trench(c: Ctx, r: () => number) {
  const x0 = 132;
  for (let y = 36; y < GAME_H - 12; y++) {
    const w = 11 + Math.round(Math.sin(y / 9) * 2);
    px(c, '#3a2614', x0 - 1, y, w + 2, 1);
    px(c, '#24160c', x0 + 1, y, w - 2, 1);
    px(c, '#1a0e06', x0 + 3, y, w - 6, 1);
    px(c, '#7a5a34', x0 - 2, y, 1, 1); // освещённый край
    // бруствер (насыпь) справа — по нему идёт частокол
    px(c, '#6e5232', x0 + w + 1, y, 3, 1);
    px(c, '#8a6a40', x0 + w + 1, y, 1, 1);
    if (r() < 0.2) px(c, '#a07c4c', x0 + w + 2, y, 1, 1);
  }
  // дощатый настил на дне окопа
  for (let y = 40; y < GAME_H - 16; y += 6) {
    px(c, '#5a3e22', x0 + 3, y, 6, 2);
    px(c, '#74522e', x0 + 3, y, 6, 1);
  }
}

/** Лагерь сарбазов за окопом: мешки, колчаны, знамя, костёр — декор пола */
function camp(c: Ctx, r: () => number) {
  // мешки и тюки
  for (const [x, y] of [[40, 60], [52, 64], [36, 210], [48, 214], [90, 228]] as const) {
    px(c, ROCK.line, x - 1, y - 1, 10, 7);
    px(c, '#b89a6a', x, y, 8, 5);
    px(c, '#d4b888', x, y, 8, 1);
    px(c, '#8a6e44', x + 3, y, 1, 5);
  }
  // колчан со стрелами
  for (const [x, y] of [[70, 78], [104, 196]] as const) {
    px(c, '#3a2410', x, y, 4, 9);
    px(c, '#7a4a20', x + 1, y + 1, 2, 7);
    for (let k = 0; k < 3; k++) px(c, '#e8e0d0', x + k, y - 3, 1, 3), px(c, '#c99a5a', x + k, y - 1, 1, 1);
  }
  // кострище с камнями
  const fx = 64, fy = 150;
  for (let a = 0; a < 8; a++) px(c, ROCK.light, fx + Math.cos((a / 8) * Math.PI * 2) * 6, fy + Math.sin((a / 8) * Math.PI * 2) * 4, 2, 2);
  px(c, '#2a1a10', fx - 3, fy - 2, 7, 5);
  px(c, '#5a3a1a', fx - 2, fy - 1, 5, 2);
  px(c, '#ff8a2a', fx - 1, fy, 3, 1);
  // знамя (туг) на древке — без надписей
  px(c, '#2a1a10', 26, 96, 1, 34);
  px(c, '#e8c060', 25, 94, 3, 2);
  px(c, '#2a5ab8', 27, 98, 12, 7);
  px(c, '#3a6ac8', 27, 98, 12, 2);
  px(c, '#f2c14e', 31, 100, 3, 3);
  for (let k = 0; k < 4; k++) px(c, '#e8e8e0', 24 + (k % 2), 130 + k, 1, 1);
  // родник: небольшая лужица с камнями
  const sx = 84, sy = 112;
  for (let y = -4; y <= 4; y++)
    for (let x = -9; x <= 9; x++) {
      const d = (x / 9) ** 2 + (y / 4) ** 2;
      if (d > 1) continue;
      px(c, d > 0.7 ? '#3a6a8a' : d > 0.3 ? '#4a8ab0' : '#6ab0d0', sx + x, sy + y);
    }
  px(c, '#cfeaf6', sx - 3, sy - 1, 2, 1);
  px(c, '#cfeaf6', sx + 3, sy + 1, 1, 1);
  for (const [dx, dy] of [[-11, 0], [10, -2], [8, 4], [-8, -4]] as const) px(c, ROCK.mid, sx + dx, sy + dy, 3, 2), px(c, ROCK.hi, sx + dx, sy + dy, 1, 1);
  void r;
}

/** Стрелы, воткнутые в землю перед окопом (след боя) */
function strayArrows(c: Ctx, r: () => number) {
  for (let i = 0; i < 26; i++) {
    const x = 150 + r() * (GAME_W - 170), y = 46 + r() * (GAME_H - 64);
    px(c, 'rgba(0,0,0,0.25)', x + 1, y + 4, 3, 1);
    px(c, '#c99a5a', x, y, 1, 5);
    px(c, '#e8e0d0', x - 1, y, 1, 2);
    px(c, '#e8e0d0', x + 1, y, 1, 2);
  }
}

export function makeFloor(scene: Phaser.Scene, key: string, seed: number, defense = false) {
  canvasTex(scene, key, GAME_W, GAME_H, (c) => {
    const r = rng(seed);
    ground(c, r, defense);
    path(c, r, defense);
    tufts(c, r, 320);
    flowers(c, r, defense ? 26 : 55);
    pebbles(c, r, 70);
    if (defense) {
      strayArrows(c, r);
      camp(c, r);
      trench(c, r);
    }
    topCliff(c, r, seed);
    bottomRocks(c, r);
    sides(c);
  });
}
