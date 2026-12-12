// Персонажи 24×24 (крупнее и детальнее прежних 16×16): лицо с глазами и бровями,
// головной убор, халат со светом слева и тенью справа, пояс, руки, 3 кадра ходьбы.
// Один параметрический рисовальщик на всех: сарбаз, Сабалақ, воины эпохи, Шарыш.
import Phaser from 'phaser';
import { canvasTex } from './textures';

type Ctx = CanvasRenderingContext2D;
const px = (c: Ctx, col: string, x: number, y: number, w = 1, h = 1) => {
  c.fillStyle = col;
  c.fillRect(x, y, w, h);
};

/** Размер кадра персонажа. Ноги внизу (y 21–23), центр по x = 12 */
export const SPRITE = 24;
/** Смещение тени и физического тела от центра спрайта к ногам */
export const FEET_Y = 11;

export interface Look {
  skin: string;
  skinD: string;
  hair: string;
  head: 'kalpak' | 'helmet' | 'shaggy' | 'short';
  hat?: string; // цвет шапки / шлема
  hatD?: string;
  hatTrim?: string;
  tassel?: string; // кисть на шлеме
  robe: string;
  robeL: string;
  robeD: string;
  trim: string;
  belt: string;
  pants: string;
  boots: string;
  beard?: boolean;
  armor?: boolean; // нагрудник поверх халата
  rags?: boolean; // заплаты
  weapon?: 'spear' | 'bow';
  broad?: boolean; // широкие плечи (Шарыш)
}

const K = '#140c14';

function head(c: Ctx, l: Look) {
  // лицо
  px(c, K, 8, 4, 8, 1);
  px(c, K, 7, 5, 1, 1); px(c, K, 16, 5, 1, 1);
  px(c, K, 6, 6, 1, 6); px(c, K, 17, 6, 1, 6);
  px(c, K, 7, 12, 1, 1); px(c, K, 16, 12, 1, 1);
  px(c, K, 8, 13, 8, 1);
  px(c, l.skin, 8, 5, 8, 8);
  px(c, l.skin, 7, 6, 10, 6);
  px(c, l.skinD, 15, 6, 2, 6); // тень справа
  px(c, l.skinD, 8, 12, 8, 1);
  // уши
  px(c, l.skinD, 6, 8, 1, 2); px(c, l.skinD, 17, 8, 1, 2);
  // брови и глаза
  px(c, l.hair, 8, 7, 3, 1); px(c, l.hair, 13, 7, 3, 1);
  px(c, K, 9, 8, 2, 2); px(c, K, 13, 8, 2, 2);
  px(c, '#ffffff', 9, 8, 1, 1); px(c, '#ffffff', 13, 8, 1, 1);
  px(c, l.skinD, 12, 10, 1, 1); // нос
  px(c, 'rgba(230,110,110,0.55)', 8, 10, 1, 1); px(c, 'rgba(230,110,110,0.55)', 15, 10, 1, 1);
  px(c, '#7a3a2e', 11, 11, 2, 1); // рот
  if (l.beard) {
    px(c, l.hair, 9, 11, 2, 1); px(c, l.hair, 13, 11, 2, 1);
    px(c, l.hair, 8, 12, 8, 2); px(c, l.hair, 10, 14, 4, 1);
    px(c, '#7a3a2e', 11, 11, 2, 1);
  }
  // головной убор / волосы
  if (l.head === 'kalpak') {
    // белый войлочный калпак с отворотом
    const w = l.hat!, d = l.hatD!;
    px(c, K, 10, 0, 4, 1);
    px(c, K, 9, 1, 1, 1); px(c, K, 14, 1, 1, 1); px(c, w, 10, 1, 4, 1);
    px(c, K, 8, 2, 1, 2); px(c, K, 15, 2, 1, 2); px(c, w, 9, 2, 6, 2); px(c, d, 13, 2, 2, 2);
    px(c, K, 6, 4, 12, 1);
    px(c, K, 5, 5, 1, 2); px(c, K, 18, 5, 1, 2);
    px(c, l.hatTrim!, 6, 5, 12, 2); // отворот
    px(c, '#f2c14e', 7, 5, 1, 1); px(c, '#f2c14e', 11, 5, 2, 1); px(c, '#f2c14e', 16, 5, 1, 1);
    px(c, K, 6, 7, 1, 1); px(c, K, 17, 7, 1, 1);
  } else if (l.head === 'helmet') {
    // островерхий шлем с кистью и бармицей
    const s = l.hat!, d = l.hatD!;
    px(c, l.tassel ?? '#c0303a', 11, 0, 2, 1);
    px(c, K, 11, 1, 2, 1);
    px(c, K, 10, 2, 1, 1); px(c, K, 13, 2, 1, 1); px(c, s, 11, 2, 2, 1);
    px(c, K, 8, 3, 2, 1); px(c, K, 14, 3, 2, 1); px(c, s, 10, 3, 2, 1); px(c, d, 12, 3, 2, 1);
    px(c, K, 7, 4, 1, 1); px(c, K, 16, 4, 1, 1); px(c, '#dfe4ee', 8, 4, 2, 1); px(c, s, 10, 4, 3, 1); px(c, d, 13, 4, 3, 1);
    px(c, K, 6, 5, 12, 1); px(c, l.hatTrim ?? '#c08a3a', 7, 5, 10, 1);
    px(c, K, 6, 6, 12, 1);
    // бармица по бокам лица
    px(c, d, 5, 6, 2, 6); px(c, d, 17, 6, 2, 6);
    px(c, K, 4, 6, 1, 6); px(c, K, 19, 6, 1, 6);
    for (let y = 7; y < 12; y += 2) px(c, s, 5, y, 1, 1), px(c, s, 18, y, 1, 1);
  } else if (l.head === 'shaggy') {
    // лохматые волосы Сабалақа — пряди во все стороны
    const h = l.hair;
    for (const [x, y] of [[7, 1], [10, 0], [13, 0], [16, 1], [5, 3], [18, 3]]) px(c, h, x, y, 2, 2);
    px(c, h, 6, 2, 12, 4);
    px(c, h, 5, 4, 2, 6); px(c, h, 17, 4, 2, 6);
    px(c, h, 7, 6, 2, 1); px(c, h, 10, 6, 1, 1); px(c, h, 13, 6, 2, 1); px(c, h, 16, 6, 1, 1);
    px(c, '#5a4a52', 9, 3, 3, 1); px(c, '#5a4a52', 13, 2, 2, 1);
    px(c, K, 4, 4, 1, 5); px(c, K, 19, 4, 1, 5);
  } else {
    px(c, l.hair, 7, 4, 10, 2);
    px(c, l.hair, 6, 5, 1, 3); px(c, l.hair, 17, 5, 1, 3);
    px(c, K, 7, 3, 10, 1);
  }
}

