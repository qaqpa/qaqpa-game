// Поединок с Шарышем (глава «Абылай»). Атака по кнопке — Сабалақ кричит «АБЫЛАЙ!».
// Шарыш заранее предупреждает удары («!» и красный круг), после рывка открыт для атаки.
import Phaser from 'phaser';
import { DUEL, GAME_H, GAME_W, RUKH } from '../config';
import { input } from '../input/InputManager';
import { t } from '../i18n';
import { sfx } from '../audio/sfx';
import { speak } from '../audio/voice';
import { hud } from '../ui/hud';
import { Hero } from './hero';
import { applyGameSpeed } from './speed';
import { makeFloor } from './textures';
import { makeActorTextures } from './actorTextures';

type State = 'approach' | 'windup' | 'charge' | 'recover' | 'sweepWindup' | 'down';

export class DuelScene extends Phaser.Scene {
  private hero!: Hero;
  private foe!: Phaser.GameObjects.Sprite;
  private foeShadow!: Phaser.GameObjects.Image;
  private spear!: Phaser.GameObjects.Image;
  private alert!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Image;
  private sparks!: Phaser.GameObjects.Particles.ParticleEmitter;

  private state: State = 'approach';
  private stateT = 0;
  private chargeDir = { x: 0, y: 0 };
  private foeHp = DUEL.sharyshHp;
  private hp = DUEL.playerHp;
  private maxHp = DUEL.playerHp;
  private rukh = 0;
  private attackCd = 0;
  private autoT = 0;
  private lungeT = 0;
  private invuln = 0;
  private shouts = 0;
  private dead = false;
  private foeName = '';
  private resolve: (() => void) | null = null;
  private readyResolve!: () => void;
  readonly ready = new Promise<void>((r) => (this.readyResolve = r));

  constructor() {
    super({ key: 'duel', active: true });
  }

  create() {
    makeActorTextures(this);
    makeFloor(this, 'floor-duel', 91);
    this.add.image(0, 0, 'floor-duel').setOrigin(0).setDepth(-1000);
    this.anims.create({ key: 'sharysh-walk', frames: [{ key: 'sharysh0' }, { key: 'sharysh1' }], frameRate: 5, repeat: -1 });
    // зрители-войска по краям
    for (let i = 0; i < 9; i++) {
      this.add.image(20, 60 + i * 22, 'spearman0').setAlpha(0.55).setTint(0x8a8aa0).setDepth(-700);
      this.add.image(GAME_W - 20, 60 + i * 22, 'spearman0').setAlpha(0.55).setTint(0x8a8aa0).setFlipX(true).setDepth(-700);
    }
    this.physics.world.setBounds(40, 44, GAME_W - 80, GAME_H - 60);
    this.hero = new Hero(this, 120, GAME_H / 2, 'sabalaq');
    this.foeShadow = this.add.image(0, 0, 'shadow').setScale(2.2, 1.6);
    this.foe = this.add.sprite(GAME_W - 120, GAME_H / 2, 'sharysh0').setScale(1.8);
    this.spear = this.add.image(0, 0, 'spear').setOrigin(0.15, 0.5).setScale(1.3);
    this.alert = this.add.image(0, 0, 'alert').setScale(1.5).setVisible(false);
    this.ring = this.add.image(0, 0, 'ring').setVisible(false);
    this.sparks = this.add.particles(0, 0, 'px', {
      speed: { min: 30, max: 120 }, lifespan: { min: 250, max: 600 }, scale: { start: 1, end: 0 }, blendMode: 'ADD', emitting: false,
    });
    this.sparks.setDepth(9000);
    this.add.image(0, 0, 'sunlight').setOrigin(0).setBlendMode(Phaser.BlendModes.ADD).setDepth(9600).setAlpha(0.8);
    this.add.image(0, 0, 'vignette').setOrigin(0).setDepth(9700);
    this.scene.sleep();
    this.readyResolve();
  }

  /** Начать поединок. foeName — имя Шарыша на текущем языке, rukh — бонус к урону и сердцам */
  run(rukh: number, foeName: string): Promise<void> {
    this.rukh = Math.max(0, rukh);
    this.foeName = foeName;
    this.start();
    return new Promise((resolve) => (this.resolve = resolve));
  }

