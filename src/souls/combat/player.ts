// Герой: движение, выносливость, удары, кувырок, щит, парирование, добивание, фляга с қымызом.
import * as THREE from 'three';
import { SOULS } from '../../config';
import { soulsInput } from '../../input/soulsInput';
import { BLADE_BLOCK_POSE, BLOCK_POSE, CLIPS } from '../actors/clips';
import { KIT, type KitId } from '../actors/looks';
import type { Materials } from '../engine/materials';
import { angleDelta, damp } from '../engine/noise';
import { Trail } from '../engine/particles';
import { snd } from '../audio';
import type { Battle } from './battle';
import type { Enemy } from './enemy';
import { Fighter } from './fighter';
import { move, type Hit, type MoveId } from './moves';

const P = SOULS.player;
const a0 = new THREE.Vector3(), a1 = new THREE.Vector3();

export interface Stats { hp: number; stamina: number; damage: number }

export class Player extends Fighter {
  stamina = 1;
  maxStamina = 1;
  power = 1;
  /** прибавка за верные ответы у врат */
  buff = 0;
  /** доля урона, которую снимает поддержка после гибелей у босса */
  mercy = 0;
  flasks: number = P.flasks;
  lock: Enemy | null = null;
  /** управление отдано игроку (не катсцена) */
  control = true;
  /** заставить идти к точке (катсцены) */
  walkTo: THREE.Vector3 | null = null;
  readonly trail: Trail;
  private regenWait = 0;
  private combo = 0;
  private charge = 0;
  private calm = 0;
  private sprinting = false;
  private drained = 0;
  /** для режима камеры: пауза между автоударами */
  private autoWait = 0;
  /** сила «Аруах»: 0..1 */
  spirit = 0;
  /** после удара в щит — время на усиленный ответ */
  private counterT = 0;
  private countered = false;
  onArt: () => void = () => undefined;
  onDeath: () => void = () => undefined;
  onHurt: (k: number) => void = () => undefined;

  constructor(kit: KitId, m: Materials, scene: THREE.Scene, detail: number) {
    super(kit, m, scene, detail, 'sword');
    // без щита защищается самим клинком, взяв его двумя руками
    const shield = 'shield' in KIT[kit];
    this.guardPose = shield ? BLOCK_POSE : BLADE_BLOCK_POSE;
    if (!shield) this.alt = { parry: CLIPS.bladeParry };
    this.trail = new Trail(0xdfe8ff);
    scene.add(this.trail.mesh);
    this.onStep = (heavy) => snd.step(heavy);
  }

  gain(k: number) {
    if (!this.dead) this.spirit = Math.min(1, this.spirit + k);
  }

  setStats(s: Stats) {
    this.maxHp = P.hp + s.hp * SOULS.level.hp;
    this.maxStamina = P.stamina + s.stamina * SOULS.level.stamina;
    this.power = P.damage * (1 + s.damage * SOULS.level.damage);
  }

  revive() {
    this.hp = this.maxHp;
    this.stamina = this.maxStamina;
    this.dead = false;
    this.act = null;
    this.flasks = P.flasks;
    this.buff = 0;
    this.mercy = 0;
    this.lock = null;
    this.charge = 0;
  }

  private spend(n: number) {
    this.stamina -= n;
    this.regenWait = P.staminaDelay;
    if (this.stamina < 0) {
      this.stamina = Math.max(-18, this.stamina);
      this.regenWait = P.staminaDelay * 1.7;
      this.drained = 0.6;
    }
  }

  /** Направление ввода в мире */
  private wish(camYaw: number) {
    const m = soulsInput.move();
    // при управлении головой без цели влево/вправо поворачивает камеру (см. camera.ts), а не шагает вбок
    const x = soulsInput.face && !this.lock ? m.x * 0.35 : m.x, y = -m.y;
    const s = Math.sin(camYaw), c = Math.cos(camYaw);
    return { x: s * y - c * x, z: c * y + s * x, len: Math.min(1, Math.hypot(x, y)) };
  }

  private attack(id: MoveId, b: Battle, camYaw: number) {
    const m = move(id);
    // доворот к цели или в сторону движения
    const t = this.lock ?? this.nearest(b, 3.4);
    if (t) this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    else {
      const w = this.wish(camYaw);
      if (w.len > 0.3) this.yaw = Math.atan2(w.x, w.z);
    }
    this.vel.set(0, 0, 0);
    this.spend(id === 'heavy' ? P.cost.heavy : P.cost.light);
    this.play(m.clip, m.dur, { move: m });
    this.combo = id === 'light1' ? 1 : id === 'light2' ? 2 : 0;
    this.calm = 5;
  }

