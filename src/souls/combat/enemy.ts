// Воин под управлением компьютера: замечает героя, окружает, нападает по очереди, возвращается на пост.
// Босс — тот же воин с другим набором приёмов и второй фазой.
import * as THREE from 'three';
import { SOULS } from '../../config';
import { soulsInput } from '../../input/soulsInput';
import type { Materials } from '../engine/materials';
import { angleDelta, damp } from '../engine/noise';
import { Trail } from '../engine/particles';
import { snd } from '../audio';
import type { Level, Spawn } from '../world/level';
import type { Battle } from './battle';
import { Fighter } from './fighter';
import { move, type Hit, type MoveId } from './moves';
import type { BossDef, Brain } from './roster';
import type { KitId } from '../actors/looks';

const v0 = new THREE.Vector3(), v1 = new THREE.Vector3();
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export class Enemy extends Fighter {
  readonly home = new THREE.Vector3();
  private homeYaw = 0;
  awake = false;
  private returning = false;
  /** сколько секунд герой стоит рядом за спиной незамеченным */
  private heard = 0;
  private wait = 0.6;
  private side = Math.random() < 0.5 ? 1 : -1;
  private sideT = 0;
  private poise = 0;
  private staggerGuard = 0;
  phase2 = false;
  private rageT = 5;
  private speedK = 1;
  /** сколько секунд показывать полоску здоровья */
  barT = 0;
  /** полоска «догоняет» урон */
  hpLag = 1;
  private deadT = 0;
  /** сумма последних попаданий — показывается у полоски здоровья */
  sum = 0;
  sumT = 0;
  /** дозорный ходит туда-сюда, пока не заметит героя */
  private patrol = 0;
  private patrolT = Math.random() * 3;
  readonly trail: Trail | null;
  readonly boss: BossDef | null;
  readonly elite: boolean;
  onPhase2: () => void = () => undefined;

  constructor(kit: KitId, readonly brain: Brain, m: Materials, scene: THREE.Scene, detail: number, readonly spawn: Spawn | null) {
    super(kit, m, scene, detail, brain.stance);
    this.boss = 'rage' in brain ? (brain as BossDef) : null;
    this.elite = !!spawn?.elite;
    this.maxHp = brain.hp * (this.elite ? 1.7 : 1);
    this.hp = this.maxHp;
    this.trail = this.boss || spawn?.type === 'heavy' ? new Trail(0xffd0a0) : null;
    if (this.trail) scene.add(this.trail.mesh);
    if (this.boss) this.onStep = (h) => snd.step(h, 0.55);
  }

  post(x: number, z: number, yaw: number, level: Level) {
    this.place(x, z, yaw, level);
    this.home.copy(this.pos);
    this.homeYaw = yaw;
    if (this.spawn?.type === 'sword' && !this.elite && Math.sin(x * 12.9 + z * 7.7) > 0) this.patrol = 1;
  }

  reset(level: Level) {
    this.hp = this.maxHp;
    this.dead = this.awake = this.returning = this.phase2 = false;
    this.poise = this.deadT = this.barT = 0;
    this.speedK = 1;
    this.rageT = 5;
    this.wait = 0.6;
    this.place(this.home.x, this.home.z, this.homeYaw, level);
    this.figure.setVisible(true);
  }

  /** сколько равновесия осталось до оглушения: 1..0 */
  get poiseLeft() {
    return this.stunned ? 0 : 1 - Math.min(1, this.poise / this.brain.poise);
  }

  get attacking() {
    return !!this.act?.move;
  }

  get stunned() {
    return this.act?.clip === 'stunned' && this.act.t < 0.88;
  }

  wake(b: Battle, chain = true) {
    if (this.awake || this.dead) return;
    this.awake = true;
    this.returning = false;
    this.wait = rand(0.4, 1.2);
    if (!this.boss) snd.alert();
    if (chain && !this.boss) for (const e of b.enemies) if (e !== this && e.pos.distanceTo(this.pos) < 7) e.wake(b, false);
  }

  update(dt: number, b: Battle) {
    const p = b.player;
    const dx = p.pos.x - this.pos.x, dz = p.pos.z - this.pos.z, dist = Math.hypot(dx, dz), dir = Math.atan2(dx, dz);
    this.barT -= dt;
    if ((this.sumT -= dt) <= 0) this.sum = 0;
    this.staggerGuard -= dt;
    this.poise = Math.max(0, this.poise - dt * this.brain.poise * 0.09);
    this.hpLag = damp(this.hpLag, this.hp / this.maxHp, 3, dt);

    if (this.dead) {
      this.advance(dt);
      this.vel.set(0, 0, 0);
      this.deadT += dt;
      if (this.deadT > 2.8 && this.figure.group.visible && this.sink(dt)) this.figure.setVisible(false);
      this.integrate(dt, b.level);
      this.render(dt, b.level, dist);
      return;
    }
    const far = dist > 60 && !this.awake;
    this.figure.setVisible(!far);
    if (far) return;

    this.advance(dt * (this.act?.move ? this.speedK : 1));
    if (!this.awake) {
      this.guardWalk(dt);
      const near = SOULS.enemy.aggro * (this.brain.stance === 'bow' ? 1.35 : 1);
      // со спины слышит не сразу: можно подкрасться; бег выдаёт героя тут же
      this.heard = dist < SOULS.stealth.hear ? this.heard + dt * (Math.hypot(p.vel.x, p.vel.z) > SOULS.stealth.loud ? 9 : 1) : 0;
      if (!this.boss && !p.dead && p.control && (this.heard > SOULS.stealth.delay || (dist < near && Math.abs(angleDelta(this.yaw, dir)) < 1.35 && b.level.sees(this.pos, p.pos)))) this.wake(b);
    } else if (this.act) this.perform(dt, b, dist, dir);
    else this.think(dt, b, dist, dir);

    // не стоять друг в друге
    for (const e of b.enemies) {
      if (e === this || e.dead) continue;
      const ex = this.pos.x - e.pos.x, ez = this.pos.z - e.pos.z, d = Math.hypot(ex, ez), m = this.radius + e.radius + 0.25;
      if (d < m && d > 0.001) {
        this.pos.x += (ex / d) * (m - d) * 0.5;
        this.pos.z += (ez / d) * (m - d) * 0.5;
      }
    }
    const pd = this.radius + p.radius;
    if (dist < pd && dist > 0.01 && !p.dead && this.air < 0.5 && !p.invulnerable) {
      // героя не проталкиваем сквозь стены: отходит тот, кто легче
      const k = this.boss ? 0.2 : 0.6;
      this.pos.x -= (dx / dist) * (pd - dist) * k;
      this.pos.z -= (dz / dist) * (pd - dist) * k;
      p.pos.x += (dx / dist) * (pd - dist) * (1 - k);
      p.pos.z += (dz / dist) * (pd - dist) * (1 - k);
    }
    this.integrate(dt, b.level);
    // на посту медленно оглядывается, в бою не сводит глаз с героя
    const want = this.awake ? (this.act ? 0 : angleDelta(this.yaw, dir)) : Math.sin(b.time * 0.55 + this.home.x) * 0.75;
    this.lookYaw = damp(this.lookYaw, Math.max(-0.9, Math.min(0.9, want)), 6, dt);
    this.render(dt, b.level, dist);
  }

  private render(dt: number, level: Level, dist: number) {
    if (!this.figure.group.visible) return;
    this.ready = damp(this.ready, this.awake && Math.hypot(this.vel.x, this.vel.z) < 2.6 ? 1 : this.awake ? 0.35 : 0.7, 6, dt);
    this.animate(dt, level, dist < 15 || this.boss ? 0 : dist < 28 ? 1 : 2);
    this.figure.setShadow(dist < 24);
    if (this.trail) {
      if (this.trail.active) {
        this.figure.bladePoints(v0, v1);
        this.trail.push(v0, v1);
      }
      this.trail.update(dt);
    }
  }

  /** Дозор: несколько шагов в сторону, пауза, обратно */
  private guardWalk(dt: number) {
    if (!this.patrol || this.act) return void this.vel.set(0, 0, 0);
    this.patrolT -= dt;
    if (this.patrolT > 0) return this.go(this.yaw, 0, dt);
    const s = this.patrol * 2.6, a = this.homeYaw + Math.PI / 2;
    const dx = this.home.x + Math.sin(a) * s - this.pos.x, dz = this.home.z + Math.cos(a) * s - this.pos.z;
    if (Math.hypot(dx, dz) < 0.35 || this.patrolT < -7) {
      this.patrol *= -1;
      this.patrolT = rand(1.5, 4);
      return;
    }
    const d = Math.atan2(dx, dz);
    this.turn(d, 2.6, dt);
    this.go(d, Math.abs(angleDelta(this.yaw, d)) < 0.7 ? 1.05 : 0, dt);
  }

  private go(dir: number, speed: number, dt: number) {
    const k = 1 - Math.exp(-dt * 6);
    this.vel.x += (Math.sin(dir) * speed - this.vel.x) * k;
    this.vel.z += (Math.cos(dir) * speed - this.vel.z) * k;
  }

  private think(dt: number, b: Battle, dist: number, dir: number) {
    const p = b.player, br = this.brain;
    const fromHome = this.pos.distanceTo(this.home);
    if (!this.boss && (p.dead || this.returning || (fromHome > SOULS.enemy.leash && dist > 7))) {
      this.returning = true;
      const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z;
      if (Math.hypot(hx, hz) < 0.6) {
        this.awake = this.returning = false;
        this.vel.set(0, 0, 0);
        this.yaw = this.homeYaw;
        this.hp = this.maxHp;
        return;
      }
      if (!p.dead && dist < 5) this.returning = false;
      const a = Math.atan2(hx, hz);
      this.turn(a, 6, dt);
      this.go(a, br.run * 0.7, dt);
      return;
    }
    if (p.dead) {
      this.go(dir, 0, dt);
      return;
    }
    this.wait -= dt;
    this.sideT -= dt;
    if (this.sideT <= 0) {
      this.side = Math.random() < 0.5 ? 1 : -1;
      this.sideT = rand(1.4, 3.4);
    }
    this.turn(dir, this.boss ? 4.2 : 6.5, dt);
    const facing = Math.abs(angleDelta(this.yaw, dir)) < 0.5;

    // вторая фаза
    if (this.boss && this.phase2) this.rage(dt, b);

    const slot = this.boss || this.brain.stance === 'bow' || b.attackers < (soulsInput.face ? SOULS.assist.attackers : SOULS.enemy.attackers);
    if (this.wait <= 0 && slot && facing) {
      const list = this.phase2 && this.boss ? this.boss.moves2 : br.moves;
      const ok = list.map((id) => ({ id, m: move(id) })).filter(({ m }) => dist >= (m.from ?? 0) + (m.from ? this.radius : 0) && dist <= (m.to ?? 3) + this.radius * 0.6);
      if (ok.length && (br.stance !== 'bow' || b.level.sees(this.pos, p.pos))) {
        let r = Math.random() * ok.reduce((s, o) => s + (o.m.weight ?? 1), 0);
        const pick = ok.find((o) => (r -= o.m.weight ?? 1) <= 0) ?? ok[0];
        this.begin(pick.id, b);
        return;
      }
    }
    // ── шаги: сблизиться, держать дистанцию или кружить ──
    if (br.stance === 'bow') {
      if (dist < 3.4 && fromHome < 7) this.go(dir + Math.PI, br.walk * 0.8, dt);
      else if (dist > 17 || !b.level.sees(this.pos, p.pos)) this.go(dir, br.run, dt);
      else this.go(dir + (Math.PI / 2) * this.side, 0.5, dt);
      return;
    }
    const press = slot && this.wait <= 0;
    const ring = press ? 1.6 + this.radius : br.ring;
    if (dist > ring + 3) this.go(dir, br.run * this.speedK, dt);
    else if (dist > ring + 0.5) this.go(dir + 0.25 * this.side, press ? br.run * 0.75 : br.walk * 1.2, dt);
    else if (dist < ring - 0.8) this.go(dir + Math.PI - 0.5 * this.side, br.walk, dt);
    else this.go(dir + (Math.PI / 2) * this.side, br.walk * 0.85, dt);
  }

  private begin(id: MoveId, b: Battle) {
    const m = move(id);
    // прыжок приземляется туда, где герой окажется
    v0.copy(b.player.pos).addScaledVector(b.player.vel, 0.25);
    if (m.leap) {
      v1.subVectors(this.pos, v0).setY(0).normalize().multiplyScalar(1.7);
      v0.add(v1);
    }
    this.vel.set(0, 0, 0);
    this.play(m.clip, m.dur, { move: m, aim: v0, fade: 0.16 });
    if (this.boss) snd.effort(0.7);
  }

  private perform(dt: number, b: Battle, dist: number, dir: number) {
    const a = this.act!;
    this.vel.multiplyScalar(Math.exp(-dt * 9));
    const m = a.move;
    if (!m) return;
    if (a.t < (m.track ?? 0.35)) this.turn(dir, this.boss ? 3.6 : 4.6, dt);
    if (this.trail) this.trail.active = false;
    m.hits.forEach((h, i) => {
      const k = `${i}`;
      if (this.trail && a.t > h.at[0] - 0.05 && a.t < h.at[1] + 0.05) this.trail.active = true;
      // отблеск-предупреждение: золотой — можно парировать, красный — только уклониться
      if (i === 0 && !a.done.has('glint') && a.t > h.at[0] - 0.36 / a.dur) {
        a.done.add('glint');
        this.figure.bladePoints(v0, v1);
        b.fx.glow.emit({ x: v1.x, y: v1.y, z: v1.z, life: 0.28, size: 0.75 * this.scale, color: h.heavy ? 0xff3018 : 0xffd890 });
        b.fx.glow.boost(5);
        snd.glint(h.heavy);
      }
      if (!a.done.has(`s${k}`) && a.t > h.at[0] - 0.03) {
        a.done.add(`s${k}`);
        snd.swing(this.boss ? 0.5 : 0.8, dist);
      }
      if (!a.done.has(k) && a.t >= (h.at[0] + h.at[1]) / 2 - 0.02) {
        a.done.add(k);
        b.strike(this, h, this.brain.damage * (this.elite ? 1.2 : 1) * (this.phase2 ? 1.1 : 1), false);
      }
    });
    if (m.shoot && a.t > m.shoot && !a.done.has('shot')) {
      a.done.add('shot');
      b.shoot(this, this.brain.damage);
    }
    if (!a.done.has('next') && a.t > 0.74) {
      a.done.add('next');
      if (m.next && !b.player.dead && dist < 6.5 && Math.random() < (this.phase2 ? 0.95 : 0.75)) {
        this.begin(m.next[Math.floor(Math.random() * m.next.length)], b);
        return;
      }
      const [lo, hi] = SOULS.enemy.attackPause;
      this.wait = this.boss ? rand(0.55, 1.5) * (this.phase2 ? 0.7 : 1) : rand(lo, hi) * (m.shoot ? 0.7 : 1);
    }
  }

  private rage(dt: number, b: Battle) {
    this.rageT -= dt;
    if (this.rageT > 0) return;
    if (this.boss!.rage === 'volley') {
      this.rageT = rand(6, 9);
      const p = b.player.pos;
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 6.28 + Math.random(), r = i ? rand(2.6, 5.5) : 0;
        b.volley(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r, 1.7, 1.25 + i * 0.16, this.brain.damage * 0.8);
      }
      snd.horn();
    } else this.rageT = 99;
  }

  parried() {
    if (this.boss) {
      this.poise += this.brain.poise * 0.42;
      if (this.poise < this.brain.poise) {
        this.play('stagger', 0.95);
        this.wait = 0.8;
        return;
      }
      this.poise = 0;
    }
    this.play('stunned', 3);
    this.wait = 0.8;
  }

  takeHit(dmg: number, from: Fighter, b: Battle, h: Hit) {
    if (this.dead || (this.act?.clip === 'roar' && this.act.t < 0.9)) return;
    const dir = Math.atan2(from.pos.x - this.pos.x, from.pos.z - this.pos.z);
    const art = from.act?.clip === 'art', back = !art && !this.stunned && Math.abs(angleDelta(this.yaw, dir)) > 2.2;
    const crit = from.act?.clip === 'riposte' || this.stunned || back;
    if (this.stunned && from.act?.clip !== 'riposte') dmg *= 1.4;
    // удар в спину ничего не подозревающему воину
    if (!this.awake) dmg *= SOULS.stealth.damage;
    else if (back) dmg *= SOULS.backstab;
    if (!art) b.player.gain(crit ? SOULS.art.crit : SOULS.art.hit);
    this.wake(b);
    this.hp -= dmg;
    this.barT = 5;
    this.sum += dmg;
    this.sumT = 1.8;
    b.impact(this, from.pos, crit ? 'crit' : 'hit');
    this.hitReact(dir, this.boss ? 0.5 : 1);
    const push = (this.boss ? 0.5 : 2.4) * (h.dmg > 1.3 ? 1.6 : 1);
    this.push.set(-Math.sin(dir), 0, -Math.cos(dir)).multiplyScalar(push);
    if (this.hp <= 0) {
      this.kill(b);
      return;
    }
    if (this.boss && !this.phase2 && this.hp < this.maxHp * 0.55) {
      this.phase2 = true;
      this.speedK = this.boss.rage === 'fury' ? 1.22 : 1.12;
      this.poise = 0;
      this.rageT = 1;
      this.play('roar', 2.1, { fade: 0.2 });
      this.wait = 0.3;
      snd.roar();
      b.shake = 0.8;
      this.onPhase2();
      return;
    }
    if (from.act?.clip === 'riposte') {
      this.play('knockdown', this.boss ? 1.9 : 1.6, { fade: 0.08 });
      this.poise = 0;
      this.wait = 0.8;
      return;
    }
    if (this.stunned) return;
    // удар Аруаха валит с ног, а командира лишает половины равновесия
    if (h.knock && !this.boss) {
      this.yaw = dir;
      this.play('knockdown', 1.9, { fade: 0.08 });
      this.wait = 0.8;
      return;
    }
    this.poise += h.knock ? this.brain.poise * 0.5 : dmg;
    if (this.poise >= this.brain.poise && this.staggerGuard <= 0) {
      this.poise = 0;
      if (this.boss) {
        this.play('stunned', 3.4);
        snd.guardBreak();
      } else {
        this.play('stagger', 0.62, { fade: 0.05 });
        this.staggerGuard = this.spawn?.type === 'heavy' ? 2 : 0.9;
      }
      this.wait = rand(0.3, 0.9);
    }
  }

  /** quiet — пал вместе с командиром: без награды и паузы */
  kill(b: Battle, quiet = false) {
    this.hp = 0;
    this.dead = true;
    this.barT = 1.2;
    if (this.trail) this.trail.active = false;
    const front = Math.abs(angleDelta(this.yaw, Math.atan2(b.player.pos.x - this.pos.x, b.player.pos.z - this.pos.z))) < 1.4;
    this.play(!this.boss && front && Math.random() < 0.55 ? 'deathBack' : 'death', this.boss ? 2.6 : 1.7, { stay: true, fade: 0.08 });
    v0.copy(this.pos);
    b.fx.spirit(v0, this.boss ? 120 : 26, 0xffd27a, this.boss ? 1.4 : 0.6);
    if (quiet) return;
    b.player.gain(SOULS.art.kill);
    b.freeze = this.boss ? 0.5 : 0.1;
    snd.fall();
    b.onKill(this);
  }

  override dispose() {
    super.dispose();
    this.trail?.mesh.removeFromParent();
    this.trail?.dispose();
  }
}