function body(c: Ctx, l: Look, frame: number) {
  const sh = l.broad ? 1 : 0;
  // плечи и халат
  px(c, K, 5 - sh, 14, 14 + sh * 2, 1);
  px(c, K, 4 - sh, 15, 1, 6); px(c, K, 19 + sh, 15, 1, 6);
  px(c, l.robe, 5 - sh, 15, 14 + sh * 2, 6);
  px(c, l.robeL, 5 - sh, 15, 2, 6); // свет слева
  px(c, l.robeD, 17 + sh, 15, 2, 6); // тень справа
  // ворот и борт с отделкой
  px(c, l.skinD, 11, 15, 2, 1);
  px(c, l.trim, 10, 15, 1, 1); px(c, l.trim, 13, 15, 1, 1);
  px(c, l.trim, 11, 16, 1, 5); px(c, l.robeD, 12, 16, 1, 5);
  if (l.armor) {
    px(c, '#6a7080', 7, 15, 10, 3);
    px(c, '#9aa2b4', 7, 15, 10, 1);
    for (let x = 8; x < 17; x += 2) px(c, '#4a4e5c', x, 17, 1, 1);
  }
  if (l.rags) {
    px(c, '#5a4a32', 7, 17, 2, 2); px(c, '#6a5034', 15, 16, 2, 2);
  }
  // пояс с пряжкой
  px(c, l.belt, 5 - sh, 19, 14 + sh * 2, 1);
  px(c, '#f2c14e', 11, 19, 2, 1);
  // руки
  px(c, K, 3 - sh, 15, 1, 5); px(c, K, 20 + sh, 15, 1, 5);
  px(c, l.robe, 4 - sh, 15, 1, 4); px(c, l.robeD, 19 + sh, 15, 1, 4);
  px(c, l.skin, 3 - sh, 19, 2, 2); px(c, l.skinD, 19 + sh, 19, 2, 2);
  // подол
  px(c, K, 5, 21, 14, 1);
  px(c, l.robeD, 6, 20, 12, 1);
  // ноги (3 кадра)
  const legs: [number, number][][] = [
    [[8, 0], [13, 0]],
    [[7, -1], [14, 0]],
    [[9, 0], [12, -1]],
  ];
  for (const [x, lift] of legs[frame]) {
    px(c, K, x - 1, 21 + lift, 5, 3 - lift);
    px(c, l.pants, x, 21 + lift, 3, 1);
    px(c, l.boots, x, 22 + lift, 3, 1 - lift);
    px(c, '#000000', x, 23, 3, 1);
  }
}

