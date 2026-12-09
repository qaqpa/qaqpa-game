// Мини-квест «Пастух» (глава «Абылай»): загнать верблюдов Төле би в загон.
// Без таймера и урона. Верблюды отходят от игрока и слегка тянутся к загону — так проходимо и головой.
import Phaser from 'phaser';
import { GAME_H, GAME_W, HERD } from '../config';
import { input } from '../input/InputManager';
import { t } from '../i18n';
import { sfx } from '../audio/sfx';
import { hud } from '../ui/hud';
import { Hero } from './hero';
import { applyGameSpeed } from './speed';
import { makeFloor } from './textures';
import { makeActorTextures } from './actorTextures';

const PEN = { x0: 26, y0: 70, x1: 136, y1: 200 }; // загон слева
const GAP = { y0: 112, y1: 158 }; // проход в правой стенке загона
const FIELD = { x0: 16, y0: 44, x1: GAME_W - 16, y1: GAME_H - 16 };

interface Camel {
  sprite: Phaser.GameObjects.Sprite;
  shadow: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  heading: number;
  wanderT: number;
  penned: boolean;
}

export class HerdScene extends Phaser.Scene {
  private hero!: Hero;
  private camels: Camel[] = [];
  private penned = 0;
  private resolve: (() => void) | null = null;
  private done = false;
  private readyResolve!: () => void;
  readonly ready = new Promise<void>((r) => (this.readyResolve = r));

  constructor() {
    super({ key: 'herd', active: true });
  }

  create() {
    makeActorTextures(this);
    makeFloor(this, 'floor-herd', 5);
    this.add.image(0, 0, 'floor-herd').setOrigin(0).setDepth(-1000);
    this.anims.create({ key: 'camel-walk', frames: [{ key: 'camel0' }, { key: 'camel1' }], frameRate: 4, repeat: -1 });
    this.drawPen();
    this.physics.world.setBounds(FIELD.x0, FIELD.y0, FIELD.x1 - FIELD.x0, FIELD.y1 - FIELD.y0);
    this.hero = new Hero(this, GAME_W - 60, GAME_H / 2, 'sabalaq');
    this.add.image(0, 0, 'sunlight').setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(9600).setAlpha(0.8);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(9700);
    this.scene.sleep();
    this.readyResolve();
  }

  /** Загон из жердей (қора) с проходом справа */
  private drawPen() {
    const g = this.add.graphics().setDepth(-900);
    g.fillStyle(0x6a5a30, 0.35).fillRect(PEN.x0, PEN.y0, PEN.x1 - PEN.x0, PEN.y1 - PEN.y0);
    const post = (x: number, y: number) => {
      g.fillStyle(0x2a1608).fillRect(x - 2, y - 10, 4, 12);
      g.fillStyle(0x8a5c38).fillRect(x - 1, y - 9, 2, 10);
    };
    const rail = (x0: number, y0: number, x1: number, y1: number) => {
      g.lineStyle(2, 0x2a1608).lineBetween(x0, y0 - 6, x1, y1 - 6);
      g.lineStyle(1, 0xa8703a).lineBetween(x0, y0 - 7, x1, y1 - 7);
    };
    rail(PEN.x0, PEN.y0, PEN.x1, PEN.y0);
    rail(PEN.x0, PEN.y1, PEN.x1, PEN.y1);
    rail(PEN.x0, PEN.y0, PEN.x0, PEN.y1);
    rail(PEN.x1, PEN.y0, PEN.x1, GAP.y0);
    rail(PEN.x1, GAP.y1, PEN.x1, PEN.y1);
    for (let x = PEN.x0; x <= PEN.x1; x += 22) {
      post(x, PEN.y0);
      post(x, PEN.y1);
    }
    for (let y = PEN.y0; y <= PEN.y1; y += 22) {
      post(PEN.x0, y);
      if (y < GAP.y0 || y > GAP.y1) post(PEN.x1, y);
    }
    // стрелка-подсказка у входа
    const arrow = this.add.text(PEN.x1 + 14, (GAP.y0 + GAP.y1) / 2, '◀', { fontSize: '12px', color: '#ffe08a' }).setOrigin(0.5).setResolution(4).setDepth(-800);
    this.tweens.add({ targets: arrow, x: PEN.x1 + 8, duration: 600, yoyo: true, repeat: -1 });
  }

