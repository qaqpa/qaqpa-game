// Текстуры глав: люди (из sprites.ts), верблюд, копьё Шарыша, стрелы, знаки.
// Всё рисуется кодом, без файлов-ассетов. Враги — воины эпохи, нейтрально и уважительно.
import Phaser from 'phaser';
import { canvasTex } from './textures';
import { drawCharacter, LOOKS } from './sprites';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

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
  // люди 24×24 — параметрический рисовальщик в sprites.ts
  for (const key of ['sabalaq', 'spearman', 'archer', 'sharysh']) drawCharacter(scene, key, LOOKS[key]);
  [0, 1].forEach((f) => canvasTex(scene, `camel${f}`, 24, 18, (c) => camel(c, f)));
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
