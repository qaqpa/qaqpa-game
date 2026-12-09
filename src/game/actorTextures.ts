// Пиксель-арт персонажей новых глав: Сабалақ, верблюд, Шарыш, воины эпохи (жоңғарские сарбазы).
// Всё рисуется кодом, без файлов-ассетов. Враги — воины эпохи, нейтрально и уважительно.
import Phaser from 'phaser';
import { canvasTex, fromMap, type Pal } from './textures';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

// ───── Сабалақ: лохматый юноша-пастух (16×16) ─────
const SABALAQ_TOP = [
  '...h.hh.hh.h....',
  '..hhhhhhhhhhh...',
  '.hhhhhhhhhhhhh..',
  '..hhhhhhhhhhhh..',
  '..hhssssssshhh..',
  '...hssesseshh...',
  '...ksssssssk....',
  '....kSsssSk.....',
  '...kbbbbbbbbk...',
  '..kbbBbbbbBbbk..',
  '..ksbbbbbbbbsk..',
  '...krrrrrrrrk...',
  '...kbBbbBbbBk...',
  '...kbbbbbbbbk...',
];
const LEGS = [
  ['...kppk..kppk...', '...kook..kook...'],
  ['..kppk....kppk..', '..kook....kook..'],
  ['....kppkkppk....', '....kookkook....'],
];
const SABALAQ_PAL: Pal = {
  k: '#1a1020', h: '#2a2028', s: '#e8b48a', S: '#b8805e', e: '#1a1020',
  b: '#8a6a44', B: '#5a4428', r: '#c9a070', p: '#4a3a2a', o: '#3a2618',
};

/** Воин эпохи (16×18): островерхий шлем с кистью, халат, доспех. frame — шаг ног */
function warrior(c: Ctx, frame: number, robe: string, robeDark: string, weapon: 'spear' | 'bow' | 'none', beard = false) {
  const K = '#140c10', steel = '#8a90a0', steelD = '#4a4e5c', skin = '#d8a07c', tassel = '#c0303a';
  // кисть и шлем
  px(c, tassel, 7, 0, 2, 2);
  px(c, K, 7, 2, 2, 1);
  px(c, K, 6, 3, 4, 1); px(c, steel, 7, 3, 2, 1);
  px(c, K, 5, 4, 6, 1); px(c, steel, 6, 4, 3, 1); px(c, steelD, 9, 4, 1, 1);
  px(c, K, 4, 5, 8, 1); px(c, '#c08a3a', 5, 5, 6, 1);
  // лицо
  px(c, K, 4, 6, 1, 3); px(c, K, 11, 6, 1, 3);
  px(c, skin, 5, 6, 6, 3);
  px(c, K, 6, 7, 1, 1); px(c, K, 9, 7, 1, 1);
  if (beard) px(c, '#1a1214', 5, 8, 6, 2);
  // тело
  px(c, K, 3, 9, 10, 1);
  px(c, K, 2, 10, 1, 4); px(c, K, 13, 10, 1, 4);
  px(c, robe, 3, 10, 10, 5);
  px(c, robeDark, 3, 13, 10, 2);
  px(c, steelD, 5, 10, 6, 2); px(c, steel, 5, 10, 6, 1); // нагрудник
  px(c, '#c08a3a', 3, 12, 10, 1); // пояс
  px(c, skin, 2, 12, 1, 1); px(c, skin, 13, 12, 1, 1);
  // ноги
  const legs = frame === 0 ? [[4, 7], [9, 12]] : [[5, 7], [8, 10]];
  for (const [a] of legs) {
    px(c, K, a, 15, 3, 3);
    px(c, '#3a2a2a', a + 1, 15, 1, 2);
  }
  if (weapon === 'spear') {
    px(c, '#6a4a2a', 14, 2, 1, 15);
    px(c, '#dfe6ee', 14, 0, 1, 2); px(c, '#9aa4b4', 13, 1, 1, 1); px(c, '#9aa4b4', 15, 1, 1, 1);
  } else if (weapon === 'bow') {
    px(c, '#6a4a2a', 14, 6, 1, 1); px(c, '#6a4a2a', 15, 7, 1, 6); px(c, '#6a4a2a', 14, 13, 1, 1);
    px(c, '#e8e0d0', 14, 7, 1, 6);
  }
}

