// Процедурный пиксель-арт: персонажи по пиксельным картам, тайлы и декор — генерацией.
import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';

export type Pal = Record<string, string>;

export function fromMap(scene: Phaser.Scene, key: string, rows: string[], pal: Pal) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const w = rows[0].length, h = rows.length;
  const tex = scene.textures.createCanvas(key, w, h)!;
  const ctx = tex.getContext();
  rows.forEach((row, y) => {
    for (let x = 0; x < w; x++) {
      const c = pal[row[x]];
      if (!c) continue;
      ctx.fillStyle = c;
      ctx.fillRect(x, y, 1, 1);
    }
  });
  tex.refresh();
}

export function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  const tex = scene.textures.createCanvas(key, w, h)!;
  draw(tex.getContext());
  tex.refresh();
}

/** Детерминированный ГПСЧ */
export function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

// ───── Герой: лучник в калпаке и синем чапане (16×16) ─────
const PLAYER_TOP = [
  '......kkkk......',
  '.....kwwwwk.....',
  '....kwwwwwwk....',
  '...kWwwwwwwWk...',
  '...kgggggggggk..',
  '...khhssssssk...',
  '...khssssesk....',
  '...kSssssssssk..',
  '....kSsssssk....',
  '...kbbgbbbbbk...',
  '..kbbbgbbbbbbk..',
  '..ksbbgbbbbbsk..',
  '...krrrrrrrrk...',
  '...kbbbbBBBBk...',
];
const PLAYER_LEGS = [
  ['...kppk..kppk...', '...kook..kook...'],
  ['..kppk....kppk..', '..kook....kook..'],
  ['....kppkkppk....', '....kookkook....'],
];
const PLAYER_PAL: Pal = {
  k: '#1a1020', w: '#f4efe6', W: '#c9c1b4', g: '#f2c14e', h: '#2a1e2a', s: '#f2c29b', S: '#c98a6b',
  e: '#1a1020', b: '#2f6fb3', B: '#1f4a80', r: '#c0392b', p: '#3a2b3f', o: '#5b3a29',
};

const BOW = [
  '.kk....', '.wkk...', '.w.kk..', '.w..ko.', '.w...ko', '.w...ko', '.w...ko',
  '.w...ko', '.w...ko', '.w..ko.', '.w.kk..', '.wkk...', '.kk....',
];
const HEART = ['.kk.kk.', 'krrkrrk', 'krrrrrk', '.krrrk.', '..krk..', '...k...'];

export function makeTextures(scene: Phaser.Scene) {
  PLAYER_LEGS.forEach((legs, i) => fromMap(scene, `player${i}`, [...PLAYER_TOP, ...legs], PLAYER_PAL));
  fromMap(scene, 'bow', BOW, { k: '#2a1408', o: '#8b5a2b', w: '#e8e0d0' });
  fromMap(scene, 'heart', HEART, { k: '#2a0810', r: '#ff4a5a' });

  canvasTex(scene, 'arrow', 10, 3, (c) => {
    c.fillStyle = '#e8e0d0'; c.fillRect(0, 0, 2, 1); c.fillRect(0, 2, 2, 1);
    c.fillStyle = '#c99a5a'; c.fillRect(0, 1, 8, 1);
    c.fillStyle = '#dfe6ee'; c.fillRect(8, 0, 1, 3); c.fillRect(9, 1, 1, 1);
  });
  canvasTex(scene, 'soft', 32, 32, (c) => {
    const g = c.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 32, 32);
  });
  canvasTex(scene, 'px', 2, 2, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 2, 2); });
  canvasTex(scene, 'shadow', 14, 5, (c) => {
    c.fillStyle = 'rgba(10,4,16,0.45)'; c.beginPath(); c.ellipse(7, 2.5, 7, 2.5, 0, 0, Math.PI * 2); c.fill();
  });
  canvasTex(scene, 'spawn', 20, 8, (c) => {
    // облачко пыли там, где появляется воин
    c.strokeStyle = '#c8b090'; c.lineWidth = 1.5; c.beginPath(); c.ellipse(10, 4, 9, 3.2, 0, 0, Math.PI * 2); c.stroke();
    c.fillStyle = 'rgba(160,130,90,0.45)'; c.fill();
  });
  makeTree(scene);
  makeRock(scene);
  makeStake(scene);
  makeGate(scene);
  makeOverlays(scene);
}

function makeTree(scene: Phaser.Scene) {
  // Тянь-шаньская ель
  canvasTex(scene, 'tree', 20, 34, (c) => {
    const r = rng(5);
    c.fillStyle = '#3a2416'; c.fillRect(9, 28, 3, 6);
    const tiers = [[4, 10, 10], [10, 16, 8], [16, 23, 6], [22, 30, 5]] as const;
    tiers.forEach(([y0, y1]) => {
      for (let y = y0; y <= y1; y++) {
        const half = Math.round(((y - y0) / (y1 - y0)) * (3 + y0 / 5)) + 1;
        for (let x = 10 - half; x <= 10 + half; x++) {
          const edge = x === 10 - half || x === 10 + half || y === y1;
          const lit = x < 10 && r() > 0.35;
          c.fillStyle = edge ? '#0e2418' : lit ? '#3d7a4e' : r() > 0.5 ? '#2a5c3c' : '#21503a';
          c.fillRect(x, y, 1, 1);
        }
      }
    });
    c.fillStyle = '#0e2418'; c.fillRect(10, 2, 1, 3);
    c.fillStyle = '#e8f0f4'; [[8, 9], [12, 14], [7, 20], [13, 25]].forEach(([x, y]) => c.fillRect(x, y, 2, 1));
  });
}

