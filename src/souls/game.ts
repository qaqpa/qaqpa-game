// «Рух сынағы»: главный цикл 3D-режима. Загружает уровни, связывает героя, врагов, камеру, интерфейс и сюжет.
import * as THREE from 'three';
import { SOULS } from '../config';
import { L, t, type Localized } from '../i18n';
import { soulsInput } from '../input/soulsInput';
import { input } from '../input/InputManager';
import { settings } from '../save/state';
import { add, save, store } from '../save/souls';
import { setMusic } from '../audio/music';
import { el } from '../ui/dom';
import { setPointerUI } from '../ui/dwell';
import { countries, homeOf, MAIN, souls, worldHall, type SoulsLine } from '../content/souls';
import { ambience, snd } from './audio';
import { Rig } from './camera';
import { Ancestors } from './combat/ancestors';
import { Battle } from './combat/battle';
import { Enemy } from './combat/enemy';
import { Fighter } from './combat/fighter';
import { Player } from './combat/player';
import { bossOf, TYPES } from './combat/roster';
import { clearBodyCache } from './actors/body';
import { rod, merge } from './actors/gear';
import { air } from './engine/atmosphere';
import { Materials } from './engine/materials';
import { Particles } from './engine/particles';
import { Post } from './engine/post';
import './engine/shadows';
import { AutoQuality, guessQuality, QUALITY, type QualityId } from './engine/quality';
import { fill, SoulsHud } from './ui/hud';
import { Panels } from './ui/panels';
import { SoulsTouch } from './ui/touch';
import { hub } from './world/hub';
import { Level, type LevelDef } from './world/level';
import { nations } from './world/nations';
import { orbulak } from './world/orbulak';
import { otrar } from './world/otrar';
import { REALMS } from './world/realms';
import { steppe } from './world/steppe';

const LEVELS: Record<string, LevelDef> = { hub, world: nations, otrar, orbulak, steppe };
/** залы с вратами: здесь нет врагов, а у входа встречает Шежіреші */
const HALLS: Record<string, { title: Localized; first: SoulsLine[]; final: SoulsLine[] }> = { hub: souls.hub, world: worldHall };
const WORLD = countries.flatMap((c) => Object.keys(c.chapters));
const titleOf = (id: string) => L((HALLS[id] ?? souls.chapters[id]).title);
const mainDone = () => save.done.filter((d) => MAIN.includes(d)).length;
const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

interface Spot { id: string; pos: THREE.Vector3; r: number; label: string; act: () => void | Promise<void> }

export class SoulsGame {
  private host = el('div', 'souls-host');
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private post: Post;
  private materials: Materials;
  private rig = new Rig();
  private hud: SoulsHud;
  private panels: Panels;
  private touch: SoulsTouch;
  private loadEl = el('div', 'sl-load');
  private sun = new THREE.DirectionalLight(0xffffff, 1);
  private hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
  private fx!: Particles;
  private level: Level | null = null;
  private battle!: Battle;
  private player!: Player;
  private npc: Fighter | null = null;
  private ancestors!: Ancestors;
  private boss: Enemy | null = null;
  private pageMeshes = new Map<string, THREE.Object3D>();
  private qid: QualityId;
  private auto = new AutoQuality();
  private raf = 0;
  private last = 0;
  private frame = 0;
  private time = 0;
  /** игра остановлена (пауза), идёт сцена, загрузка */
  private frozen = false;
  private busy = true;
  private hold = 0;
  private stopAmbience: (() => void) | null = null;
  private calmT = 0;
  private inBoss = false;
  private won = false;
  private safe = new THREE.Vector3();
  private slow = 1;
  private tut = 0;
  private dead = false;
  private disposed = false;
  private tasks = 0;

  constructor(private onExit: () => void) {
    document.body.append(this.host);
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.info.autoReset = false;
    this.renderer.setPixelRatio(1);
    this.host.append(this.renderer.domElement);
    this.renderer.domElement.tabIndex = 0;
    this.qid = save.quality === 'auto' ? guessQuality(this.renderer.getContext()) : save.quality;
    this.materials = new Materials(this.renderer, this.q.texture);
    this.post = new Post(this.renderer, this.q);
    this.hud = new SoulsHud(this.host);
    this.touch = new SoulsTouch(this.host);
    this.panels = new Panels(this.host);
    this.panels.onQuality = (x) => this.setQuality(x === 'auto' ? guessQuality(this.renderer.getContext()) : x);
    this.host.append(this.loadEl);
    this.sun.castShadow = true;
    window.addEventListener('resize', this.resize);
    soulsInput.attach(this.renderer.domElement);
    soulsInput.setActive(false);
    this.resize();
  }

  private get q() {
    return QUALITY[this.qid];
  }

