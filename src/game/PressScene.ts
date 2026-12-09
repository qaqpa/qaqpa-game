// Мини-квест «Газет» (глава «Әлихан Бөкейхан»): развезти номер газеты «Қазақ» по пяти аулам.
// Без врагов и таймера. Подошёл к юрте — газета доставлена. Над следующей юртой прыгает маркер,
// поэтому квест проходится и одной головой.
import Phaser from 'phaser';
import { GAME_H, GAME_W } from '../config';
import { input } from '../input/InputManager';
import { t } from '../i18n';
import { sfx } from '../audio/sfx';
import { hud } from '../ui/hud';
import { Hero } from './hero';
import { applyGameSpeed } from './speed';
import { canvasTex, makeFloor } from './textures';
import { makeActorTextures } from './actorTextures';

const FIELD = { x0: 16, y0: 44, x1: GAME_W - 16, y1: GAME_H - 16 };
const AULS: [number, number][] = [[120, 80], [250, 210], [330, 92], [420, 170], [170, 160]];
const REACH = 22; // насколько близко подойти к юрте
const START = { x: 40, y: GAME_H / 2 };

interface Aul {
  yurt: Phaser.GameObjects.Image;
  done: boolean;
}

/** Юрта (киіз үй) 28×24 и свёрнутая газета 8×6 */
function makePressTextures(scene: Phaser.Scene) {
  if (scene.textures.exists('yurt')) return;
  canvasTex(scene, 'yurt', 28, 24, (c) => {
    const px = (col: string, x: number, y: number, w = 1, h = 1) => {
      c.fillStyle = col;
      c.fillRect(x, y, w, h);
    };
    // купол
    for (let y = 0; y < 9; y++) {
      const half = Math.round(4 + (y / 8) * 9);
      px('#2a1a10', 14 - half - 1, 2 + y, half * 2 + 2, 1);
      px(y < 3 ? '#f4ecd8' : '#e2d6b8', 14 - half, 2 + y, half * 2, 1);
      px('#c8b890', 14 + half - 3, 2 + y, 3, 1);
    }
    px('#7a4a20', 11, 1, 6, 2); // шаңырақ
    px('#2a1a10', 10, 0, 8, 1);
    // стены
    px('#2a1a10', 0, 11, 28, 11);
    px('#e8dcc0', 1, 11, 26, 10);
    px('#cdbf9c', 20, 11, 7, 10);
    // орнаментальная полоса (бау)
    px('#b8342c', 1, 12, 26, 2);
    for (let x = 2; x < 26; x += 4) px('#f2c14e', x, 12, 2, 1);
    // дверь
    px('#2a1a10', 11, 14, 7, 8);
    px('#a0522d', 12, 15, 5, 7);
    px('#f2c14e', 14, 17, 1, 1);
    px('#1a1008', 0, 22, 28, 2);
  });
  canvasTex(scene, 'paper', 9, 7, (c) => {
    c.fillStyle = '#2a1a10';
    c.fillRect(0, 0, 9, 7);
    c.fillStyle = '#f4ecd8';
    c.fillRect(1, 1, 7, 5);
    c.fillStyle = '#5a5a66';
    c.fillRect(2, 2, 5, 1);
    c.fillRect(2, 4, 4, 1);
  });
}

export class PressScene extends Phaser.Scene {
  private hero!: Hero;
  private auls: Aul[] = [];
  private marker!: Phaser.GameObjects.Image;
  private delivered = 0;
  private resolve: (() => void) | null = null;
  private done = false;
  private readyResolve!: () => void;
  readonly ready = new Promise<void>((r) => (this.readyResolve = r));

  constructor() {
    super({ key: 'press', active: true });
  }

  create() {
    makeActorTextures(this);
    makePressTextures(this);
    makeFloor(this, 'floor-press', 31);
    this.add.image(0, 0, 'floor-press').setOrigin(0).setDepth(-1000);
    this.physics.world.setBounds(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0);
    this.auls = AULS.map(([x, y]) => {
      this.add.image(x, y + 10, 'shadow').setScale(2.4, 1.4).setDepth(y - 1);
      return { yurt: this.add.image(x, y, 'yurt').setOrigin(0.5, 0.85).setDepth(y), done: false };
    });
    this.marker = this.add.image(0, 0, 'paper').setDepth(9000).setScale(1.2);
    this.tweens.add({ targets: this.marker, y: '-=4', duration: 450, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.hero = new Hero(this, START.x, START.y, 'player');
    this.add.image(0, 0, 'sunlight').setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(9600).setAlpha(0.8);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(9700);
    this.scene.sleep();
    this.readyResolve();
  }

  run(): Promise<void> {
    input.flush();
    applyGameSpeed(this);
    this.done = false;
    this.delivered = 0;
    for (const a of this.auls) {
      a.done = false;
      a.yurt.clearTint();
    }
    this.hero.place(START.x, START.y);
    hud.show(true);
    hud.setHp(0, 0);
    hud.setBoss(null);
    hud.setRukh(0);
    hud.setHint(t('press_hint'));
    this.updateCounter();
    this.placeMarker();
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(500);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  private updateCounter() {
    hud.setRoom(`📰 ${t('papers')} ${this.delivered}/${this.auls.length}`);
  }

  /** Маркер над ближайшей юртой, куда газета ещё не доставлена */
  private placeMarker() {
    const hx = this.hero.sprite.x, hy = this.hero.sprite.y;
    let best: Aul | null = null, bd = Infinity;
    for (const a of this.auls) {
      if (a.done) continue;
      const d = Math.hypot(a.yurt.x - hx, a.yurt.y - hy);
      if (d < bd) (bd = d), (best = a);
    }
    this.marker.setVisible(!!best);
    if (best) this.marker.setPosition(best.yurt.x, best.yurt.y - 28);
  }

  update() {
    if (!this.resolve) return;
    this.hero.update(this.done ? 0 : 1);
    if (this.done) return;
    const hx = this.hero.sprite.x, hy = this.hero.sprite.y;
    for (const a of this.auls) {
      if (a.done || Math.hypot(a.yurt.x - hx, a.yurt.y - 4 - hy) > REACH) continue;
      this.deliver(a);
    }
  }

  private deliver(a: Aul) {
    a.done = true;
    this.delivered++;
    sfx.correct();
    this.updateCounter();
    a.yurt.setTint(0xfff2c0);
    this.tweens.add({ targets: a.yurt, scaleY: { from: 1.15, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    // газета «влетает» в юрту
    const p = this.add.image(this.hero.sprite.x, this.hero.sprite.y - 10, 'paper').setDepth(9001);
    this.tweens.add({ targets: p, x: a.yurt.x, y: a.yurt.y - 6, scale: 0.4, duration: 400, ease: 'Quad.in', onComplete: () => p.destroy() });
    this.placeMarker();
    if (this.delivered < this.auls.length) return;
    this.done = true;
    hud.toast(t('press_done'));
    sfx.gate();
    this.time.delayedCall(1600, () => {
      this.cameras.main.fadeOut(600, 10, 4, 20);
      this.time.delayedCall(650, () => {
        hud.show(false);
        const r = this.resolve;
        this.resolve = null;
        r?.();
      });
    });
  }
}
