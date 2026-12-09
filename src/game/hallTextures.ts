// Процедурный пиксель-арт Зала славы: стена с нишами, плиточный пол, каменные статуи на постаментах.
import Phaser from 'phaser';
import { GAME_H } from '../config';
import { canvasTex, rng } from './textures';
import { pixelate } from '../cutscene/pixelate';
import { statueSvg } from './statueArt';
import type { Statue } from '../content/types';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

/** Геометрия зала (в пикселях мира) */
export const HALL = {
  wallTop: 12,
  wallBottom: 160,
  floorBottom: 250,
  firstX: 166, // центр первой ниши
  step: 140, // расстояние между нишами
  nicheW: 92,
  nicheTop: 18,
  nicheBottom: 146, // низ ниши = низ постамента статуи
};

/** Размер текстуры статуи (пиксель-арт из statueArt.ts) */
export const STATUE = { w: 64, h: 128 };

export function hallWidth(count: number) {
  return HALL.firstX + (count - 1) * HALL.step + 130;
}

export function statueX(i: number) {
  return HALL.firstX + i * HALL.step;
}

export function makeHallBackground(scene: Phaser.Scene, key: string, count: number) {
  const W = hallWidth(count);
  canvasTex(scene, key, W, GAME_H, (c) => {
    const r = rng(17);
    // потолок
    px(c, '#0a0a10', 0, 0, W, HALL.wallTop);
    px(c, '#2a2c38', 0, HALL.wallTop - 3, W, 3);
    // каменная кладка стены
    for (let y = HALL.wallTop; y < HALL.wallBottom; y += 8) {
      const off = ((y - HALL.wallTop) / 8) % 2 ? 8 : 0;
      for (let x = -off; x < W; x += 16) {
        const shade = r() > 0.5 ? '#2a2c36' : '#262832';
        px(c, shade, x + 1, y + 1, 15, 7);
        px(c, '#33353f', x + 1, y + 1, 15, 1);
      }
    }
    // ниши со статуями
    for (let i = 0; i < count; i++) {
      const cx = statueX(i), w = HALL.nicheW, x0 = cx - w / 2, y0 = HALL.nicheTop, y1 = HALL.nicheBottom;
      px(c, '#3e4150', x0 - 4, y0 - 4, w + 8, y1 - y0 + 8);
      px(c, '#121319', x0, y0, w, y1 - y0);
      // свод ниши
      for (let k = 0; k < 10; k++) px(c, '#3e4150', x0 + k, y0, 1, 10 - k), px(c, '#3e4150', x0 + w - 1 - k, y0, 1, 10 - k);
      // колонны по бокам ниши
      for (const colX of [x0 - 8, x0 + w + 2]) {
        px(c, '#16171e', colX - 1, y0 - 6, 8, y1 - y0 + 14);
        px(c, '#4a4d5e', colX, y0 - 5, 6, y1 - y0 + 12);
        px(c, '#5c6074', colX + 1, y0 - 5, 1, y1 - y0 + 12);
        px(c, '#33354a', colX + 4, y0 - 5, 2, y1 - y0 + 12);
        px(c, '#5c6074', colX - 1, y0 - 7, 8, 3);
        px(c, '#5c6074', colX - 1, y1 + 4, 8, 3);
        px(c, '#e8913a', colX, y0 + 20, 6, 1);
      }
      // глубина ниши: тень сверху и по бокам
      for (let k = 0; k < 6; k++) {
        c.fillStyle = `rgba(0,0,0,${0.35 - k * 0.05})`;
        c.fillRect(x0 + k, y0 + 10, 1, y1 - y0 - 10);
        c.fillRect(x0 + w - 1 - k, y0 + 10, 1, y1 - y0 - 10);
      }
      // мягкий холодный свет сверху на статую
      for (let k = 0; k < 60; k++) {
        c.fillStyle = `rgba(130,150,255,${0.06 * (1 - k / 60)})`;
        c.fillRect(x0 + 8, y0 + 4 + k, w - 16, 1);
      }
      // подножие ниши
      px(c, '#24252e', x0, y1, w, 4);
      px(c, '#3e4150', x0, y1, w, 1);
    }
    // карниз и оранжевая полоса
    px(c, '#3a3c48', 0, HALL.wallBottom, W, 5);
    px(c, '#e8913a', 0, HALL.wallBottom + 5, W, 1);
    px(c, '#16171e', 0, HALL.wallBottom + 6, W, 3);
    // пол-плитка
    for (let y = HALL.wallBottom + 9; y < HALL.floorBottom; y += 16) {
      // (плитка пола)
      for (let x = 0; x < W; x += 16) {
        const alt = ((x + y) / 16) % 2 < 1;
        px(c, alt ? '#262838' : '#2a2c3e', x, y, 16, 16);
        px(c, '#1c1d28', x, y, 16, 1);
        px(c, '#1c1d28', x, y, 1, 16);
        px(c, '#32344a', x + 1, y + 1, 14, 1);
      }
    }
    // нижний бордюр с фонариками
    px(c, '#2e3040', 0, HALL.floorBottom, W, GAME_H - HALL.floorBottom);
    px(c, '#3e4152', 0, HALL.floorBottom, W, 2);
    for (let x = 20; x < W; x += 40) {
      px(c, '#ff9a3a', x, HALL.floorBottom + 7, 3, 3);
      px(c, '#ffd08a', x + 1, HALL.floorBottom + 8, 1, 1);
    }
    // ковровая дорожка по центру
    const cy = 200;
    px(c, '#4a1a24', 0, cy, W, 24);
    px(c, '#2e0e16', 0, cy + 22, W, 2);
    px(c, '#e8b84a', 0, cy + 2, W, 1);
    px(c, '#e8b84a', 0, cy + 20, W, 1);
    for (let x = 6; x < W; x += 18) {
      px(c, '#e8b84a', x, cy + 11, 5, 1);
      px(c, '#e8b84a', x + 2, cy + 9, 1, 5);
      px(c, '#b8862a', x + 11, cy + 11, 1, 1);
    }
  });
}

