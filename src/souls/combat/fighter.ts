// Боец: положение, скорость, анимация (походка + действие + плавные переходы) и здоровье. Общая основа героя и врагов.
import * as THREE from 'three';
import { CLIPS, sample, type Clip, type ClipId } from '../actors/clips';
import { Figure } from '../actors/figure';
import { KIT, type KitId } from '../actors/looks';
import { blend, F, gait, gaitRate, POSE_SIZE, STANCE, type Pose, type StanceId } from '../actors/pose';
import type { Materials } from '../engine/materials';
import { angleDelta, clamp, damp } from '../engine/noise';
import type { Level } from '../world/level';
import type { Move } from './moves';

export interface Act {
  clip: ClipId;
  t: number;
  dur: number;
  move?: Move;
  /** номера уже сработавших окон удара и «сделано один раз» */
  done: Set<string>;
  upper: boolean;
  /** остановить время анимации (заряд, поза на земле) */
  hold: boolean;
  stay: boolean;
  from: THREE.Vector3;
  aim: THREE.Vector3;
}

const TAU = Math.PI * 2;
const tmpA = new Float32Array(POSE_SIZE), tmpB = new Float32Array(POSE_SIZE);

export class Fighter {
  readonly figure: Figure;
  readonly pos = new THREE.Vector3();
  readonly vel = new THREE.Vector3();
  yaw = 0;
  hp = 1;
  maxHp = 1;
  readonly radius: number;
  readonly scale: number;
  act: Act | null = null;
  stance: Pose;
  /** щит поднят: 0..1 */
  guardW = 0;
  guardPose: Pose | null = null;
  /** 1 — оружие наготове, 0 — свободный бег */
  ready = 1;
  dead = false;
  /** отскок от удара */
  readonly push = new THREE.Vector3();
  flinch = 0;
  private flinchYaw = 0;
  private phase = Math.random();
  private breath = Math.random() * 6;
  private pose = new Float32Array(POSE_SIZE);
  private snap = new Float32Array(POSE_SIZE);
  private snapW = 0;
  private snapT = 0.1;
  private gone = 0;
  lookYaw = 0;
  lookPitch = 0;
  /** прыжок: высота над землёй */
  air = 0;
  /** свои варианты анимаций (например, парирование без щита) */
  alt: Partial<Record<ClipId, Clip>> = {};
  private leanF = 0;
  private leanS = 0;
  private lastV = 0;
  private lastYaw = 0;
  onStep: ((heavy: boolean) => void) | null = null;

  constructor(readonly kit: KitId, m: Materials, scene: THREE.Scene, detail: number, stance: StanceId) {
    const k = KIT[kit];
    this.scale = (k.look as { scale?: number }).scale ?? 1;
    this.radius = 0.36 * this.scale;
    this.figure = new Figure({ ...k, detail }, m);
    this.stance = STANCE[stance];
    this.pose.set(this.stance);
    scene.add(this.figure.group, ...this.figure.extras);
  }

  place(x: number, z: number, yaw: number, level: Level) {
    this.pos.set(x, level.heightAt(x, z), z);
    this.yaw = yaw;
    this.vel.set(0, 0, 0);
    this.push.set(0, 0, 0);
    this.air = 0;
    this.gone = 0;
    this.act = null;
    this.snapW = 0;
    this.figure.group.position.copy(this.pos);
    this.figure.group.rotation.y = yaw;
    this.figure.apply(this.stance);
    this.figure.resetCape();
  }

  play(clip: ClipId, dur: number, o: { move?: Move; upper?: boolean; fade?: number; stay?: boolean; aim?: THREE.Vector3 } = {}): Act {
    this.capture(o.fade ?? 0.1);
    this.act = { clip, t: 0, dur, move: o.move, done: new Set(), upper: !!o.upper, hold: false, stay: !!o.stay, from: this.pos.clone(), aim: (o.aim ?? this.pos).clone() };
    return this.act;
  }

  stop(fade = 0.18) {
    if (!this.act) return;
    this.capture(fade);
    this.act = null;
  }

  private capture(t: number) {
    this.snap.set(this.pose);
    // полный оборот = исходное положение
    for (const i of [F.roll, F.spin]) {
      let v = this.snap[i] % TAU;
      if (v > Math.PI) v -= TAU;
      this.snap[i] = v;
    }
    this.snapW = 1;
    this.snapT = t;
  }

  hitReact(fromYaw: number, k = 1) {
    this.flinch = k;
    this.flinchYaw = fromYaw - this.yaw;
  }

  /** Развернуться к направлению с ограниченной скоростью */
  turn(to: number, rate: number, dt: number) {
    const d = angleDelta(this.yaw, to), m = rate * dt;
    this.yaw += clamp(d, -m, m);
  }

  forward(out: THREE.Vector3) {
    return out.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
  }

