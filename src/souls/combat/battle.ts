// Правила боя: кто кого достал, эффекты попаданий, стрелы, «стоп-кадр» и тряска.
import * as THREE from 'three';
import { SOULS } from '../../config';
import { merge, rod } from '../actors/gear';
import type { Materials } from '../engine/materials';
import { angleDelta } from '../engine/noise';
import type { Particles } from '../engine/particles';
import { snd } from '../audio';
import type { Level } from '../world/level';
import type { Enemy } from './enemy';
import type { Fighter } from './fighter';
import type { Hit } from './moves';
import type { Player } from './player';

const v = new THREE.Vector3(), w = new THREE.Vector3(), d = new THREE.Vector3();

interface Arrow { pos: THREE.Vector3; vel: THREE.Vector3; dmg: number; life: number; stuck: boolean }
interface Volley { x: number; z: number; r: number; t: number; dmg: number; ring: THREE.Mesh; fell: boolean }

export class Battle {
  enemies: Enemy[] = [];
  player!: Player;
  /** замедление времени при попадании */
  freeze = 0;
  /** сколько ещё длится замедление после идеального кувырка */
  slowT = 0;
  shake = 0;
  time = 0;
  /** слоты нападающих */
  private arrows: Arrow[] = [];
  private arrowMesh: THREE.InstancedMesh;
  private volleys: Volley[] = [];
  private ringGeo = new THREE.RingGeometry(0.9, 1, 40).rotateX(-Math.PI / 2);
  private mt = new THREE.Matrix4();
  onKill: (e: Enemy) => void = () => undefined;

  constructor(readonly level: Level, readonly fx: Particles, m: Materials, private scene: THREE.Scene) {
    const g = merge([rod([0, 0, -0.4], [0, 0, 0.4], 0.008, 0.008, 5), new THREE.ConeGeometry(0.02, 0.08, 5).rotateX(Math.PI / 2).translate(0, 0, 0.44), new THREE.BoxGeometry(0.06, 0.004, 0.13).translate(0, 0, -0.34), new THREE.BoxGeometry(0.004, 0.06, 0.13).translate(0, 0, -0.34)]);
    this.arrowMesh = new THREE.InstancedMesh(g, m.plain(0x9a7e54, 0.8), 48);
    this.arrowMesh.count = 0;
    this.arrowMesh.frustumCulled = false;
    this.arrowMesh.castShadow = true;
    scene.add(this.arrowMesh);
  }

  /** Окно удара: проверить всех, кого он может достать */
  strike(from: Fighter, h: Hit, power: number, byPlayer: boolean) {
    from.forward(d);
    const targets: Fighter[] = byPlayer ? this.enemies : [this.player];
    let any = false;
    const cx = from.pos.x + d.x * h.range, cz = from.pos.z + d.z * h.range;
    for (const t of targets) {
      if (t.dead || Math.abs(t.pos.y - from.pos.y) > 2.4) continue;
      const dx = t.pos.x - from.pos.x, dz = t.pos.z - from.pos.z, dist = Math.hypot(dx, dz);
      const inArc = dist < h.range + t.radius && (dist < 0.9 || Math.abs(angleDelta(from.yaw, Math.atan2(dx, dz))) < h.arc);
      const inAoe = h.aoe !== undefined && Math.hypot(t.pos.x - cx, t.pos.z - cz) < h.aoe + t.radius;
      if (!inArc && !inAoe) continue;
      any = true;
      if (byPlayer) (t as Enemy).takeHit(h.dmg * power, from, this, h);
      else this.player.takeHit(h.dmg * power, from.pos, this, h, from as Enemy);
    }
    if (h.aoe) {
      const y = this.level.heightAt(cx, cz);
      this.fx.dust(cx, y, cz, 26, h.aoe * 2.4, this.level.def.look.fogColor, 0.5, 0.9);
      this.shake = Math.max(this.shake, 0.55);
      snd.slam();
    }
    return any;
  }

  /** Искры и звук в точке контакта */
  impact(at: Fighter, from: THREE.Vector3, kind: 'hit' | 'block' | 'parry' | 'crit') {
    at.figure.chestPoint(v);
    w.subVectors(from, v).setY(0).normalize();
    v.addScaledVector(w, at.radius * 0.8);
    v.y += 0.05;
    if (kind === 'parry') {
      this.fx.sparks(v, w, 46, 0xffe2a0);
      this.freeze = 0.16;
      this.shake = Math.max(this.shake, 0.4);
      snd.parry();
    } else if (kind === 'block') {
      this.fx.sparks(v, w, 18);
      this.shake = Math.max(this.shake, 0.18);
      snd.block();
    } else {
      this.fx.sparks(v, w.negate(), kind === 'crit' ? 44 : 20, kind === 'crit' ? 0xffd890 : 0xffa050);
      this.fx.dust(v.x, v.y, v.z, kind === 'crit' ? 10 : 5, 1.2, 0x8a7660, 0.35, 0.3);
      this.freeze = kind === 'crit' ? 0.2 : 0.07;
      this.shake = Math.max(this.shake, kind === 'crit' ? 0.5 : 0.2);
      if (kind === 'crit') snd.crit();
      else snd.hit();
    }
  }

