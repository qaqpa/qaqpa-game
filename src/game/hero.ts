// Персонаж игрока для простых сцен (зал, пастбище, поединок): спрайт, тень, ходьба через InputManager.
import Phaser from 'phaser';
import { PLAYER } from '../config';
import { input } from '../input/InputManager';
import { FEET_Y } from './sprites';

export class Hero {
  readonly sprite: Phaser.Physics.Arcade.Sprite;
  readonly shadow: Phaser.GameObjects.Image;
  /** Точка, к которой герой идёт сам (клик по статуе); ручное движение её отменяет */
  walkTarget: { x: number; y: number } | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, private skin: 'player' | 'sabalaq') {
    if (!scene.anims.exists(`${skin}-walk`))
      scene.anims.create({ key: `${skin}-walk`, frames: [{ key: `${skin}1` }, { key: `${skin}2` }], frameRate: 8, repeat: -1 });
    this.shadow = scene.add.image(x, y + 8, 'shadow');
    this.sprite = scene.physics.add.sprite(x, y, `${skin}0`);
    (this.sprite.body as Phaser.Physics.Arcade.Body).setSize(8, 6).setOffset(8, 17);
    this.sprite.setCollideWorldBounds(true);
  }

  /** Обычная ходьба. Возвращает вектор движения (длина ≤ 1) */
  update(speedMul = 1): { x: number; y: number } {
    let mv = input.move();
    if (mv.x || mv.y) this.walkTarget = null;
    else if (this.walkTarget) {
      const dx = this.walkTarget.x - this.sprite.x, dy = this.walkTarget.y - this.sprite.y;
      const d = Math.hypot(dx, dy);
      if (d < 3) this.walkTarget = null;
      else mv = { x: dx / d, y: dy / d };
    }
    this.sprite.setVelocity(mv.x * PLAYER.speed * speedMul, mv.y * PLAYER.speed * speedMul);
    this.animate(mv);
    return mv;
  }

  animate(mv: { x: number; y: number }) {
    const s = this.sprite;
    if (Math.hypot(mv.x, mv.y) > 0.1) {
      s.anims.play(`${this.skin}-walk`, true);
      if (Math.abs(mv.x) > 0.05) s.setFlipX(mv.x < 0);
    } else {
      s.anims.stop();
      s.setTexture(`${this.skin}0`);
    }
    this.sync();
  }

  sync() {
    this.sprite.setDepth(this.sprite.y);
    this.shadow.setPosition(this.sprite.x, this.sprite.y + FEET_Y).setDepth(this.sprite.y - 1);
  }

  place(x: number, y: number) {
    this.walkTarget = null;
    this.sprite.setPosition(x, y).setVelocity(0).setAlpha(1).setScale(1).clearTint().setAngle(0);
    this.sync();
  }
}