function makeRock(scene: Phaser.Scene) {
  canvasTex(scene, 'rock', 18, 13, (c) => {
    const r = rng(9);
    for (let y = 0; y < 13; y++)
      for (let x = 0; x < 18; x++) {
        const dx = (x - 9) / 9, dy = (y - 7) / 6.5;
        const d = dx * dx + dy * dy;
        if (d > 1) continue;
        const edge = d > 0.78;
        const lit = dx + dy < -0.5;
        c.fillStyle = edge ? '#2a2834' : lit ? '#a9a6b8' : dy > 0.3 ? '#4e4a5c' : r() > 0.8 ? '#7a768a' : '#6c687c';
        c.fillRect(x, y, 1, 1);
      }
    c.fillStyle = '#5e8a46'; c.fillRect(5, 1, 4, 1); c.fillRect(6, 0, 2, 1);
  });
}

function makeStake(scene: Phaser.Scene) {
  // Частокол у окопа
  canvasTex(scene, 'stake', 10, 18, (c) => {
    c.fillStyle = '#1a0e08'; c.fillRect(0, 14, 10, 4);
    [[1, '#7a5030'], [4, '#8a5c38'], [7, '#6e4628']].forEach(([x, col]) => {
      c.fillStyle = '#2a1608'; c.fillRect(x as number, 4, 3, 11);
      c.fillStyle = col as string; c.fillRect((x as number), 5, 2, 10);
      c.fillStyle = '#c9a070'; c.fillRect((x as number), 3, 1, 2);
    });
    c.fillStyle = '#3a2410'; c.fillRect(0, 8, 10, 1);
  });
}

function makeGate(scene: Phaser.Scene) {
  // Қақпа — арка с орнаментом
  canvasTex(scene, 'gate', 30, 46, (c) => {
    c.fillStyle = '#1a0e08'; c.fillRect(0, 8, 6, 38); c.fillRect(24, 8, 6, 38);
    c.fillStyle = '#7a4a24'; c.fillRect(1, 9, 4, 37); c.fillRect(25, 9, 4, 37);
    c.fillStyle = '#a8703a'; c.fillRect(1, 9, 1, 37); c.fillRect(25, 9, 1, 37);
    c.fillStyle = '#1a0e08'; c.fillRect(0, 2, 30, 8);
    c.fillStyle = '#8e1b25'; c.fillRect(1, 3, 28, 6);
    c.fillStyle = '#f2c14e';
    for (let x = 3; x < 28; x += 4) { c.fillRect(x, 5, 2, 2); }
    c.fillRect(13, 0, 4, 3); c.fillRect(14, -1, 2, 1);
    c.fillRect(1, 9, 28, 1);
  });
  canvasTex(scene, 'portal', 18, 36, (c) => {
    const g = c.createRadialGradient(9, 18, 1, 9, 18, 18);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ffe08a'); g.addColorStop(0.7, '#4aa8ff'); g.addColorStop(1, 'rgba(40,60,200,0)');
    c.fillStyle = g; c.beginPath(); c.ellipse(9, 18, 9, 18, 0, 0, Math.PI * 2); c.fill();
  });
  canvasTex(scene, 'barrier', 18, 36, (c) => {
    c.fillStyle = 'rgba(160,30,90,0.55)'; c.fillRect(0, 0, 18, 36);
    c.fillStyle = 'rgba(255,90,170,0.6)';
    for (let y = 0; y < 36; y += 4) c.fillRect(0, y, 18, 1);
  });
}

function makeOverlays(scene: Phaser.Scene) {
  canvasTex(scene, 'sunlight', GAME_W, GAME_H, (c) => {
    const g = c.createRadialGradient(GAME_W * 0.85, -40, 10, GAME_W * 0.85, -40, GAME_W * 0.9);
    g.addColorStop(0, 'rgba(255,190,110,0.55)'); g.addColorStop(1, 'rgba(255,120,60,0)');
    c.fillStyle = g; c.fillRect(0, 0, GAME_W, GAME_H);
    c.globalAlpha = 0.07; c.fillStyle = '#ffe0b0';
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      const x = GAME_W * (0.55 + i * 0.12);
      c.moveTo(x, 0); c.lineTo(x + 26, 0); c.lineTo(x - 120, GAME_H); c.lineTo(x - 170, GAME_H); c.fill();
    }
  });
  canvasTex(scene, 'vignette', GAME_W, GAME_H, (c) => {
    const g = c.createRadialGradient(GAME_W / 2, GAME_H / 2, GAME_H * 0.35, GAME_W / 2, GAME_H / 2, GAME_W * 0.62);
    g.addColorStop(0, 'rgba(10,4,20,0)'); g.addColorStop(1, 'rgba(10,4,20,0.7)');
    c.fillStyle = g; c.fillRect(0, 0, GAME_W, GAME_H);
  });
}

/** Пол комнаты: трава, тюльпаны, тропинки, скалы ущелья по краям */
// Пол поля боя — в battlefield.ts
export { makeFloor } from './battlefield';