/** Каменная статуя: векторный рисунок (statueArt.ts) → пиксель-арт 64×128 → текстура Phaser */
export async function makeStatue(scene: Phaser.Scene, key: string, figure: Statue['figure']) {
  const { canvas } = await pixelate(statueSvg(figure), STATUE.w, STATUE.h, { colors: 20, dither: 4, outline: '#16161c' });
  if (scene.textures.exists(key)) scene.textures.remove(key);
  scene.textures.addCanvas(key, canvas);
}

/** Свет для играбельных статуй: конус прожектора, пятно на полу, ореол за статуей */
export function makeLightTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('spot-cone')) return;
  // конус: узкий сверху, широкий снизу, яркость спадает вниз и к краям
  canvasTex(scene, 'spot-cone', 96, 140, (c) => {
    for (let y = 0; y < 140; y++) {
      const t = y / 139, half = 8 + t * 40;
      for (let x = 0; x < 96; x++) {
        const d = Math.abs(x - 48) / half;
        if (d > 1) continue;
        const a = (1 - d * d) * (0.55 - t * 0.35);
        c.fillStyle = `rgba(255,214,150,${a.toFixed(3)})`;
        c.fillRect(x, y, 1, 1);
      }
    }
  });
  // эллипс света на полу
  canvasTex(scene, 'spot-floor', 96, 28, (c) => {
    const g = c.createRadialGradient(48, 14, 0, 48, 14, 48);
    g.addColorStop(0, 'rgba(255,210,140,0.55)');
    g.addColorStop(1, 'rgba(255,210,140,0)');
    c.setTransform(1, 0, 0, 0.3, 0, 9.8);
    c.fillStyle = g;
    c.fillRect(0, -40, 96, 96);
  });
  // пылинка
  canvasTex(scene, 'mote', 2, 2, (c) => {
    c.fillStyle = '#ffe6b0';
    c.fillRect(0, 0, 1, 1);
  });
}

/** Огонёк факела (2 кадра) */
export function makeTorch(scene: Phaser.Scene) {
  if (scene.textures.exists('torch0')) return;
  [0, 1].forEach((f) =>
    canvasTex(scene, `torch${f}`, 8, 16, (c) => {
      px(c, '#2a1a10', 3, 8, 2, 8);
      px(c, '#5a3a20', 2, 8, 4, 2);
      px(c, '#ff7a20', 2, 3 + f, 4, 5 - f);
      px(c, '#ffd060', 3, 4 + f, 2, 3);
      px(c, '#fff4c0', 3, 6, 1, 1);
    }),
  );
}