function weapon(c: Ctx, l: Look) {
  if (l.weapon === 'spear') {
    px(c, K, 21, 2, 3, 20);
    px(c, '#7a5230', 22, 4, 1, 18);
    px(c, '#dfe6ee', 22, 0, 1, 4); px(c, '#9aa4b4', 21, 2, 1, 2); px(c, '#9aa4b4', 23, 2, 1, 2);
    px(c, '#c0303a', 21, 4, 3, 1);
  } else if (l.weapon === 'bow') {
    px(c, K, 21, 9, 2, 1); px(c, K, 22, 10, 2, 9); px(c, K, 21, 19, 2, 1);
    px(c, '#8b5a2b', 22, 10, 1, 9);
    px(c, '#e8e0d0', 21, 10, 1, 9);
  }
}

export function drawCharacter(scene: Phaser.Scene, key: string, look: Look) {
  [0, 1, 2].forEach((f) =>
    canvasTex(scene, `${key}${f}`, SPRITE, SPRITE, (c) => {
      body(c, look, f);
      head(c, look);
      weapon(c, look);
    }),
  );
}

// ───── Внешность персонажей ─────
export const LOOKS: Record<string, Look> = {
  // сарбаз Жәңгір хана (игрок в Орбұлақе и помощник редакции у Бөкейхана)
  player: {
    skin: '#f2c29b', skinD: '#c98a6b', hair: '#2a1e2a', head: 'kalpak', hat: '#f4efe6', hatD: '#c9c1b4', hatTrim: '#1a1a28',
    robe: '#2f6fb3', robeL: '#5a94d0', robeD: '#1f4a80', trim: '#f2c14e', belt: '#c0392b', pants: '#3a2b3f', boots: '#5b3a29',
  },
  // юный Әбілмансұр — лохматый пастух в бедной одежде
  sabalaq: {
    skin: '#e8b48a', skinD: '#b8805e', hair: '#2a2028', head: 'shaggy',
    robe: '#8a6a44', robeL: '#a8865a', robeD: '#5a4428', trim: '#c9a070', belt: '#4a3a2a', pants: '#4a3a2a', boots: '#3a2618', rags: true,
  },
  // воины эпохи (джунгарское войско) — нейтрально, без карикатуры
  spearman: {
    skin: '#d8a07c', skinD: '#a8765a', hair: '#1a1214', head: 'helmet', hat: '#8a90a0', hatD: '#4a4e5c',
    robe: '#7a2a2a', robeL: '#9a4a40', robeD: '#4a1414', trim: '#c08a3a', belt: '#c08a3a', pants: '#3a2a2a', boots: '#2a1a14', armor: true, weapon: 'spear',
  },
  archer: {
    skin: '#d8a07c', skinD: '#a8765a', hair: '#1a1214', head: 'helmet', hat: '#8a90a0', hatD: '#4a4e5c',
    robe: '#3a5a4a', robeL: '#5a7a66', robeD: '#1e3428', trim: '#c08a3a', belt: '#8a6a3a', pants: '#2a2a2a', boots: '#2a1a14', weapon: 'bow',
  },
  sharysh: {
    skin: '#d8a07c', skinD: '#a8765a', hair: '#1a1214', head: 'helmet', hat: '#a0a6b6', hatD: '#5a5e6c', tassel: '#e8c040',
    robe: '#5a1e2a', robeL: '#7a3a44', robeD: '#2a0c12', trim: '#e8c040', belt: '#e8c040', pants: '#2a1a1a', boots: '#1a1010', beard: true, armor: true, broad: true,
  },
  // Шал Шежіреші — седой старец-летописец в синем шапане (NPC в Зале славы, как аксакал из катсцен)
  shal: {
    skin: '#ecc09c', skinD: '#c08a6a', hair: '#f2f0ea', head: 'kalpak', hat: '#2c4a9a', hatD: '#1c3070', hatTrim: '#f2c14e',
    robe: '#2a4a9a', robeL: '#4a6ac0', robeD: '#18306a', trim: '#f2c14e', belt: '#f2c14e', pants: '#2a2236', boots: '#4a3020', beard: true,
  },
};
