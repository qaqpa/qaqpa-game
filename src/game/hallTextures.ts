// Процедурный пиксель-арт Зала славы: стена с нишами, плиточный пол, каменные статуи на постаментах.
import Phaser from 'phaser';
import { GAME_H } from '../config';
import { canvasTex, rng } from './textures';
import type { Statue } from '../content/types';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

/** Геометрия зала (в пикселях мира) */
export const HALL = {
  wallTop: 22,
  wallBottom: 132,
  floorBottom: 250,
  firstX: 150, // центр первой ниши
  step: 120, // расстояние между нишами
  nicheW: 54,
};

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
      const cx = statueX(i), w = HALL.nicheW, x0 = cx - w / 2, y0 = HALL.wallTop + 12, y1 = HALL.wallBottom - 6;
      px(c, '#3e4150', x0 - 4, y0 - 4, w + 8, y1 - y0 + 8);
      px(c, '#121319', x0, y0, w, y1 - y0);
      // свод ниши
      for (let k = 0; k < 8; k++) px(c, '#3e4150', x0 + k, y0, 1, 8 - k), px(c, '#3e4150', x0 + w - 1 - k, y0, 1, 8 - k);
      // мягкий свет сверху
      for (let k = 0; k < 30; k++) {
        c.fillStyle = `rgba(120,140,255,${0.05 * (1 - k / 30)})`;
        c.fillRect(x0 + 2, y0 + 2 + k, w - 4, 1);
      }
      // табличка под нишей
      px(c, '#1a1b22', cx - 40, y1 + 1, 80, 12);
      px(c, '#e8913a', cx - 40, y1 + 1, 80, 1);
    }
    // карниз и оранжевая полоса
    px(c, '#3a3c48', 0, HALL.wallBottom, W, 5);
    px(c, '#e8913a', 0, HALL.wallBottom + 5, W, 1);
    px(c, '#16171e', 0, HALL.wallBottom + 6, W, 3);
    // пол-плитка
    for (let y = HALL.wallBottom + 9; y < HALL.floorBottom; y += 16) {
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
    px(c, '#4a1a24', 0, 186, W, 22);
    px(c, '#e8b84a', 0, 188, W, 1);
    px(c, '#e8b84a', 0, 205, W, 1);
    for (let x = 6; x < W; x += 18) {
      px(c, '#e8b84a', x, 195, 4, 1);
      px(c, '#e8b84a', x + 1, 194, 2, 3);
    }
  });
}