  private nearest(b: Battle, r: number) {
    let best: Enemy | null = null, bd = r;
    for (const e of b.enemies) {
      if (e.dead || !e.awake) continue;
      const d = e.pos.distanceTo(this.pos) - e.radius;
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  private roll(camYaw: number) {
    const w = this.wish(camYaw);
    if (w.len > 0.2) {
      this.yaw = Math.atan2(w.x, w.z);
      this.play('roll', P.rollTime, { fade: 0.05 });
      this.spend(P.cost.roll);
      this.vel.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(P.rollDist / P.rollTime);
      snd.roll();
    } else {
      this.play('backstep', 0.5, { fade: 0.05 });
      this.spend(P.cost.backstep);
      this.vel.set(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(4.2);
      snd.roll();
    }
  }

  get invulnerable() {
    const a = this.act;
    if (!a) return false;
    if (a.clip === 'roll') return a.t > P.rollSafe[0] && a.t < P.rollSafe[1];
    if (a.clip === 'backstep') return a.t < 0.45;
    return a.clip === 'riposte' || a.clip === 'art' || a.clip === 'knockdown' || a.clip === 'touch' || a.clip === 'rest';
  }

  get resting() {
    return this.act?.clip === 'rest';
  }

  update(dt: number, b: Battle, camYaw: number) {
    const inp = soulsInput;
    const ended = this.advance(dt);
    const a = this.act;
    this.regenWait -= dt;
    this.drained -= dt;
    this.calm -= dt;
    this.autoWait -= dt;
    this.counterT -= dt;
    let speed = 0;
    let guard = false;

    if (this.dead) {
      this.vel.set(0, 0, 0);
    } else if (!this.control) {
      if (this.walkTo && !a) {
        const dx = this.walkTo.x - this.pos.x, dz = this.walkTo.z - this.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.15) {
          this.turn(Math.atan2(dx, dz), 5, dt);
          this.vel.set(dx / d, 0, dz / d).multiplyScalar(Math.min(1.7, d * 3));
        } else {
          this.walkTo = null;
          this.vel.set(0, 0, 0);
        }
      } else if (!a) this.vel.multiplyScalar(Math.exp(-dt * 10));
      else this.vel.set(0, 0, 0);
    } else {
      this.autopilot(b);
      // ── что можно начать сейчас ──
      const t = a?.t ?? 1;
      const attack = a?.move !== undefined;
      const free = !a || a.upper;
      const canRoll = free || (attack && (t < 0.2 || t > 0.6)) || (a?.clip === 'roll' && t > 0.8) || (a?.clip === 'parry' && t > 0.6) || (a?.clip === 'stagger' && t > 0.7);
      const chain = attack && t > 0.6;
      const canHit = free || chain || (a?.clip === 'roll' && t > 0.68) || (a?.clip === 'backstep' && t > 0.6);
      if (a?.clip === 'heavy' && t >= 0.34 && !a.done.has('go')) {
        // удерживаем замах — копится заряд
        if (inp.heavyHeld && this.charge < 1) {
          a.hold = true;
          this.charge = Math.min(1, this.charge + dt / 0.9);
          if (this.charge >= 1) {
            this.figure.bladePoints(a0, a1);
            b.fx.sparks(a1, a0.set(0, 1, 0), 10, 0xffe0a0);
            snd.glint();
          }
        } else {
          a.hold = false;
          a.done.add('go');
        }
      }
      if (this.stamina > 0 && canRoll && inp.take('roll')) this.roll(camYaw);
      else if (this.stamina > 0 && canHit && inp.peek('light')) {
        inp.take('light');
        const st = this.lock?.stunned ? this.lock : b.enemies.find((e) => e.stunned && !e.dead && e.pos.distanceTo(this.pos) < 2.9 + e.radius);
        if (st && st.pos.distanceTo(this.pos) < 3.2 + st.radius) this.riposte(st);
        else if (this.sprinting || (a?.clip === 'roll' && t > 0.6)) this.attack('dashAttack', b, camYaw);
        else this.attack(chain && this.combo === 1 ? 'light2' : chain && this.combo === 2 ? 'light3' : 'light1', b, camYaw);
      } else if (this.spirit >= 1 && (canHit || a?.clip === 'stagger') && inp.take('art')) {
        this.spirit = 0;
        this.vel.set(0, 0, 0);
        const m = move('art');
        this.play(m.clip, m.dur, { move: m });
        this.calm = 5;
        snd.horn();
        this.onArt();
      } else if (this.stamina > 0 && canHit && inp.take('heavy')) {
        this.charge = 0;
        this.countered = this.counterT > 0;
        this.attack('heavy', b, camYaw);
      } else if (this.stamina > 0 && free && inp.take('parry')) {
        const t2 = this.lock ?? this.nearest(b, 4);
        if (t2) this.yaw = Math.atan2(t2.pos.x - this.pos.x, t2.pos.z - this.pos.z);
        this.play('parry', 0.62, { fade: 0.04 });
        this.spend(P.cost.parry);
        snd.swing(0.7);
      } else if (free && !a && inp.take('heal') && this.flasks > 0 && this.hp < this.maxHp) {
        this.play('heal', 1.3, { upper: true });
        this.flasks--;
        this.figure.showFlask(true);
      }

      // ── движение ──
      const act = this.act;
      if (!act || act.upper) {
        const w = this.wish(camYaw);
        // в режиме камеры щит поднимается сам, когда рядом замахиваются
        const threat = inp.face && this.stamina > 22 && b.enemies.some((e) => e.attacking && !e.dead && e.pos.distanceTo(this.pos) < SOULS.assist.guardRange + e.radius);
        guard = (inp.block || threat) && !act && this.drained <= 0;
        const wasSprint = this.sprinting;
        this.sprinting = (inp.sprint || (inp.face && !this.lock && w.len > 0.93)) && w.len > 0.6 && !guard && !act && (this.stamina > (wasSprint ? 0 : 15));
        speed = (this.sprinting ? P.sprint : guard ? P.guardSpeed : act ? P.walk : w.len < 0.55 ? P.walk : P.run) * (w.len > 0.12 ? 1 : 0);
        const tx = w.len > 0.12 ? (w.x / Math.hypot(w.x, w.z)) * speed : 0, tz = w.len > 0.12 ? (w.z / Math.hypot(w.x, w.z)) * speed : 0;
        const k = 1 - Math.exp(-dt * (speed > 0 ? 9 : 13));
        this.vel.x += (tx - this.vel.x) * k;
        this.vel.z += (tz - this.vel.z) * k;
        if (this.lock && !this.sprinting) this.turn(Math.atan2(this.lock.pos.x - this.pos.x, this.lock.pos.z - this.pos.z), 11, dt);
        else if (speed > 0) this.turn(Math.atan2(tx, tz), 10, dt);
        if (this.sprinting) {
          this.stamina -= P.cost.sprint * dt;
          this.regenWait = 0.25;
        }
      } else {
        this.sprinting = false;
        if (act.clip !== 'roll' && act.clip !== 'backstep') this.vel.multiplyScalar(Math.exp(-dt * 14));
        else if (act.t > 0.72) this.vel.multiplyScalar(Math.exp(-dt * 9));
      }
    }
    if (ended && this.vel.length() > P.sprint) this.vel.multiplyScalar(0.5);
    this.guardW = damp(this.guardW, guard ? 1 : 0, 16, dt);
    this.ready = damp(this.ready, this.lock || guard || this.calm > 0 ? 1 : 0, 6, dt);
    if (this.regenWait <= 0 && this.stamina < this.maxStamina && !this.dead) this.stamina = Math.min(this.maxStamina, this.stamina + P.staminaRegen * dt * (guard ? 0.4 : 1));

    this.events(b);
    // взгляд следит за целью
    const lt = this.lock;
    const want = lt && !this.act ? angleDelta(this.yaw, Math.atan2(lt.pos.x - this.pos.x, lt.pos.z - this.pos.z)) : 0;
    this.lookYaw = damp(this.lookYaw, Math.max(-0.9, Math.min(0.9, want)), 8, dt);
  }

  /** Режим камеры: бой сам, игрок только ходит и уклоняется */
  private autopilot(b: Battle) {
    if (!soulsInput.auto) return;
    const a = SOULS.assist;
    const t = this.lock;
    if (t && !t.dead) {
      const d = t.pos.distanceTo(this.pos) - t.radius;
      if (d < (t.stunned ? 2.9 : a.attackRange) && this.stamina > P.cost.light + 18 && (this.autoWait <= 0 || t.stunned) && (t.stunned || t.act?.t === undefined || !b.enemies.some((e) => e.attacking && e.pos.distanceTo(this.pos) < a.guardRange)) && !soulsInput.peek('roll')) {
        soulsInput.press('light');
        this.autoWait = this.combo === 2 ? 1 : 0.35;
      }
    }
    if (this.spirit >= 1 && t && !t.dead && t.pos.distanceTo(this.pos) - t.radius < SOULS.art.autoRange) soulsInput.press('art');
    if (this.hp < this.maxHp * a.healBelow && !b.enemies.some((e) => e.attacking && e.pos.distanceTo(this.pos) < 4)) soulsInput.press('heal');
  }

  private riposte(t: Enemy) {
    this.yaw = Math.atan2(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
    t.yaw = this.yaw + Math.PI;
    const m = move('riposte');
    this.play(m.clip, m.dur, { move: m });
    this.calm = 5;
  }

  /** События по ходу анимации: удар, глоток, след клинка */
  private events(b: Battle) {
    const a = this.act;
    if (!a) {
      this.figure.showFlask(false);
      this.trail.active = false;
      return;
    }
    if (a.clip === 'heal' && a.t > 0.55 && !a.done.has('sip')) {
      a.done.add('sip');
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * P.healPart);
      this.figure.chestPoint(a0);
      a0.y -= 0.8;
      b.fx.spirit(a0, 26, 0xffc860, 0.6);
      snd.heal();
    }
    if (a.clip === 'heal' && a.t > 0.9) this.figure.showFlask(false);
    this.trail.active = false;
    a.move?.hits.forEach((h, i) => {
      if (a.t > h.at[0] - 0.05 && a.t < h.at[1] + 0.06) this.trail.active = true;
      const key = `h${i}`;
      if (a.t >= h.at[0] - 0.04 && !a.done.has(`s${i}`)) {
        a.done.add(`s${i}`);
        snd.swing(a.clip === 'heavy' ? 0.65 : 1);
      }
      if (a.t >= (h.at[0] + h.at[1]) / 2 - 0.03 && !a.done.has(key)) {
        a.done.add(key);
        const charged = a.clip === 'heavy' ? (1 + this.charge * 0.55) * (this.countered ? SOULS.counter.damage : 1) : 1;
        b.strike(this, h, this.power * (1 + this.buff) * charged, true);
      }
    });
  }

  /** Обновить след клинка после анимации */
  afterPose(dt: number) {
    if (this.trail.active) {
      this.figure.bladePoints(a0, a1);
      this.trail.push(a0, a1);
    }
    this.trail.update(dt);
  }

  takeHit(dmg: number, from: THREE.Vector3, b: Battle, h: Hit, by: Enemy | null): 'dodge' | 'block' | 'hit' {
    if (this.dead || this.invulnerable || !this.control) {
      // увернулся в последний миг — время замирает, силы возвращаются
      const r = this.act;
      if (!this.dead && this.control && by && r && (r.clip === 'roll' || r.clip === 'backstep') && !r.done.has('perfect')) {
        r.done.add('perfect');
        b.slowT = SOULS.dodge.time;
        this.stamina = Math.min(this.maxStamina, this.stamina + SOULS.dodge.stamina);
        this.gain(SOULS.art.dodge);
        b.fx.spirit(a0.copy(this.pos), 22, 0xbfe4ff, 0.5);
        snd.glint();
      }
      return 'dodge';
    }
    const dir = Math.atan2(from.x - this.pos.x, from.z - this.pos.z), front = Math.abs(angleDelta(this.yaw, dir)) < 1.25;
    const a = this.act;
    if (soulsInput.face) dmg *= SOULS.assist.damageTaken;
    dmg *= 1 - this.mercy;
    if (a?.clip === 'parry' && front && by && !h.heavy) {
      const s = a.t * a.dur;
      if (s >= P.parryWindow[0] && s <= P.parryWindow[1] + 0.1) {
        b.impact(this, from, 'parry');
        by.parried();
        this.gain(SOULS.art.parry);
        this.stamina = Math.min(this.maxStamina, this.stamina + 25);
        return 'block';
      }
    }
    const push = by ? 3.2 : 1.8;
    if (this.guardW > 0.55 && front) {
      this.spend(dmg * 0.95);
      this.hp -= dmg * P.blockLeak;
      this.push.set(-Math.sin(dir), 0, -Math.cos(dir)).multiplyScalar(push * 1.1);
      b.impact(this, from, 'block');
      this.counterT = SOULS.counter.window;
      if (this.stamina <= 0) {
        // щит пробит
        this.play('stagger', 1.05);
        snd.guardBreak();
      } else this.hitReact(dir, 0.5);
      if (this.hp <= 0) this.die();
      return 'block';
    }
    this.hp -= dmg;
    this.calm = 6;
    this.figure.showFlask(false);
    b.impact(this, from, 'hit');
    b.shake = Math.max(b.shake, 0.42);
    this.onHurt(Math.min(1, dmg / 30));
    snd.hurt();
    this.push.set(-Math.sin(dir), 0, -Math.cos(dir)).multiplyScalar(push);
    if (this.hp <= 0) this.die();
    else if (h.knock) {
      this.yaw = dir;
      this.push.multiplyScalar(2);
      this.play('knockdown', 1.5, { fade: 0.06 });
    } else if (!(this.act?.clip === 'heavy' && this.charge > 0.3)) {
      this.play('stagger', 0.5, { fade: 0.06 });
      this.hitReact(dir);
    }
    return 'hit';
  }

  die() {
    if (this.dead) return;
    this.hp = 0;
    this.dead = true;
    this.lock = null;
    this.play('death', 2, { stay: true });
    this.onDeath();
  }

  override dispose() {
    super.dispose();
    this.trail.mesh.removeFromParent();
    this.trail.dispose();
  }
}