  /** Сдвиг за кадр: скорость, шаг приёма, отбрасывание, прыжок */
  integrate(dt: number, level: Level) {
    const a = this.act;
    let sx = this.vel.x * dt + this.push.x * dt, sz = this.vel.z * dt + this.push.z * dt;
    const k = Math.exp(-dt * 7);
    this.push.multiplyScalar(k);
    this.air = 0;
    if (a?.move) {
      const m = a.move;
      if (m.step) {
        const [t0, t1, dist] = m.step;
        const p = (t: number) => clamp((t - t0) / (t1 - t0), 0, 1);
        const ds = (p(a.t) - p(a.t - dt / a.dur)) * dist;
        sx += Math.sin(this.yaw) * ds;
        sz += Math.cos(this.yaw) * ds;
      }
      if (m.leap) {
        const [t0, t1] = m.leap, u = clamp((a.t - t0) / (t1 - t0), 0, 1), prev = clamp((a.t - dt / a.dur - t0) / (t1 - t0), 0, 1);
        if (u > 0 && u < 1) this.air = Math.sin(u * Math.PI) * 2.6;
        sx += (a.aim.x - a.from.x) * (u - prev);
        sz += (a.aim.z - a.from.z) * (u - prev);
      }
    }
    // длинный шаг делим, чтобы не проскочить стену
    const n = Math.max(1, Math.ceil(Math.hypot(sx, sz) / 0.25));
    for (let i = 0; i < n; i++) {
      this.pos.x += sx / n;
      this.pos.z += sz / n;
      level.resolve(this.pos, this.radius);
    }
    this.pos.y = level.heightAt(this.pos.x, this.pos.z);
  }

  /** Время действия идёт вперёд. true — действие закончилось */
  advance(dt: number): boolean {
    const a = this.act;
    if (!a || a.hold) return false;
    a.t += dt / a.dur;
    if (a.t < 1) return false;
    if (a.stay) {
      a.t = 1;
      return false;
    }
    this.stop();
    return true;
  }

  animate(dt: number, level: Level, lod = 0) {
    const v = Math.hypot(this.vel.x, this.vel.z);
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    const dz = v > 0.05 ? (this.vel.x * s + this.vel.z * c) / v : 1, dx = v > 0.05 ? (this.vel.x * c - this.vel.z * s) / v : 0;
    const before = this.phase * 2;
    this.phase += gaitRate(v / this.scale) * dt;
    if (Math.floor(before) !== Math.floor(this.phase * 2) && v > 0.8 && (!this.act || this.act.upper)) this.onStep?.(v > 3);
    this.breath += dt * (this.ready > 0.5 ? 1.25 : 1);
    gait(tmpA, this.stance, v / this.scale, dx, dz, this.phase, this.ready, this.breath);
    if (this.guardPose && this.guardW > 0.01) blend(tmpA, tmpA, this.guardPose, this.guardW, true);
    const p = this.pose;
    if (this.act) {
      sample(this.alt[this.act.clip] ?? CLIPS[this.act.clip], this.act.t, tmpB);
      if (this.act.upper) blend(p, tmpA, tmpB, 1, true);
      else p.set(tmpB);
    } else p.set(tmpA);
    // вес тела: наклон при разгоне и торможении, крен в повороте
    const free = !this.act || this.act.upper, h = Math.max(dt, 1e-3), fv = v * dz;
    this.leanF = damp(this.leanF, free ? clamp((fv - this.lastV) / h, -14, 14) * 0.016 : 0, 7, dt);
    this.leanS = damp(this.leanS, free ? clamp((angleDelta(this.lastYaw, this.yaw) / h) * v, -22, 22) * 0.009 : 0, 7, dt);
    this.lastV = fv;
    this.lastYaw = this.yaw;
    p[F.hipR] += this.leanF;
    p[F.head] -= this.leanF * 0.7;
    p[F.hipR + 2] -= this.leanS;
    p[F.head + 2] += this.leanS * 0.6;
    if (this.snapW > 0) {
      const w = this.snapW * this.snapW * (3 - 2 * this.snapW);
      blend(p, p, this.snap, w);
      this.snapW = Math.max(0, this.snapW - dt / this.snapT);
    }
    if (this.flinch > 0.01) {
      const f = this.flinch, sx = Math.sin(this.flinchYaw), cz = Math.cos(this.flinchYaw);
      tmpA.set(p);
      tmpA[F.spine] += cz * 0.28 * f;
      tmpA[F.chest] += cz * 0.24 * f;
      tmpA[F.chest + 2] -= sx * 0.3 * f;
      tmpA[F.head] -= cz * 0.3 * f;
      tmpA[F.hip + 1] -= 0.03 * f;
      this.flinch = Math.max(0, f - dt * 4.2);
    }
    const out = this.flinch > 0.01 ? tmpA : p;
    const g = this.figure.group;
    g.position.set(this.pos.x, this.pos.y + this.air - this.gone, this.pos.z);
    g.rotation.y = this.yaw;
    if (lod < 1) {
      // стопы повторяют рельеф
      const L = this.figure.footLift;
      for (let i = 0; i < 2; i++) {
        const at = i ? F.fR : F.fL, fx = out[at] * this.scale, fz = out[at + 2] * this.scale;
        const h = level.heightAt(this.pos.x + fx * c + fz * s, this.pos.z - fx * s + fz * c) - this.pos.y;
        L[i] = damp(L[i], clamp(h / this.scale, -0.12, 0.25), 18, dt);
      }
    }
    this.figure.apply(out, this.lookYaw, this.lookPitch);
    if (lod < 2) this.figure.secondary(Math.min(dt, 1 / 30), this.pos.y + 0.03);
    else g.updateMatrixWorld(true);
  }

  /** Погружение в землю после гибели */
  sink(dt: number) {
    this.gone += dt * 0.55;
    return this.gone > 0.75;
  }

  dispose() {
    this.figure.dispose();
  }
}