/** Каменная статуя на постаменте (40×80). У каждой личности свой силуэт */
export function makeStatue(scene: Phaser.Scene, key: string, figure: Statue['figure']) {
  canvasTex(scene, key, 40, 80, (c) => {
    const L = '#a4a4ae', M = '#7c7c88', D = '#55555f', K = '#22222a', blade = '#c8ccd6';
    // постамент
    px(c, K, 3, 58, 34, 22);
    px(c, '#4a4b55', 4, 59, 32, 4);
    px(c, '#30313a', 4, 63, 32, 16);
    px(c, '#e8913a', 6, 68, 28, 2);
    px(c, '#e8913a', 18, 66, 4, 2);
    px(c, '#3a3b45', 4, 74, 32, 1);

    const person = (cx: number, top: number, scale: number, hat: 'khan' | 'helmet' | 'borik' | 'none' | 'plume') => {
      const s = (v: number) => Math.round(v * scale);
      const bodyTop = top + s(12);
      // халат-трапеция
      for (let y = bodyTop; y < 58; y++) {
        const half = s(5) + Math.round(((y - bodyTop) / (58 - bodyTop)) * s(5));
        px(c, K, cx - half - 1, y, half * 2 + 2, 1);
        px(c, M, cx - half, y, half * 2, 1);
        px(c, L, cx - half, y, Math.max(1, Math.round(half * 0.6)), 1);
        px(c, D, cx + half - 2, y, 2, 1);
      }
      // плечи
      px(c, K, cx - s(7), bodyTop - 1, s(14), 3);
      px(c, M, cx - s(6), bodyTop, s(12), 2);
      // пояс
      px(c, D, cx - s(6), bodyTop + s(10), s(12), 1);
      // голова
      px(c, K, cx - s(3) - 1, top + s(4), s(6) + 2, s(7) + 1);
      px(c, M, cx - s(3), top + s(5), s(6), s(6));
      px(c, L, cx - s(3), top + s(5), s(2), s(5));
      px(c, D, cx - s(2), top + s(7), 1, 1); px(c, D, cx + s(1), top + s(7), 1, 1);
      // головной убор
      if (hat === 'khan') {
        // высокая шапка с меховой опушкой (как на референсе)
        for (let k = 0; k < s(7); k++) px(c, k === 0 ? K : L, cx - Math.ceil(k / 2), top - s(3) + k, Math.ceil(k / 2) * 2 + 1, 1);
        px(c, K, cx - s(5), top + s(3), s(10), 3);
        px(c, L, cx - s(4), top + s(3), s(8), 2);
      } else if (hat === 'helmet' || hat === 'plume') {
        for (let k = 0; k < s(5); k++) px(c, k === 0 ? K : M, cx - k, top + k, k * 2 + 1, 1);
        px(c, K, cx - s(4), top + s(4), s(8), 2);
        px(c, L, cx - s(3), top + s(4), s(6), 1);
        if (hat === 'plume') px(c, L, cx, top - s(4), 1, s(4));
      } else if (hat === 'borik') {
        px(c, K, cx - s(4), top + s(1), s(8), s(4));
        px(c, M, cx - s(3), top + s(1), s(6), s(2));
        px(c, L, cx - s(4), top + s(3), s(8), s(2));
      } else {
        px(c, D, cx - s(3), top + s(4), s(6), s(2)); // короткие волосы
      }
      return { bodyTop, s };
    };

    switch (figure) {
      case 'khan': {
        const { bodyTop } = person(20, 6, 1.25, 'khan');
        // меч перед собой и посох слева
        px(c, K, 19, bodyTop + 2, 3, 30); px(c, blade, 20, bodyTop + 4, 1, 27);
        px(c, K, 16, bodyTop + 4, 9, 2); px(c, M, 17, bodyTop + 4, 7, 1);
        px(c, K, 8, bodyTop + 2, 2, 36); px(c, L, 8, bodyTop + 2, 1, 36);
        // меховой воротник
        px(c, L, 13, bodyTop, 14, 2);
        break;
      }
      case 'helmet': {
        const { bodyTop } = person(18, 8, 1.2, 'plume');
        // копьё справа
        px(c, K, 30, 2, 2, 56); px(c, D, 30, 4, 1, 54);
        px(c, blade, 30, 0, 2, 4);
        px(c, K, 26, bodyTop + 8, 5, 3); // рука
        break;
      }
      case 'scroll': {
        const { bodyTop } = person(20, 8, 1.2, 'borik');
        // развёрнутый свиток («Жеті жарғы»)
        px(c, K, 11, bodyTop + 8, 18, 8);
        px(c, L, 12, bodyTop + 9, 16, 6);
        px(c, D, 14, bodyTop + 11, 12, 1); px(c, D, 14, bodyTop + 13, 9, 1);
        break;
      }
      case 'pair': {
        person(12, 14, 0.95, 'khan');
        person(28, 14, 0.95, 'borik');
        break;
      }
      case 'saber': {
        const { bodyTop } = person(18, 10, 1.2, 'helmet');
        // поднятая сабля
        for (let k = 0; k < 16; k++) px(c, k < 2 ? K : blade, 25 + Math.floor(k / 2), bodyTop - 2 - k, 1, 1);
        px(c, K, 23, bodyTop, 4, 3);
        break;
      }
      case 'coat': {
        const { bodyTop } = person(20, 10, 1.15, 'none');
        // книга в руках
        px(c, K, 14, bodyTop + 10, 12, 8);
        px(c, D, 15, bodyTop + 11, 10, 6);
        px(c, L, 20, bodyTop + 11, 1, 6);
        break;
      }
    }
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