/** Верблюд (двугорбый), 24×18, вид сбоку, смотрит вправо */
function camel(c: Ctx, frame: number) {
  const K = '#2a1a0c', fur = '#b8864a', furD = '#8a5e30', furL = '#d8a868';
  // тело
  px(c, K, 3, 6, 15, 7);
  px(c, fur, 4, 7, 13, 5);
  px(c, furD, 4, 10, 13, 2);
  // горбы
  px(c, K, 5, 3, 5, 4); px(c, fur, 6, 4, 3, 3); px(c, furL, 6, 4, 2, 1);
  px(c, K, 11, 3, 5, 4); px(c, fur, 12, 4, 3, 3); px(c, furL, 12, 4, 2, 1);
  // шея и голова
  px(c, K, 16, 3, 3, 6); px(c, fur, 17, 4, 1, 5);
  px(c, K, 17, 1, 6, 4); px(c, fur, 18, 2, 4, 2);
  px(c, K, 20, 2, 1, 1); // глаз
  px(c, K, 22, 3, 2, 2); px(c, furD, 22, 3, 1, 1); // морда
  // хвост
  px(c, K, 2, 7, 1, 3);
  // ноги
  const xs = frame === 0 ? [5, 8, 13, 16] : [6, 7, 14, 15];
  for (const x of xs) {
    px(c, K, x, 12, 2, 6);
    px(c, furD, x, 12, 1, 5);
  }
}

export function makeActorTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('sabalaq0')) return;
  LEGS.forEach((legs, i) => fromMap(scene, `sabalaq${i}`, [...SABALAQ_TOP, ...legs], SABALAQ_PAL));
  [0, 1].forEach((f) => {
    canvasTex(scene, `spearman${f}`, 16, 18, (c) => warrior(c, f, '#7a2a2a', '#4a1414', 'spear'));
    canvasTex(scene, `archer${f}`, 16, 18, (c) => warrior(c, f, '#3a5a4a', '#1e3428', 'bow'));
    canvasTex(scene, `sharysh${f}`, 16, 18, (c) => warrior(c, f, '#5a1e2a', '#2a0c12', 'none', true));
    canvasTex(scene, `camel${f}`, 24, 18, (c) => camel(c, f));
  });
  // копьё Шарыша (рисуется отдельно, поворачивается к цели)
  canvasTex(scene, 'spear', 30, 5, (c) => {
    px(c, '#6a4a2a', 0, 2, 24, 1);
    px(c, '#3a2a1a', 0, 3, 24, 1);
    px(c, '#c0303a', 22, 1, 2, 3);
    px(c, '#dfe6ee', 24, 1, 5, 3); px(c, '#dfe6ee', 29, 2, 1, 1); px(c, '#9aa4b4', 24, 3, 5, 1);
  });
  // стрела врага (тёмное оперение)
  canvasTex(scene, 'enemyArrow', 10, 3, (c) => {
    px(c, '#c0303a', 0, 0, 2, 1); px(c, '#c0303a', 0, 2, 2, 1);
    px(c, '#8a6a4a', 0, 1, 8, 1);
    px(c, '#cfd6de', 8, 0, 1, 3); px(c, '#cfd6de', 9, 1, 1, 1);
  });
  // предупреждение об ударе (круг на земле)
  canvasTex(scene, 'ring', 64, 32, (c) => {
    c.strokeStyle = '#ff4a4a'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(32, 16, 30, 14, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(255,60,60,0.18)'; c.fill();
  });
  // знак «!» над головой
  canvasTex(scene, 'alert', 5, 9, (c) => {
    px(c, '#140c10', 0, 0, 5, 9);
    px(c, '#ffd040', 1, 1, 3, 4); px(c, '#ffd040', 1, 6, 3, 2);
  });
}