  private start() {
    input.flush();
    applyGameSpeed(this);
    this.maxHp = DUEL.playerHp + Math.floor(this.rukh / 2) * RUKH.heartsPerTwoPoints;
    this.hp = this.maxHp;
    this.foeHp = DUEL.sharyshHp;
    this.dead = false;
    this.invuln = 0;
    this.attackCd = 0;
    this.shouts = 0;
    this.hero.place(120, GAME_H / 2);
    this.foe.setPosition(GAME_W - 120, GAME_H / 2).setAlpha(1).setAngle(0).clearTint().setScale(1.8);
    this.setState('approach');
    hud.show(true);
    hud.setHp(this.hp, this.maxHp);
    hud.setRukh(this.rukh);
    hud.setRoom('');
    hud.setBoss(this.foeName, 1);
    hud.setHint(input.faceActive ? t('duel_hint_face') : t('duel_hint_kb'));
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(500);
  }

  private setState(s: State) {
    this.state = s;
    this.stateT = 0;
    this.alert.setVisible(s === 'windup' || s === 'sweepWindup');
    this.ring.setVisible(s === 'sweepWindup');
    if (s !== 'windup' && s !== 'sweepWindup') this.foe.clearTint();
  }

  update(_t: number, deltaMs: number) {
    if (!this.resolve) return;
    const dt = Math.min(0.05, deltaMs / 1000);
    const hs = this.hero.sprite;
    this.syncFoe();
    if (this.dead || this.state === 'down') {
      hs.setVelocity(0);
      this.hero.animate({ x: 0, y: 0 });
      return;
    }
    this.invuln = Math.max(0, this.invuln - dt);
    this.attackCd -= dt;
    hs.setAlpha(this.invuln > 0 ? (Math.floor(this.invuln * 14) % 2 ? 0.35 : 1) : 1);

    // атака: кнопка / жест «открыть рот»; в режиме камеры ещё и авто-удар рядом с Шарышем
    const dist = Phaser.Math.Distance.Between(hs.x, hs.y, this.foe.x, this.foe.y);
    let attack = input.consumeAttack();
    if (input.autoCombat && dist < DUEL.attackRange) {
      this.autoT -= dt;
      if (this.autoT <= 0) attack = true;
    }
    if (attack && this.attackCd <= 0) this.attack(dist);

    if (this.lungeT > 0) {
      this.lungeT -= dt;
      this.hero.sync();
    } else {
      this.hero.update();
    }
    this.updateFoe(dt);
  }

  private attack(dist: number) {
    this.attackCd = DUEL.attackCooldown;
    this.autoT = DUEL.autoAttackEvery;
    const hs = this.hero.sprite;
    const ang = Phaser.Math.Angle.Between(hs.x, hs.y, this.foe.x, this.foe.y);
    // выпад к Шарышу
    this.lungeT = 0.12;
    hs.setVelocity(Math.cos(ang) * (DUEL.lungeDist / 0.12), Math.sin(ang) * (DUEL.lungeDist / 0.12));
    hs.setFlipX(Math.cos(ang) < 0);
    this.shouts++;
    hud.shout(t('shout'));
    sfx.shout();
    if (this.shouts % 3 === 1) void speak('aby_shout', t('shout'), 'sabalaq');
    if (dist > DUEL.attackRange + DUEL.lungeDist) {
      sfx.dash();
      return;
    }
    const open = this.state === 'recover';
    const dmg = (open ? 2 : 1) * (1 + this.rukh * RUKH.damagePerPoint);
    this.foeHp -= dmg;
    sfx.hit();
    this.foe.setTintFill(0xffffff);
    this.time.delayedCall(80, () => this.foe.clearTint());
    this.sparks.explode(open ? 18 : 10, this.foe.x, this.foe.y);
    this.cameras.main.shake(100, open ? 0.008 : 0.004);
    this.foe.x += Math.cos(ang) * 8;
    this.foe.y += Math.sin(ang) * 8;
    hud.setBoss(this.foeName, this.foeHp / DUEL.sharyshHp);
    if (this.foeHp <= 0) this.victory();
    else if (this.state === 'approach' && Math.random() < 0.35) this.setState('sweepWindup');
  }

