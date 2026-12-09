// Лобби «Зал славы»: коридор с нишами, в нишах статуи исторических личностей по хронологии.
// Подходишь к статуе → карточка → вход в главу. Слева — выход в меню.
import Phaser from 'phaser';
import { FACE, GAME_H, GAME_W } from '../config';
import { input } from '../input/InputManager';
import { progress } from '../save/state';
import { statues } from '../content';
import { L, t } from '../i18n';
import { sfx } from '../audio/sfx';
import { statueCard } from '../ui/statueCard';
import { Hero } from './hero';
import { applyGameSpeed } from './speed';
import { makeActorTextures } from './actorTextures';
import { HALL, hallWidth, makeHallBackground, makeStatue, makeTorch, statueX } from './hallTextures';

const NEAR_X = 30; // насколько близко подойти к статуе
const NEAR_Y = 182; // и не дальше этой линии пола
const EXIT_X = 44;

export class HallScene extends Phaser.Scene {
  private hero!: Hero;
  private labels: Phaser.GameObjects.Text[] = [];
  private nearIdx = -1;
  private standMs = 0;
  private resolve: ((choice: string) => void) | null = null;
  private lastX = 96;
  private readyResolve!: () => void;
  readonly ready = new Promise<void>((r) => (this.readyResolve = r));

  constructor() {
    super({ key: 'hall', active: true });
  }

  create() {
    makeActorTextures(this);
    makeTorch(this);
    const W = hallWidth(statues.length);
    makeHallBackground(this, 'hall-bg', statues.length);
    this.add.image(0, 0, 'hall-bg').setOrigin(0).setDepth(-1000);

    this.anims.create({ key: 'torch', frames: [{ key: 'torch0' }, { key: 'torch1' }], frameRate: 6, repeat: -1 });
    statues.forEach((s, i) => {
      const x = statueX(i);
      makeStatue(this, `statue-${s.id}`, s.figure);
      const img = this.add.image(x, HALL.wallBottom - 6, `statue-${s.id}`).setOrigin(0.5, 1).setDepth(-500);
      if (!s.chapter) img.setTint(0x6a6a80);
      // факелы между нишами
      const tx = x + HALL.step / 2;
      if (i < statues.length - 1) {
        this.add.sprite(tx, 70, 'torch0').play('torch').setDepth(-400);
        this.add.image(tx, 68, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a40).setAlpha(0.35).setScale(2.4).setDepth(-399);
      }
    });

    // выход в меню (слева)
    this.add.image(EXIT_X - 14, 168, 'gate').setDepth(150);
    this.add.image(EXIT_X - 14, 172, 'portal').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7).setDepth(149);

    this.physics.world.setBounds(18, HALL.wallBottom + 14, W - 36, HALL.floorBottom - HALL.wallBottom - 20);
    this.hero = new Hero(this, this.lastX, 200, 'player');
    this.cameras.main.setBounds(0, 0, W, GAME_H);
    this.cameras.main.startFollow(this.hero.sprite, true, 0.12, 0.12);
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(9700);

    this.scene.sleep();
    this.readyResolve();
  }

  /** Войти в зал. Promise вернёт id главы или 'menu' */
  enter(): Promise<string> {
    input.flush();
    applyGameSpeed(this);
    this.buildLabels();
    this.hero.place(this.lastX, 200);
    this.nearIdx = -1;
    this.standMs = 0;
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(500);
    statueCard.showBanner(true, input.faceActive ? t('hall_hint_face') : t('hall_hint_kb'));
    return new Promise((resolve) => (this.resolve = resolve));
  }

  /** Подписи на табличках (на текущем языке) */
  private buildLabels() {
    this.labels.forEach((l) => l.destroy());
    this.labels = statues.map((s, i) =>
      this.add
        .text(statueX(i), HALL.wallBottom - 1, L(s.name), { fontFamily: 'Rubik', fontSize: '8px', fontStyle: 'bold', color: '#ffd27a', stroke: '#1a1b22', strokeThickness: 2 })
        .setOrigin(0.5)
        .setDepth(-300),
    );
    this.labels.push(
      this.add.text(4, 146, t('hall_exit'), { fontFamily: 'Rubik', fontSize: '8px', fontStyle: 'bold', color: '#9ad0ff', stroke: '#0a0a10', strokeThickness: 2 }).setOrigin(0, 0.5).setDepth(200),
    );
  }

  private finish(choice: string) {
    const r = this.resolve;
    if (!r) return;
    this.resolve = null;
    this.lastX = Math.max(96, this.hero.sprite.x);
    this.hero.sprite.setVelocity(0);
    statueCard.hide();
    statueCard.showBanner(false);
    sfx.whoosh();
    this.cameras.main.flash(250, 200, 230, 255);
    this.cameras.main.fadeOut(450, 10, 4, 20);
    this.time.delayedCall(500, () => r(choice));
  }

  update(_t: number, deltaMs: number) {
    if (!this.resolve) {
      this.hero.sprite.setVelocity(0);
      return;
    }
    if (input.consumePause()) return this.finish('menu');

    // клик мышью по статуе — герой идёт к ней сам
    if (input.consumeCanvasClick()) {
      const rect = this.game.canvas.getBoundingClientRect();
      const wx = this.cameras.main.scrollX + ((input.mouse.x - rect.left) / rect.width) * GAME_W;
      const wy = ((input.mouse.y - rect.top) / rect.height) * GAME_H;
      const i = statues.findIndex((_s, k) => Math.abs(statueX(k) - wx) < 30);
      if (i >= 0 && wy < HALL.wallBottom + 10) this.hero.walkTarget = { x: statueX(i), y: 168 };
    }

    const mv = this.hero.update();
    const hx = this.hero.sprite.x, hy = this.hero.sprite.y;
    if (hx < EXIT_X) return this.finish('menu');

    // ближайшая статуя
    let idx = -1;
    statues.forEach((_s, i) => {
      if (Math.abs(statueX(i) - hx) < NEAR_X && hy < NEAR_Y) idx = i;
    });
    if (idx !== this.nearIdx) {
      this.nearIdx = idx;
      this.standMs = 0;
      if (idx >= 0) sfx.ui();
    }
    if (idx < 0) {
      statueCard.hide();
      return;
    }
    const s = statues[idx];
    const chapter = s.chapter;
    statueCard.show(s, chapter ? progress.chaptersDone[chapter]?.stars ?? 0 : 0, () => chapter && this.finish(chapter));
    if (!chapter) {
      input.consumeConfirm();
      return;
    }
    if (input.consumeConfirm()) return this.finish(chapter);
    // режим камеры: стой перед статуей — кольцо заполняется
    const still = Math.hypot(mv.x, mv.y) < 0.15;
    if (input.faceActive && still) {
      this.standMs += deltaMs;
      const p = this.standMs / (FACE.dwellMs * 1.3);
      statueCard.setProgress(p);
      if (p >= 1) this.finish(chapter);
    } else {
      this.standMs = 0;
      statueCard.setProgress(0);
    }
  }
}
