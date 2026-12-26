// Камера от третьего лица: вращение вокруг героя, захват цели, обход стен, тряска, постановочные планы.
import * as THREE from 'three';
import { SOULS } from '../config';
import { soulsInput } from '../input/soulsInput';
import { fbm, angleDelta, clamp, damp } from './engine/noise';
import type { Level } from './world/level';
import type { Player } from './combat/player';

const C = SOULS.camera;
const look = new THREE.Vector3(), want = new THREE.Vector3(), pivot = new THREE.Vector3();

export interface Shot { from: THREE.Vector3; to: THREE.Vector3; fov?: number }

export class Rig {
  readonly cam = new THREE.PerspectiveCamera(C.fov, 1, 0.12, 900);
  yaw = 0;
  pitch = 0.18;
  private dist: number = C.dist;
  private y = 0;
  /** смещение вбок: при захвате цели больше, чтобы герой не закрывал врага */
  private side: number = C.side;
  private focus = new THREE.Vector3();
  private t = 0;
  /** постановочный план (катсцена): откуда и куда смотреть, с плавным наездом */
  private shot: { a: Shot; b: Shot; t: number; dur: number } | null = null;

  resize(aspect: number) {
    this.cam.aspect = aspect;
    // на узких экранах телефона угол шире
    this.cam.fov = aspect < 1.2 ? 72 : C.fov;
    this.cam.updateProjectionMatrix();
  }

  snap(p: Player) {
    this.yaw = p.yaw;
    this.pitch = 0.16;
    this.y = p.pos.y;
    this.focus.copy(p.pos);
    this.dist = C.dist;
    this.shot = null;
  }

  play(a: Shot, b: Shot, dur: number) {
    this.shot = { a, b, t: 0, dur };
  }

  release(p?: Player) {
    if (this.shot && p) this.yaw = p.yaw;
    this.shot = null;
  }

  update(dt: number, p: Player, level: Level, shake: number, bossScale = 1) {
    this.t += dt;
    const inp = soulsInput.look(dt);
    const cam = this.cam;
    if (this.shot) {
      const s = this.shot;
      s.t += dt;
      const k = clamp(s.t / s.dur, 0, 1), e = k * k * (3 - 2 * k);
      cam.position.lerpVectors(s.a.from, s.b.from, e);
      cam.position.y = Math.max(cam.position.y, level.heightAt(cam.position.x, cam.position.z) + 0.35);
      look.lerpVectors(s.a.to, s.b.to, e);
      cam.lookAt(look);
      this.sway(shake, 0.35);
      return;
    }
    const lock = p.lock;
    if (lock) {
      const dx = lock.pos.x - p.pos.x, dz = lock.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      const to = Math.atan2(dx, dz);
      this.yaw += angleDelta(this.yaw, to) * (1 - Math.exp(-dt * (d < 1.6 ? 2 : 6)));
      const tall = lock.scale > 1.25 ? 0.05 : 0;
      this.pitch = damp(this.pitch, clamp(0.23 - tall + Math.atan2(p.pos.y - lock.pos.y, Math.max(3, d)) * 0.6, -0.2, 0.6), 4, dt);
    } else {
      this.yaw -= inp.x;
      this.pitch = clamp(this.pitch + inp.y, -0.62, 1.05);
      const mv = soulsInput.move();
      const v = Math.hypot(p.vel.x, p.vel.z);
      if (soulsInput.face && p.control) {
        // голова влево/вправо поворачивает камеру
        this.yaw -= mv.x * 1.9 * dt;
        this.pitch = damp(this.pitch, 0.16, 2, dt);
      } else if (v > 2 && !inp.x && p.control) {
        // на бегу камера мягко заходит за спину
        this.yaw -= mv.x * 0.75 * dt;
      }
    }
    this.focus.x = damp(this.focus.x, p.pos.x, 16, dt);
    this.focus.z = damp(this.focus.z, p.pos.z, 16, dt);
    this.y = damp(this.y, p.pos.y, 9, dt);
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const far = C.dist * (lock ? 1.1 + (bossScale - 1) * 1.1 : 1) + (Math.hypot(p.vel.x, p.vel.z) > 5 ? 0.35 : 0);
    this.side = damp(this.side, lock ? C.side * 2.3 : C.side, 4, dt);
    const side = this.side;
    pivot.set(this.focus.x - cy * side * 0.6, this.y + C.height + (lock ? 0.16 : 0), this.focus.z + sy * side * 0.6);
    want.set(pivot.x - sy * cp * far - cy * side * 0.4, pivot.y + sp * far, pivot.z - cy * cp * far + sy * side * 0.4);
    const free = level.cameraFree(pivot, want) * far;
    // приближается быстро, отъезжает плавно
    this.dist = free < this.dist ? damp(this.dist, free, 26, dt) : damp(this.dist, free, 3.2, dt);
    cam.position.lerpVectors(pivot, want, this.dist / far);
    cam.position.y = Math.max(cam.position.y, level.heightAt(cam.position.x, cam.position.z) + 0.25);
    look.copy(pivot);
    if (lock) {
      lock.figure.chestPoint(want);
      look.lerp(want, 0.42);
      look.y = Math.max(look.y, pivot.y - 0.5);
    }
    cam.lookAt(look.x + sy * 3 * (lock ? 0 : 1), look.y - Math.sin(this.pitch) * 3 * (lock ? 0 : 1), look.z + cy * 3 * (lock ? 0 : 1));
    this.sway(shake, 1);
  }

  private sway(shake: number, k: number) {
    const s = shake * shake * 0.09, t = this.t * 17;
    const cam = this.cam;
    cam.rotateX(fbm(t, 1.3, 0, 2) * s + fbm(this.t * 0.35, 4, 0, 2) * 0.006 * k);
    cam.rotateY(fbm(t, 7.7, 0, 2) * s + fbm(this.t * 0.3, 9, 0, 2) * 0.006 * k);
    cam.rotateZ(fbm(t, 3.1, 5, 2) * s * 0.7);
    cam.updateMatrixWorld();
  }
}