  private updateFoe(dt: number) {
    const f = this.foe, hs = this.hero.sprite;
    this.stateT += dt;
    const ang = Phaser.Math.Angle.Between(f.x, f.y, hs.x, hs.y);
    const dist = Phaser.Math.Distance.Between(f.x, f.y, hs.x, hs.y);
    const angry = this.foeHp < DUEL.sharyshHp / 2;
    const k = angry ? 0.75 : 1; // во второй половине боя быстрее
    let moving = false;

    switch (this.state) {
      case 'approach': {
        if (dist > 30) {
          f.x += Math.cos(ang) * DUEL.approachSpeed * (angry ? 1.3 : 1) * dt;
          f.y += Math.sin(ang) * DUEL.approachSpeed * (angry ? 1.3 : 1) * dt;
          moving = true;
        }
        if (dist < DUEL.sweepRadius && this.stateT > 0.6) this.setState('sweepWindup');
        else if (this.stateT > 1.8 * k) {
          this.chargeDir = { x: Math.cos(ang), y: Math.sin(ang) };
          this.setState('windup');
          sfx.enemyShot();
        }
        break;
      }
      case 'windup':
        f.setTint(Math.floor(this.stateT * 12) % 2 ? 0xff6060 : 0xffffff);
        if (this.stateT > DUEL.windupTime * k) {
          this.setState('charge');
          sfx.dash();
        }
        break;
      case 'charge':
        f.x += this.chargeDir.x * DUEL.chargeSpeed * dt;
        f.y += this.chargeDir.y * DUEL.chargeSpeed * dt;
        moving = true;
        if (dist < 16) this.hurtPlayer(f.x, f.y);
        if (this.stateT > DUEL.chargeTime) this.setState('recover');
        break;
      case 'sweepWindup':
        f.setTint(Math.floor(this.stateT * 12) % 2 ? 0xff6060 : 0xffffff);
        this.ring.setScale(0.6 + Math.min(1, this.stateT / (0.55 * k)) * 0.4);
        if (this.stateT > 0.55 * k) {
          this.sparks.explode(14, f.x, f.y + 8);
          this.cameras.main.shake(80, 0.004);
          sfx.impact();
          if (dist < DUEL.sweepRadius) this.hurtPlayer(f.x, f.y);
          this.setState('recover');
          this.stateT = DUEL.recoverTime * 0.4; // после удара по кругу пауза короче
        }
        break;
      case 'recover':
        f.setAlpha(0.85 + Math.sin(this.stateT * 20) * 0.15);
        if (this.stateT > DUEL.recoverTime * k) {
          f.setAlpha(1);
          this.setState('approach');
        }
        break;
    }
    f.x = Phaser.Math.Clamp(f.x, 50, GAME_W - 50);
    f.y = Phaser.Math.Clamp(f.y, 56, GAME_H - 24);
    if (moving) f.anims.play('sharysh-walk', true);
    else f.anims.stop();
    f.setFlipX(hs.x < f.x);
  }

  private syncFoe() {
    const f = this.foe, hs = this.hero.sprite;
    f.setDepth(f.y);
    this.foeShadow.setPosition(f.x, f.y + 15).setDepth(f.y - 1);
    const a = this.state === 'charge' ? Math.atan2(this.chargeDir.y, this.chargeDir.x) : Phaser.Math.Angle.Between(f.x, f.y, hs.x, hs.y);
    this.spear.setPosition(f.x + Math.cos(a) * 6, f.y + 4 + Math.sin(a) * 4).setRotation(a).setDepth(f.y + 1).setVisible(this.state !== 'down');
    this.alert.setPosition(f.x, f.y - 26).setDepth(9500);
    this.ring.setPosition(f.x, f.y + 10).setDepth(f.y - 2);
  }

  private hurtPlayer(fx: number, fy: number) {
    if (this.invuln > 0 || this.dead) return;
    this.hp--;
    this.invuln = 1;
    hud.setHp(this.hp, this.maxHp);
    sfx.hurt();
    this.cameras.main.shake(160, 0.008);
    this.cameras.main.flash(120, 255, 40, 60);
    const hs = this.hero.sprite;
    const ang = Phaser.Math.Angle.Between(fx, fy, hs.x, hs.y);
    hs.setVelocity(Math.cos(ang) * 200, Math.sin(ang) * 200);
    this.lungeT = 0.15;
    if (this.hp <= 0) {
      this.dead = true;
      hs.setVelocity(0).setTint(0x402040);
      hud.showDeath(() => this.start());
    }
  }

  private victory() {
    this.setState('down');
    hud.setBoss(null);
    sfx.bossRoar();
    this.cameras.main.flash(500, 255, 240, 200);
    this.cameras.main.shake(500, 0.012);
    this.sparks.explode(50, this.foe.x, this.foe.y);
    this.tweens.add({ targets: this.foe, angle: this.foe.flipX ? -90 : 90, alpha: 0.4, duration: 700, ease: 'Quad.easeIn' });
    this.time.delayedCall(2000, () => {
      this.cameras.main.fadeOut(600, 255, 245, 220);
      this.time.delayedCall(650, () => {
        hud.show(false);
        const r = this.resolve;
        this.resolve = null;
        r?.();
      });
    });
  }
}
