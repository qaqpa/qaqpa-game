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
import { HALL, hallWidth, makeHallBackground, makeLightTextures, makeStatue, makeTorch, statueX } from './hallTextures';

const BASE = import.meta.env.BASE_URL;
import { hallPlaques } from '../ui/hallPlaques';

const NEAR_X = 34; // насколько близко подойти к статуе
const NEAR_Y = 200; // и не дальше этой линии пола
const START_Y = 214;
const EXIT_X = 44;

export class HallScene extends Phaser.Scene {
  private hero!: Hero;
  private nearIdx = -1;
  private standMs = 0;
  private resolve: ((choice: string) => void) | null = null;
  private lastX = 96;
  private readyResolve!: () => void;
  readonly ready = new Promise<void>((r) => (this.readyResolve = r));

  constructor() {
    super({ key: 'hall', active: true });
  }

  /** Готовые пиксель-арты статуй (public/assets/statues/) */
  preload() {
    for (const s of statues) if (s.image) this.load.image(`statue-img-${s.id}`, `${BASE}assets/statues/${s.image}`);
  }

  create() {
    void this.build();
  }

  /** Статуи рисуются асинхронно (SVG → пиксель-арт), поэтому сборка сцены — async */
  private async build() {
    makeActorTextures(this);
    makeTorch(this);
    const W = hallWidth(statues.length);
    makeHallBackground(this, 'hall-bg', statues.length);
    this.add.image(0, 0, 'hall-bg').setOrigin(0).setDepth(-1000);

    this.anims.create({ key: 'torch', frames: [{ key: 'torch0' }, { key: 'torch1' }], frameRate: 6, repeat: -1 });
    makeLightTextures(this);
    // статуи без готового арта (или если файл не загрузился) рисуются процедурно
    const key = (id: string) => (this.textures.exists(`statue-img-${id}`) ? `statue-img-${id}` : `statue-${id}`);
    await Promise.all(statues.filter((s) => key(s.id) === `statue-${s.id}`).map((s) => makeStatue(this, `statue-${s.id}`, s.figure)));
    statues.forEach((s, i) => {
      const x = statueX(i);
      const img = this.add.image(x, HALL.nicheBottom, key(s.id)).setOrigin(0.5, 1).setDepth(-500);
      if (!s.chapter) img.setTint(0x55556a);
      else this.lightStatue(x, img);
      // факелы между нишами
      const tx = x + HALL.step / 2;
      if (i < statues.length - 1) {
        this.add.sprite(tx, 64, 'torch0').play('torch').setDepth(-400);
        this.add.image(tx, 62, 'soft').setBlendMode(Phaser.BlendModes.ADD).setTint(0xff9a40).setAlpha(0.35).setScale(2.6).setDepth(-399);
      }
    });

    // выход в меню (слева)
    this.add.image(EXIT_X - 14, 205, 'gate').setDepth(150);
    this.add.image(EXIT_X - 14, 209, 'portal').setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.7).setDepth(149);

    this.physics.world.setBounds(18, HALL.wallBottom + 14, W - 36, HALL.floorBottom - HALL.wallBottom - 20);
    this.hero = new Hero(this, this.lastX, START_Y, 'player');
    this.cameras.main.setBounds(0, 0, W, GAME_H);
    this.cameras.main.startFollow(this.hero.sprite, true, 0.12, 0.12);
    this.add.image(0, 0, 'vignette').setOrigin(0).setScrollFactor(0).setDepth(9700);

    this.scene.sleep();
    this.readyResolve();
  }

  /** Прожектор сверху, пятно на полу, пылинки в луче — играбельные статуи видно издалека */
  private lightStatue(x: number, img: Phaser.GameObjects.Image) {
    const cone = this.add.image(x, HALL.nicheTop - 4, 'spot-cone').setOrigin(0.5, 0).setBlendMode(Phaser.BlendModes.ADD).setDepth(-510);
    cone.setDisplaySize(HALL.nicheW - 4, HALL.nicheBottom - HALL.nicheTop + 10);
    const pool = this.add.image(x, HALL.nicheBottom - 2, 'spot-floor').setBlendMode(Phaser.BlendModes.ADD).setDepth(-499).setScale(0.95, 1);
    const front = this.add.image(x, HALL.wallBottom + 22, 'spot-floor').setBlendMode(Phaser.BlendModes.ADD).setDepth(-900).setScale(1.3, 1.4).setAlpha(0.7);
    // статуя чуть теплее и ярче
    img.setTint(0xfff0dc);
    this.tweens.add({ targets: [cone, pool, front], alpha: { from: 0.75, to: 0.95 }, duration: 1800 + Math.random() * 600, yoyo: true, repeat: -1, ease: 'Sine.inOut' });
    this.add.particles(0, 0, 'mote', {
      x: { min: x - 26, max: x + 26 },
      y: { min: HALL.nicheTop + 10, max: HALL.nicheBottom - 10 },
      lifespan: 4000,
      speedY: { min: -3, max: 3 },
      speedX: { min: -2, max: 2 },
      alpha: { start: 0, end: 1, ease: (t: number) => Math.sin(t * Math.PI) },
      frequency: 330,
      maxAliveParticles: 12,
      blendMode: Phaser.BlendModes.ADD,
    }).setDepth(-440);
  }

  /** Войти в зал. Promise вернёт id главы или 'menu' */
  enter(): Promise<string> {
    input.flush();
    applyGameSpeed(this);
    this.buildLabels();
    this.hero.place(this.lastX, START_Y);
    this.nearIdx = -1;
    this.standMs = 0;
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(500);
    statueCard.showBanner(true, t(input.faceActive ? 'hall_hint_face' : input.touchActive ? 'hall_hint_touch' : 'hall_hint_kb'));
    return new Promise((resolve) => (this.resolve = resolve));
  }

  /** Подписи на табличках (на текущем языке) */
  private buildLabels() {
    hallPlaques.set([
      ...statues.map((s, i) => ({ text: L(s.name), x: statueX(i), y: HALL.nicheBottom + 8, kind: s.chapter ? ('name' as const) : ('locked' as const) })),
      { text: `◀ ${t('hall_exit')}`, x: EXIT_X - 8, y: 186, kind: 'exit' as const },
    ]);
  }

  private finish(choice: string) {
    const r = this.resolve;
    if (!r) return;
    this.resolve = null;
    this.lastX = Math.max(96, this.hero.sprite.x);
    this.hero.sprite.setVelocity(0);
    statueCard.hide();
    statueCard.showBanner(false);
    hallPlaques.hide();
    sfx.whoosh();
    this.cameras.main.flash(250, 200, 230, 255);
    this.cameras.main.fadeOut(450, 10, 4, 20);
    this.time.delayedCall(500, () => r(choice));
  }

  update(_t: number, deltaMs: number) {
    if (!this.hero) return; // сцена ещё собирается (статуи рисуются асинхронно)
    hallPlaques.update(this.game.canvas, this.cameras.main.scrollX);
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
      if (i >= 0 && wy < HALL.wallBottom + 10) this.hero.walkTarget = { x: statueX(i), y: HALL.wallBottom + 20 };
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