  /** Сколько врагов сейчас нападает (остальные кружат и ждут) */
  get attackers() {
    let n = 0;
    for (const e of this.enemies) if (!e.dead && e.attacking) n++;
    return n;
  }

  shoot(from: Fighter, dmg: number) {
    from.figure.handPoint(v);
    const p = this.player;
    // небольшое упреждение: от стрелы можно уйти, сменив направление
    const dist = v.distanceTo(p.pos), T = dist / 21;
    w.set(p.pos.x + p.vel.x * T * 0.6, p.pos.y + 1.15, p.pos.z + p.vel.z * T * 0.6);
    const a: Arrow = { pos: v.clone(), vel: w.sub(v).normalize().multiplyScalar(21).clone(), dmg, life: 6, stuck: false };
    a.vel.y += 9.8 * 0.18 * T;
    this.arrows.push(a);
    if (this.arrows.length > 48) this.arrows.shift();
    snd.bow();
  }

  /** Град стрел: круг на земле предупреждает, куда они упадут */
  volley(x: number, z: number, r: number, delay: number, dmg: number) {
    const ring = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ color: 0xff5a24, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    ring.position.set(x, this.level.heightAt(x, z) + 0.07, z);
    this.scene.add(ring);
    this.volleys.push({ x, z, r, t: delay, dmg, ring, fell: false });
  }

  update(dt: number) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - dt * 1.7);
    const p = this.player;
    for (const a of this.arrows) {
      a.life -= dt;
      if (a.stuck) continue;
      a.vel.y -= 9.8 * 0.36 * dt;
      a.pos.addScaledVector(a.vel, dt);
      const dy = a.pos.y - p.pos.y;
      if (!p.dead && Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) < 0.45 && dy > 0.05 && dy < 1.9) {
        v.copy(a.pos).addScaledVector(a.vel, -0.1);
        if (p.takeHit(a.dmg, v, this, { at: [0, 1], dmg: 1, range: 0, arc: 0 }, null) !== 'dodge') {
          a.life = 0;
          continue;
        }
      }
      if (a.pos.y < this.level.heightAt(a.pos.x, a.pos.z) + 0.05 || this.level.edge(a.pos.x, a.pos.z) > (this.level.def.walled ? 0 : 3)) {
        a.stuck = true;
        a.life = Math.min(a.life, 3);
      }
    }
    this.arrows = this.arrows.filter((a) => a.life > 0);
    this.arrowMesh.count = this.arrows.length;
    this.arrows.forEach((a, i) => {
      this.mt.lookAt(v.copy(a.vel), w.set(0, 0, 0), THREE.Object3D.DEFAULT_UP).setPosition(a.pos);
      this.arrowMesh.setMatrixAt(i, this.mt);
    });
    this.arrowMesh.instanceMatrix.needsUpdate = true;

    for (const q of this.volleys) {
      q.t -= dt;
      const mat = q.ring.material as THREE.MeshBasicMaterial;
      if (q.t > 0) {
        const k = Math.min(1, 1.4 - q.t);
        q.ring.scale.setScalar(q.r * Math.max(0.15, k));
        mat.opacity = 0.4 + 0.5 * Math.abs(Math.sin(q.t * 9));
        if (q.t < 0.3)
          for (let i = 0; i < 2; i++) {
            const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * q.r, y = q.ring.position.y;
            this.fx.glow.emit({ x: q.x + Math.cos(a) * r, y: y + q.t * 26 + 0.3, z: q.z + Math.sin(a) * r, vy: -26, life: q.t + 0.02, size: 0.09, color: 0xff8a3a });
          }
      } else if (!q.fell) {
        q.fell = true;
        const y = q.ring.position.y;
        this.fx.dust(q.x, y, q.z, 14, q.r * 1.6, 0x4a3a30, 0.5, 0.7);
        for (let i = 0; i < 26; i++) {
          const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * q.r;
          this.fx.glow.emit({ x: q.x + Math.cos(a) * r, y: y + 0.1, z: q.z + Math.sin(a) * r, vy: 1.5 + Math.random() * 3, life: 0.4 + Math.random() * 0.7, size: 0.08, color: 0xff7a2a, gravity: 4 });
        }
        this.shake = Math.max(this.shake, 0.22);
        snd.hit();
        if (!p.dead && Math.hypot(p.pos.x - q.x, p.pos.z - q.z) < q.r + 0.2) p.takeHit(q.dmg, v.set(q.x, y, q.z), this, { at: [0, 1], dmg: 1, range: 0, arc: 0, heavy: true }, null);
      } else mat.opacity -= dt * 3;
      if (q.fell && mat.opacity <= 0) {
        q.ring.removeFromParent();
        mat.dispose();
      }
    }
    this.volleys = this.volleys.filter((q) => !q.fell || (q.ring.material as THREE.MeshBasicMaterial).opacity > 0);
  }

  clear() {
    this.arrows = [];
    this.arrowMesh.count = 0;
    this.volleys.forEach((q) => {
      q.ring.removeFromParent();
      (q.ring.material as THREE.Material).dispose();
    });
    this.volleys = [];
  }

  dispose() {
    this.clear();
    this.arrowMesh.geometry.dispose();
    this.arrowMesh.dispose();
    this.ringGeo.dispose();
    this.arrowMesh.removeFromParent();
  }

  get assist() {
    return SOULS.assist;
  }
}