  private resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    const k = Math.min(this.q.dpr, Math.max(1, window.devicePixelRatio || 1));
    const W = Math.max(320, Math.round(w * k)), H = Math.max(180, Math.round(h * k));
    // на обычном экране сцена рисуется пиксель в пиксель, на плотном — чуть мельче экрана
    const res = (this.qid === 'low' ? this.q.scale : Math.max(this.q.scale, 1 / k)) * this.auto.res;
    this.renderer.setSize(W, H, false);
    this.post.resize(W, H, this.q, res);
    if (this.level) this.post.setGrade(this.level.def.look.grade);
    this.fx?.resize(H * res, this.rig.cam.fov);
    this.rig.resize(w / h);
  };

  setQuality(id: QualityId) {
    if (id === this.qid) return;
    this.qid = id;
    this.shadowMap();
    this.resize();
  }

  private shadowMap() {
    const s = this.sun.shadow;
    s.mapSize.set(this.q.shadow, this.q.shadow);
    s.map?.dispose();
    s.map = null;
    const R = this.qid === 'low' ? 17 : 24;
    Object.assign(s.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 130 });
    s.camera.updateProjectionMatrix();
    s.bias = -0.0006;
    s.normalBias = 0.035;
    this.renderer.shadowMap.needsUpdate = true;
  }

  async start(at: 'hub' | 'world' = 'hub') {
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
    await this.load(at);
  }

  // ───────────────────────── загрузка уровня ─────────────────────────
  async load(id: string, at?: string) {
    const token = ++this.tasks;
    this.busy = true;
    this.setControl(false);
    this.panels.close();
    this.hud.play(false);
    this.hud.setBoss(null);
    this.hud.setPrompt(null);
    const ch = souls.chapters[id];
    this.loadEl.innerHTML = `<div class="y">${ch ? ch.year : 'QAQPA'}</div><h1>${titleOf(id)}</h1><div class="orn"></div><div class="tip">${t(`souls_load_tip${1 + Math.floor(Math.random() * 8)}` as 'souls_load_tip1')}</div>`;
    this.loadEl.classList.remove('out');
    setMusic('off');
    this.stopAmbience?.();
    this.stopAmbience = null;
    await this.breathe(700);
    if (token !== this.tasks || this.disposed) return;
    this.unload();

    const def = LEVELS[id] ?? REALMS[id](), look = def.look;
    this.scene.clear();
    this.fx = new Particles(this.q.density);
    this.level = new Level(def, this.materials, this.q, this.renderer, this.scene);
    this.sun.color.set(look.sun.color);
    this.sun.intensity = look.sun.power;
    this.hemi.color.set(look.hemi.sky);
    this.hemi.groundColor.set(look.hemi.ground);
    this.hemi.intensity = look.hemi.power;
    this.scene.add(this.sun, this.sun.target, this.hemi, this.fx.group);
    this.shadowMap();
    await this.breathe();

    this.battle = new Battle(this.level, this.fx, this.materials, this.scene);
    const hi = this.qid !== 'low';
    this.player = new Player(def.hero ?? 'hero', this.materials, this.scene, hi ? 0.8 : 0.62);
    this.player.setStats(save.stats);
    this.player.revive();
    this.battle.player = this.player;
    this.ancestors = new Ancestors(def.hero ?? 'hero', this.materials, this.scene);
    this.player.onArt = () => this.ancestors.call(this.player.pos, this.player.yaw);
    this.player.onDeath = () => void this.onDeath();
    this.player.onHurt = (k) => (this.post.hurt = Math.max(this.post.hurt, 0.35 + k * 0.6));
    this.battle.onKill = (e) => this.onKill(e);
    await this.breathe();
    for (const s of def.spawns) {
      const e = new Enemy(s.kit, TYPES[s.type], this.materials, this.scene, hi ? 0.52 : 0.42, s);
      e.post(s.x, s.z, s.yaw ?? 0, this.level);
      this.battle.enemies.push(e);
      if (this.battle.enemies.length % 3 === 0) await this.breathe();
    }
    this.boss = null;
    this.inBoss = this.won = this.dead = false;
    if (def.boss && !save.done.includes(id)) {
      const b = new Enemy(bossOf(id).kit, bossOf(id), this.materials, this.scene, hi ? 0.75 : 0.55, null);
      b.post(def.boss.x, def.boss.z, Math.PI, this.level);
      b.onPhase2 = () => this.onPhase2();
      this.boss = b;
      this.battle.enemies.push(b);
    } else this.level.setGate(false);
    if (def.boss && save.done.includes(id)) this.openExit();
    this.npc = null;
    if (HALLS[id]) {
      const m = this.level.marks.find((x) => x.id === 'npc')!;
      this.npc = new Fighter('aksakal', this.materials, this.scene, hi ? 0.75 : 0.55, 'calm');
      this.npc.place(m.pos.x, m.pos.z, -2.2, this.level);
      this.level.circle(m.pos.x, m.pos.z, 0.4, 2);
    }
    this.pageMeshes.clear();
    const paper = this.materials.plain(0xe8d29a, 0.9, 0, 0xc08a30, 0.5), wood = this.materials.plain(0x4a2f1b, 0.8);
    for (const p of def.pages) {
      if (save.pages.includes(p.id)) continue;
      const g = new THREE.Group();
      const sheet = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.3, 14, 1, true, 0, 2.2).rotateX(0.5), paper);
      const rolls = new THREE.Mesh(merge([rod([-0.16, 0.17, 0.08], [0.18, 0.17, 0.08], 0.022), rod([-0.16, -0.14, -0.09], [0.18, -0.14, -0.09], 0.022)]), wood);
      g.add(sheet, rolls);
      g.position.set(p.x, this.level.heightAt(p.x, p.z) + 1, p.z);
      this.level.own(sheet.geometry);
      this.level.own(rolls.geometry);
      this.scene.add(g);
      this.pageMeshes.set(p.id, g);
    }
    this.placeHero(at);
    this.post.setGrade(look.grade);
    this.resize();
    this.slow = 1;
    this.post.fade = this.post.hurt = 0;

    // прогреть шейдеры, чтобы не дёргалось в первом бою
    this.simulate(1 / 60);
    await this.renderer.compileAsync(this.scene, this.rig.cam).catch(() => undefined);
    if (token !== this.tasks || this.disposed) return;
    this.draw();
    this.stopAmbience = ambience({ wind: id === 'steppe' ? 1.2 : def.walled ? 0.7 : 1, fire: look.weather === 'embers' ? 1 : HALLS[id] ? 0.4 : 0.2, pitch: HALLS[id] ? 1.3 : 1, rain: look.weather === 'rain' ? 1 : 0 });
    setMusic('calm');
    this.loadEl.classList.add('out');
    await this.opening(id);
  }

  private breathe(ms = 0) {
    return new Promise<void>((r) => setTimeout(() => requestAnimationFrame(() => r()), ms));
  }

  private unload() {
    if (!this.level) return;
    this.battle.enemies.forEach((e) => e.dispose());
    this.battle.dispose();
    this.player.dispose();
    this.ancestors.dispose();
    this.npc?.dispose();
    this.fx.dispose();
    this.level.dispose();
    this.level = null;
  }

  private placeHero(at?: string) {
    const l = this.level!, f = l.campfires.find((x) => x.id === at);
    if (f) this.player.place(f.pos.x + 0.9, f.pos.z - 1.25, 0, l);
    else this.player.place(l.def.start[0], l.def.start[1], l.def.start[2], l);
    this.safe.copy(this.player.pos);
    this.rig.snap(this.player);
  }

  // ───────────────────────── сюжет ─────────────────────────
  private setControl(on: boolean) {
    if (this.player) this.player.control = on;
    soulsInput.setActive(on);
    this.host.classList.toggle('busy', !on);
    if (on) {
      setPointerUI(false);
      soulsInput.grab();
    } else if (this.player) this.player.lock = null;
  }

  private async scenePlay(lines: SoulsLine[], shots?: () => void) {
    this.busy = true;
    this.setControl(false);
    this.hud.play(false);
    this.hud.cinema(true);
    shots?.();
    await this.hud.say(lines);
  }

  private endScene() {
    if (this.disposed) return;
    this.hud.cinema(false);
    this.hud.play(true);
    this.rig.release(this.player);
    this.busy = false;
    this.setControl(true);
  }

  private async opening(id: string) {
    const p = this.player, l = this.level!;
    const f = p.forward(V(0, 0, 0)), at = p.pos;
    const ch = souls.chapters[id];
    let credits = false; // титры финала не должны перекрываться названием места
    const fly = () => {
      const side = V(f.z, 0, -f.x);
      const a = at.clone().addScaledVector(f, 13).addScaledVector(side, 2.4).setY(at.y + 6.5), b = at.clone().addScaledVector(f, -4.6).addScaledVector(side, -0.6).setY(at.y + 2);
      this.rig.play({ from: a, to: at.clone().addScaledVector(f, 26).setY(at.y + 3) }, { from: b, to: at.clone().addScaledVector(f, 6).setY(at.y + 1.6) }, 11);
    };
    const hall = HALLS[id];
    if (hall) {
      const m = this.npc!, all = id === 'hub' ? MAIN : WORLD, last = id === 'hub' ? 'final4' : 'finalWorld';
      if (add(save.seen, id)) await this.scenePlay(hall.first, fly);
      else if (all.every((c) => save.done.includes(c)) && add(save.seen, last)) {
        await this.scenePlay(hall.final, () => this.rig.play({ from: V(-9, l.heightAt(0, 0) + 5, -9), to: V(0, 2.5, 8) }, { from: V(3, l.heightAt(0, 0) + 2.2, -5), to: m.pos.clone().setY(m.pos.y + 1.5) }, 14));
        credits = true;
        this.hud.title(t('souls_credits'), t('souls_credits_sub'), 'win', 7);
        snd.bell();
      }
    } else if (ch && add(save.seen, id)) {
      setTimeout(() => !this.disposed && this.hud.title(L(ch.title), `${L(ch.place)} · ${ch.year}`, 'area', 5), 300);
      await this.scenePlay(ch.intro, fly);
    }
    if (this.disposed) return;
    this.endScene();
    const again = titleOf(id);
    if (!credits && (hall || !this.battle.time || this.battle.time > 2)) setTimeout(() => !this.disposed && this.hud.title(again, ch ? ch.year : '', 'area', 4), 200);
    this.tut = save.seen.includes('tut') ? 99 : 0;
    if (this.tut === 0) this.hud.showHint(fill('souls_tut_move'), 9);
  }

  /** Обучающие подсказки по мере игры */
  private tutorial() {
    if (this.player.spirit >= 1 && !soulsInput.face && add(save.seen, 'tutArt')) this.hud.showHint(fill('souls_tut_art'), 9);
    if (this.tut >= 4) return;
    const near = this.battle.enemies.some((e) => e.awake && !e.dead);
    if (settings.control !== 'keyboard') {
      if (this.tut === 0 && this.time > 4) {
        this.hud.showHint(t('souls_face_help'), 12);
        this.tut = 99;
        add(save.seen, 'tut');
      }
      return;
    }
    if (this.tut === 0 && near) {
      this.hud.showHint(fill('souls_tut_fight'), 9);
      this.tut = 1;
      this.calmT = 0;
    } else if (this.tut === 1 && this.battle.enemies.some((e) => e.dead)) {
      this.hud.showHint(fill('souls_tut_lock'), 9);
      this.tut = 2;
    } else if (this.tut === 2 && this.battle.enemies.filter((e) => e.dead).length > 1) {
      this.hud.showHint(fill('souls_tut_parry'), 10);
      this.tut = 3;
    } else if (this.tut === 3 && this.battle.enemies.some((e) => e.stunned && !e.boss)) {
      this.hud.showHint(t('souls_tut_riposte'), 4);
      this.tut = 4;
      add(save.seen, 'tut');
    }
  }

  private async rest(id: string, pos: THREE.Vector3) {
    const p = this.player, l = this.level!;
    this.busy = true;
    this.setControl(false);
    this.hud.setPrompt(null);
    p.vel.set(0, 0, 0);
    p.yaw = Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z);
    const fresh = add(save.fires, id);
    if (fresh) {
      p.play('touch', 1.6);
      await this.breathe(700);
      snd.bell();
      this.fx.spirit(v0.copy(pos), 70, 0xffa040, 0.9);
      this.hud.title(t('souls_fire_lit'), titleOf(l.def.id), 'fire', 3.4);
      await this.breathe(2300);
    }
    if (this.disposed) return;
    p.play('rest', 1.5, { stay: true, fade: 0.3 });
    save.last[l.def.id] = id;
    store();
    this.battle.clear();
    this.revive();
    this.hud.play(false);
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), base = p.pos;
    // камера сбоку: герой и огонь справа, меню слева
    const from = V(base.x - s * 2.1 - c * 2.7, base.y + 1.45, base.z - c * 2.1 + s * 2.7), to = V(pos.x - c * -1.1, base.y + 0.75, pos.z + s * -1.1);
    this.rig.play({ from: this.rig.cam.position.clone(), to: this.rig.cam.getWorldDirection(v1).multiplyScalar(4).add(this.rig.cam.position).clone() }, { from, to }, 1.8);
    const r = await this.panels.rest({ level: l.def.id, onLevel: () => {
      p.setStats(save.stats);
      p.hp = p.maxHp;
      p.stamina = p.maxStamina;
      this.fx.spirit(v0.copy(p.pos), 60, 0xffd27a, 0.7);
    } });
    if (this.disposed) return;
    this.panels.close();
    if (r === 'quit') return this.exit();
    if (r === 'home' || r === 'reset') return void this.load(r === 'home' ? homeOf(l.def.id) : 'hub');
    p.stop(0.45);
    this.endScene();
  }

  /** Восстановить героя и обычных врагов (у костра или после гибели) */
  private revive() {
    const p = this.player, act = p.act;
    p.revive();
    p.act = act;
    p.buff = save.buff[this.level!.def.id] ?? 0;
    for (const e of this.battle.enemies) if (!(e.elite && e.dead) && !(e.boss && e.dead)) e.reset(this.level!);
    this.inBoss = false;
    this.hud.setBoss(null);
    if (this.boss && !this.boss.dead) this.level!.setGate(true);
  }

  private async takePage(id: string) {
    this.busy = true;
    this.setControl(false);
    this.player.play('touch', 1.3);
    await this.breathe(520);
    const m = this.pageMeshes.get(id);
    if (m) {
      this.fx.spirit(v0.copy(m.position).setY(m.position.y - 0.6), 40, 0xffe09a, 0.4);
      m.removeFromParent();
      this.pageMeshes.delete(id);
    }
    snd.heal();
    add(save.pages, id);
    save.ruh += 60;
    store();
    await this.breathe(600);
    await this.panels.page(id);
    if (this.disposed) return;
    this.panels.close();
    this.endScene();
  }

  private async talk() {
    const n = this.npc!, p = this.player;
    n.yaw = Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z);
    p.yaw = n.yaw + Math.PI;
    const s = Math.sin(n.yaw), c = Math.cos(n.yaw);
    await this.scenePlay(this.level!.def.id === 'world' ? worldHall.talk : souls.hub.talk[Math.min(souls.hub.talk.length - 1, mainDone())], () => this.rig.play(
      { from: V(n.pos.x + s * 2.1 + c * 1.1, n.pos.y + 1.75, n.pos.z + c * 2.1 - s * 1.1), to: V(n.pos.x, n.pos.y + 1.5, n.pos.z) },
      { from: V(n.pos.x + s * 1.7 + c * 0.8, n.pos.y + 1.65, n.pos.z + c * 1.7 - s * 0.8), to: V(n.pos.x, n.pos.y + 1.54, n.pos.z) }, 9));
    this.endScene();
  }

  /** Врата страны: выбрать одну из трёх глав */
  private async pickChapter(country: string) {
    this.busy = true;
    this.setControl(false);
    this.hud.setPrompt(null);
    const id = await this.panels.country(country);
    if (this.disposed) return;
    this.panels.close();
    if (id) return void this.load(id, save.last[id]);
    this.endScene();
  }

  /** Врата босса: реплики, 3 вопроса, проход сквозь завесу */
  private async enterGate() {
    const l = this.level!, id = l.def.id, ch = souls.chapters[id], g = l.def.boss!.gate, b = l.def.boss!, p = this.player, boss = this.boss!;
    this.busy = true;
    this.setControl(false);
    this.hud.setPrompt(null);
    if (save.buff[id] === undefined) {
      await this.scenePlay(ch.gate);
      let right = 0;
      const used: string[] = [];
      for (let i = 0; i < 3 && !this.disposed; i++) {
        const q = this.panels.pick(ch.questions, used);
        used.push(q);
        if (await this.panels.ask(q, id, `${t('souls_q_of')} ${i + 1} / 3`)) right++;
      }
      if (this.disposed) return;
      this.panels.close();
      save.buff[id] = right * SOULS.quizDamage;
      store();
      p.buff = save.buff[id];
      p.hp = p.maxHp;
      p.flasks = SOULS.player.flasks;
      if (right) this.hud.toast(`${t('souls_buff')} +${Math.round(p.buff * 100)}%`, 3);
      this.fx.spirit(v0.copy(p.pos), 50 + right * 20, 0xffd27a, 0.7);
      snd.bell();
    }
    p.buff = save.buff[id];
    this.hud.cinema(true);
    this.rig.release(p);
    l.setGate(false);
    const s = Math.sin(g.yaw), c = Math.cos(g.yaw);
    p.pos.set(THREE.MathUtils.clamp(p.pos.x, g.x - g.w * 0.35, g.x + g.w * 0.35), p.pos.y, p.pos.z);
    p.walkTo = V(p.pos.x + s * 5, 0, g.z + c * 3.4);
    p.yaw = this.rig.yaw = g.yaw;
    for (let i = 0; i < 40 && p.walkTo; i++) await this.breathe(100);
    if (this.disposed) return;
    p.walkTo = null;
    l.setGate(true);
    // остальные враги в арену не идут
    for (const e of this.battle.enemies) if (!e.boss) e.reset(l);
    if (add(save.seen, `boss:${id}`)) {
      const y = boss.pos.y, B = boss.scale;
      snd.horn();
      await this.scenePlay(ch.bossIntro, () => this.rig.play(
        { from: V(b.x + 3.4, y + 0.6, b.z - 4.6), to: V(b.x, y + 1.1 * B, b.z) },
        { from: V(b.x - 1.8, y + 1.9, b.z - 6.6), to: V(b.x, y + 1.25 * B, b.z) }, 8));
    }
    if (this.disposed) return;
    p.mercy = Math.min(SOULS.mercy.max, (save.falls[id] ?? 0) * SOULS.mercy.step);
    if (p.mercy > 0) this.hud.toast(`${t('souls_mercy')} −${Math.round(p.mercy * 100)}%`, 4);
    this.inBoss = true;
    boss.awake = true;
    boss.play('roar', 1.9, { fade: 0.25 });
    snd.roar();
    this.hud.setBoss(L(ch.boss));
    setMusic('boss');
    this.endScene();
    p.lock = boss;
  }

  private onPhase2() {
    const id = this.level!.def.id, ch = souls.chapters[id], boss = this.boss!;
    void this.hud.say([ch.rage], { bark: true });
    // на помощь командиру приходят мечники его же войска
    const kit = this.level!.def.spawns.find((s) => s.type === 'sword')?.kit ?? 'dzSword';
    if (boss.boss!.rage === 'guards')
      for (const s of [-1, 1]) {
        const e = new Enemy(kit, { ...TYPES.sword, hp: 38, damage: 11, ruh: 10 }, this.materials, this.scene, 0.45, { kit, type: 'sword', x: 0, z: 0, elite: false });
        e.post(boss.pos.x + s * 5, Math.min(boss.pos.z + 4, this.level!.def.boss!.z + 12), Math.PI, this.level!);
        this.battle.enemies.push(e);
        e.wake(this.battle, false);
        this.fx.dust(e.pos.x, e.pos.y, e.pos.z, 14, 2, this.level!.def.look.fogColor);
      }
    this.renderer.shadowMap.needsUpdate = true;
  }

  private onKill(e: Enemy) {
    const gain = Math.round(e.brain.ruh * (e.elite ? 2 : 1));
    save.ruh += gain;
    store();
    setTimeout(() => snd.ruh(), 350);
    if (this.player.lock === e) this.player.lock = null;
    if (e.boss) void this.victory();
  }

  private async victory() {
    const id = this.level!.def.id, ch = souls.chapters[id];
    this.won = true;
    this.inBoss = false;
    this.busy = true;
    for (const e of this.battle.enemies) if (!e.dead) e.kill(this.battle, true);
    this.battle.clear();
    setMusic('off');
    this.slow = 0.28;
    add(save.done, id);
    this.player.control = false;
    await this.breathe(1500);
    this.slow = 1;
    if (this.disposed) return;
    this.hud.setBoss(null);
    snd.bell();
    this.hud.title(t('souls_win'), t('souls_saved'), 'win', 5);
    await this.breathe(4700);
    if (this.disposed) return;
    const p = this.player, bz = this.level!.def.boss!;
    await this.scenePlay(ch.outro, () => this.rig.play({ from: V(p.pos.x + 3, p.pos.y + 2, p.pos.z - 4), to: V(p.pos.x, p.pos.y + 1.5, p.pos.z) }, { from: V(bz.x + 9, p.pos.y + 9, bz.z - 13), to: V(bz.x, p.pos.y + 2, bz.z + 6) }, 15));
    this.openExit();
    this.level!.setGate(false);
    setMusic('calm');
    this.endScene();
  }

  private openExit() {
    const b = this.level!.def.boss!;
    const veil = this.level!.makeVeil(b.x, b.z + 4, 0, 2.6, 4, 0x9fc8ff);
    veil.updateMatrixWorld();
    this.level!.marks.push({ id: 'exit', pos: V(b.x, this.level!.heightAt(b.x, b.z + 4), b.z + 4) });
  }

  private async onDeath() {
    this.dead = true;
    this.hud.setPrompt(null);
    if (save.ruh > 0) save.drop = { level: this.level!.def.id, x: this.safe.x, z: this.safe.z, ruh: save.ruh };
    save.ruh = 0;
    const lv = this.level!.def.id;
    if (this.inBoss) save.falls[lv] = (save.falls[lv] ?? 0) + 1;
    store();
    setMusic('off');
    snd.death();
    await this.breathe(900);
    if (this.disposed) return;
    this.hud.title(t('souls_fell'), t('souls_fell_sub'), 'death', 4.6);
    await this.breathe(3900);
    for (let i = 0; i <= 12; i++) {
      this.post.black = i / 12;
      await this.breathe(28);
    }
    if (this.disposed) return;
    this.battle.clear();
    // помощники босса исчезают
    this.battle.enemies = this.battle.enemies.filter((e) => {
      if (e.boss || e.home.lengthSq() > 0 && this.level!.def.spawns.includes(e.spawn!)) return true;
      e.dispose();
      return false;
    });
    this.player.act = null;
    this.revive();
    this.placeHero(save.last[this.level!.def.id]);
    this.dead = false;
    this.post.fade = 0;
    setMusic('calm');
    this.setControl(true);
    for (let i = 12; i >= 0; i--) {
      this.post.black = i / 12;
      await this.breathe(28);
    }
  }

  // ───────────────────────── что рядом ─────────────────────────
  private spots(): Spot[] {
    const l = this.level!, id = l.def.id, out: Spot[] = [];
    if (save.drop?.level === id) {
      const d = save.drop;
      out.push({ id: 'ruh', pos: V(d.x, l.heightAt(d.x, d.z), d.z), r: 1.7, label: t('souls_i_ruh'), act: () => {
        save.ruh += d.ruh;
        save.drop = null;
        store();
        this.fx.spirit(v0.copy(this.player.pos), 70, 0xa0e0ff, 0.8);
        this.hud.toast(t('souls_ruh_back'));
        snd.bell();
      } });
    }
    for (const p of l.def.pages) if (this.pageMeshes.has(p.id)) out.push({ id: p.id, pos: V(p.x, l.heightAt(p.x, p.z), p.z), r: 2.2, label: t('souls_i_page'), act: () => this.takePage(p.id) });
    const danger = this.battle.enemies.some((e) => e.awake && !e.dead && e.pos.distanceTo(this.player.pos) < 14);
    if (!danger) for (const c of l.campfires) out.push({ id: c.id, pos: c.pos, r: 2, label: t(save.fires.includes(c.id) ? 'souls_i_rest' : 'souls_i_light'), act: () => this.rest(c.id, c.pos) });
    for (const m of l.marks) {
      if (m.id === 'npc') out.push({ id: 'npc', pos: m.pos, r: 2, label: t('souls_i_talk'), act: () => this.talk() });
      if (m.id === 'exit') out.push({ id: 'exit', pos: m.pos, r: 2.2, label: t(homeOf(id) === 'world' ? 'souls_i_world' : 'souls_i_home'), act: () => void this.load(homeOf(id), homeOf(id)) });
      if (m.id.startsWith('portal:')) {
        const to = m.id.slice(7), ch = souls.chapters[to];
        out.push({ id: m.id, pos: m.pos, r: 2.1, label: `${titleOf(to)}${ch ? ` · ${ch.year}` : ''}${save.done.includes(to) ? ` ✓` : ''}`, act: () => void this.load(to, save.last[to]) });
      }
      if (m.id.startsWith('country:')) {
        const c = countries.find((x) => x.id === m.id.slice(8))!, ids = Object.keys(c.chapters), n = ids.filter((x) => save.done.includes(x)).length;
        out.push({ id: m.id, pos: m.pos, r: 2.1, label: `${L(c.name)} · ${n} / ${ids.length}`, act: () => this.pickChapter(c.id) });
      }
    }
    if (l.def.boss && this.boss && !this.boss.dead && !this.inBoss) {
      const g = l.def.boss.gate;
      // вдоль всей ширины завесы
      const x = THREE.MathUtils.clamp(this.player.pos.x, g.x - g.w / 2, g.x + g.w / 2);
      out.push({ id: 'gate', pos: V(x, l.heightAt(x, g.z), g.z), r: 3, label: t('souls_i_gate'), act: () => this.enterGate() });
    }
    return out;
  }

  private interact(dt: number) {
    const p = this.player;
    if (this.busy || this.dead || !p.control || (p.act && !p.act.upper)) {
      this.hud.setPrompt(null);
      this.hold = 0;
      return;
    }
    let best: Spot | null = null, bd = 1e9;
    for (const s of this.spots()) {
      const d = Math.hypot(s.pos.x - p.pos.x, s.pos.z - p.pos.z);
      if (d < s.r && d < bd) {
        best = s;
        bd = d;
      }
    }
    if (!best) {
      this.hud.setPrompt(null);
      this.hold = 0;
      soulsInput.take('interact', 0);
      return;
    }
    // режим камеры: постоять рядом = подтвердить
    const still = Math.hypot(p.vel.x, p.vel.z) < 0.9;
    this.hold = soulsInput.face && still ? this.hold + dt / SOULS.assist.interactHold : 0;
    this.hud.setPrompt(best.label, Math.min(1, this.hold));
    if (soulsInput.take('interact') || this.hold >= 1) {
      soulsInput.take('roll');
      this.hold = -2;
      snd.ui();
      void best.act();
    }
  }

  private lockOn() {
    const p = this.player, C = SOULS.lockRange;
    const pick = (not?: Enemy) => {
      let best: Enemy | null = null, bs = 1e9;
      for (const e of this.battle.enemies) {
        if (e.dead || e === not || (e.boss && !this.inBoss)) continue;
        const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
        if (d > C || !this.level!.sees(p.pos, e.pos)) continue;
        const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - this.rig.yaw), Math.cos(Math.atan2(dx, dz) - this.rig.yaw)));
        if (a > 1.3 && d > 4) continue;
        const s = d + a * 6;
        if (s < bs) {
          bs = s;
          best = e;
        }
      }
      return best;
    };
    if (p.lock && (p.lock.dead || p.lock.pos.distanceTo(p.pos) > C * 1.35)) {
      const old = p.lock;
      p.lock = pick(old);
      if (p.lock && !p.lock.awake) p.lock = null;
    }
    if (soulsInput.take('lock')) {
      if (p.lock) p.lock = null;
      else if (!(p.lock = pick())) {
        // нет цели — камера встаёт за спину
        this.rig.yaw = p.yaw;
      }
    }
    // авто-захват: управление лицом и касаниями
    if (!p.lock && (soulsInput.face || input.touchActive || settings.autoAttack)) {
      const e = pick();
      if (e?.awake) p.lock = e;
    }
  }

  // ───────────────────────── кадр ─────────────────────────
  simulate(dt: number) {
    const l = this.level;
    if (!l) return;
    const b = this.battle, p = this.player;
    this.time += dt;
    air.uTime.value += dt;
    const talking = this.busy;
    p.update(dt, b, this.rig.yaw);
    if (!talking || this.won || this.inBoss) for (const e of b.enemies) e.update(dt, b);
    else for (const e of b.enemies) if (e.figure.group.visible && e.pos.distanceTo(p.pos) < 40) e.animate(dt, l, e.boss ? 0 : 1);
    p.integrate(dt, l);
    p.animate(dt, l);
    p.afterPose(dt);
    this.ancestors.update(dt);
    b.update(dt);
    if (this.npc) {
      this.npc.lookYaw = Math.max(-0.8, Math.min(0.8, Math.atan2(Math.sin(Math.atan2(p.pos.x - this.npc.pos.x, p.pos.z - this.npc.pos.z) - this.npc.yaw), Math.cos(Math.atan2(p.pos.x - this.npc.pos.x, p.pos.z - this.npc.pos.z) - this.npc.yaw))));
      this.npc.ready = 0.6;
      this.npc.animate(dt, l);
    }
    // место, куда вернётся потерянный Рух: не у самого босса
    if (!p.dead && !this.inBoss && !p.act) this.safe.copy(p.pos);
    if (save.drop?.level === l.def.id && Math.random() < dt * 14) this.fx.spirit(v0.set(save.drop.x, l.heightAt(save.drop.x, save.drop.z), save.drop.z), 1, 0x8fd8ff, 0.35);
    this.pageMeshes.forEach((m, id) => {
      m.rotation.y += dt * 1.1;
      const s = l.def.pages.find((x) => x.id === id)!;
      m.position.y = l.heightAt(s.x, s.z) + 1 + Math.sin(this.time * 1.8) * 0.07;
      if (Math.random() < dt * 7) this.fx.spirit(v0.set(s.x, m.position.y - 0.7, s.z), 1, 0xffdf90, 0.3);
    });
    l.update(dt, this.time, p.pos, this.fx);
    this.fx.update(dt);
    if (!talking) {
      this.lockOn();
      this.tutorial();
    }
    // музыка боя
    const fight = b.enemies.some((e) => e.awake && !e.dead && !e.boss && e.pos.distanceTo(p.pos) < 20);
    this.calmT = fight ? 5 : this.calmT - dt;
    if (!this.busy && !this.dead) setMusic(this.inBoss ? 'boss' : this.calmT > 0 ? 'battle' : 'calm');
    if (this.boss && this.inBoss) this.hud.setBoss(L(souls.chapters[l.def.id].boss), this.boss.hp / this.boss.maxHp, this.boss.hpLag, this.boss.poiseLeft, this.boss.sumT > 0 ? this.boss.sum : 0);
    this.post.hurt = Math.max(0, this.post.hurt - dt * 1.6);
    const low = p.dead ? 1 : p.hp / p.maxHp < 0.3 ? 0.35 : 0;
    this.post.fade += (low - this.post.fade) * Math.min(1, dt * 2);
  }

  private aim(dt: number) {
    const p = this.player, l = this.level!;
    this.rig.update(dt, p, l, this.battle.shake, p.lock ? Math.max(1, p.lock.scale) : 1);
    // карта теней едет за героем и не «дрожит»: шаг = 1 тексель
    const s = this.sun, R = (s.shadow.camera.right * 2) / this.q.shadow, dir = air.uSunDir.value;
    const fwd = this.rig.cam.getWorldDirection(v1).setY(0).normalize();
    v0.copy(p.pos).addScaledVector(fwd, 6);
    if (this.rig.cam.position.distanceTo(p.pos) > 14) v0.copy(this.rig.cam.position).addScaledVector(fwd, 12).setY(p.pos.y);
    // оси карты теней: сдвигаем её целыми текселями, тогда края теней не ползут
    right.set(dir.z, 0, -dir.x).normalize();
    up.crossVectors(dir, right);
    const a = v0.dot(right), b = v0.dot(up);
    v0.addScaledVector(right, Math.round(a / R) * R - a).addScaledVector(up, Math.round(b / R) * R - b);
    s.target.position.copy(v0);
    s.position.copy(v0).addScaledVector(dir, 65);
    s.target.updateMatrixWorld();
  }

  draw() {
    if (!this.level) return;
    this.renderer.info.reset();
    // на слабых устройствах тени обновляются через кадр
    if (this.qid === 'high' || this.frame % 2 === 0) this.renderer.shadowMap.needsUpdate = true;
    this.post.render(this.scene, this.rig.cam);
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    const real = Math.min(0.5, (now - this.last) / 1000);
    this.last = now;
    if (!this.level || !this.loadEl.classList.contains('out') || document.hidden) return;
    this.frame++;
    if (save.quality === 'auto' && !this.frozen) {
      const next = this.auto.tick(real, this.qid);
      if (next) {
        if (next.id !== this.qid) this.setQuality(next.id);
        else this.resize();
      }
    }
    const dt = Math.min(real, 1 / 18);
    if (!this.frozen) {
      this.step(dt);
      if (soulsInput.take('pause') && !this.busy && !this.dead) void this.pause();
    }
    this.draw();
  };

  /** Шаг игры: стоп-кадр при ударах, замедление, настройка скорости */
  step(dt: number) {
    const b = this.battle;
    let k = settings.speed * this.slow;
    if (b.freeze > 0) {
      b.freeze -= dt;
      k *= 0.08;
    }
    // идеальный кувырок: мир ненадолго замирает
    if (b.slowT > 0) {
      b.slowT -= dt;
      k *= SOULS.dodge.slow;
    }
    let left = dt * k;
    while (left > 1e-5) {
      const h = Math.min(left, 1 / 40);
      this.simulate(h);
      left -= h;
    }
    this.interact(dt);
    this.aim(dt);
    this.hud.update(dt, this.player, save.ruh, b.enemies, this.rig.cam, window.innerWidth, window.innerHeight);
  }

  private async pause() {
    this.frozen = true;
    soulsInput.setActive(false);
    const r = await this.panels.pause({ level: this.level!.def.id });
    this.panels.close();
    this.frozen = false;
    this.last = performance.now();
    if (r === 'quit') return this.exit();
    if (r === 'home' || r === 'reset') return void this.load(r === 'home' ? homeOf(this.level!.def.id) : 'hub');
    this.setControl(true);
  }

  exit() {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.resize);
    this.hud.hush();
    soulsInput.detach();
    this.stopAmbience?.();
    this.unload();
    clearBodyCache();
    this.materials.dispose();
    this.post.dispose();
    this.touch.dispose();
    this.panels.dispose();
    this.hud.dispose();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.host.remove();
    setMusic('calm');
    setPointerUI(true);
    this.onExit();
  }

  /** Для автотестов и отладки (только в режиме разработки) */
  get debug() {
    return { game: this, save, player: this.player, battle: this.battle, level: this.level, rig: this.rig, info: this.renderer.info.render, hud: this.hud, panels: this.panels, boss: this.boss, busy: this.busy, quality: this.qid, input: soulsInput };
  }
}