  run(): Promise<void> {
    input.flush();
    applyGameSpeed(this);
    this.done = false;
    this.penned = 0;
    this.camels.forEach((c) => {
      c.sprite.destroy();
      c.shadow.destroy();
    });
    this.camels = [];
    const spots = [[230, 80], [300, 200], [360, 110], [420, 220], [260, 150], [400, 60], [330, 240]];
    for (let i = 0; i < HERD.camels; i++) {
      const [x, y] = spots[i % spots.length];
      const shadow = this.add.image(x, y + 9, 'shadow').setScale(1.6, 1.2);
      const sprite = this.add.sprite(x, y, 'camel0').play('camel-walk');
      this.camels.push({ sprite, shadow, vx: 0, vy: 0, heading: Math.random() * Math.PI * 2, wanderT: 0, penned: false });
    }
    this.hero.place(GAME_W - 60, GAME_H / 2);
    hud.show(true);
    hud.setHp(0, 0);
    hud.setBoss(null);
    hud.setRukh(0);
    this.updateCounter();
    hud.setHint(t('herd_hint'));
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(500);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  private updateCounter() {
    hud.setRoom(`🐫 ${t('camels')} ${this.penned}/${HERD.camels}`);
  }

  update(_t: number, deltaMs: number) {
    if (!this.resolve) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    if (!this.done) this.hero.update();
    else this.hero.update(0);
    const px = this.hero.sprite.x, py = this.hero.sprite.y;
    const gate = { x: PEN.x1, y: (GAP.y0 + GAP.y1) / 2 };

    for (const c of this.camels) {
      const s = c.sprite;
      let tx = 0, ty = 0, speed = HERD.wanderSpeed;
      if (c.penned) {
        // внутри загона — спокойно бродят
        c.wanderT -= dt;
        if (c.wanderT <= 0) {
          c.wanderT = 1.5 + Math.random() * 2;
          c.heading = Math.random() * Math.PI * 2;
        }
        tx = Math.cos(c.heading);
        ty = Math.sin(c.heading);
        speed *= 0.6;
      } else {
        const dx = s.x - px, dy = s.y - py;
        const d = Math.hypot(dx, dy) || 1;
        if (d < HERD.fleeRadius) {
          // убегают от игрока + мягкое притяжение к проходу в загон
          const gx = gate.x - s.x, gy = gate.y - s.y;
          const gd = Math.hypot(gx, gy) || 1;
          tx = dx / d + (gx / gd) * HERD.penPull;
          ty = dy / d + (gy / gd) * HERD.penPull;
          speed = HERD.fleeSpeed * (1.2 - d / HERD.fleeRadius);
        } else {
          c.wanderT -= dt;
          if (c.wanderT <= 0) {
            c.wanderT = 2 + Math.random() * 2;
            c.heading = Math.random() * Math.PI * 2;
          }
          tx = Math.cos(c.heading);
          ty = Math.sin(c.heading);
        }
      }
      const tl = Math.hypot(tx, ty) || 1;
      c.vx += ((tx / tl) * speed - c.vx) * Math.min(1, dt * 5);
      c.vy += ((ty / tl) * speed - c.vy) * Math.min(1, dt * 5);
      let nx = s.x + c.vx * dt, ny = s.y + c.vy * dt;
      if (c.penned) {
        nx = Phaser.Math.Clamp(nx, PEN.x0 + 10, PEN.x1 - 12);
        ny = Phaser.Math.Clamp(ny, PEN.y0 + 8, PEN.y1 - 8);
      } else {
        nx = Phaser.Math.Clamp(nx, FIELD.x0 + 10, FIELD.x1 - 10);
        ny = Phaser.Math.Clamp(ny, FIELD.y0 + 8, FIELD.y1 - 8);
        // жерди загона: внутрь можно только через проход
        const inside = nx > PEN.x0 && nx < PEN.x1 && ny > PEN.y0 && ny < PEN.y1;
        const viaGap = ny > GAP.y0 && ny < GAP.y1 && s.x >= PEN.x1 - 4;
        if (inside && !viaGap && !(s.x > PEN.x0 && s.x < PEN.x1 && s.y > PEN.y0 && s.y < PEN.y1)) {
          nx = s.x;
          ny = s.y;
          c.heading += Math.PI / 2;
        }
        if (nx < PEN.x1 - 14 && ny > PEN.y0 && ny < PEN.y1 && nx > PEN.x0) this.penCamel(c);
      }
      s.setPosition(nx, ny);
      const moving = Math.hypot(c.vx, c.vy) > 4;
      if (moving) {
        s.anims.play('camel-walk', true);
        if (Math.abs(c.vx) > 2) s.setFlipX(c.vx < 0);
      } else s.anims.stop();
      s.setDepth(s.y);
      c.shadow.setPosition(s.x, s.y + 9).setDepth(s.y - 1);
    }
  }

  private penCamel(c: Camel) {
    if (c.penned) return;
    c.penned = true;
    this.penned++;
    sfx.correct();
    this.updateCounter();
    this.tweens.add({ targets: c.sprite, scaleY: { from: 1.2, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    if (this.penned >= HERD.camels) {
      this.done = true;
      hud.toast(t('herd_done'));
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
}
