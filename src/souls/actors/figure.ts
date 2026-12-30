// Воин целиком: скелет, одежда, снаряжение, плащ. По позе (pose.ts) ставит кости: руки и ноги — обратной кинематикой.
import * as THREE from 'three';
import type { Materials } from '../engine/materials';
import { buildBody, type Look } from './body';
import { Cape } from './cape';
import { helmet, plume, shield, weapon, type Prop, type ShieldShape, type WeaponId, type WeaponModel } from './gear';
import { F, type Pose } from './pose';
import { ANKLE, ARM_DIR, B, BIND, BONES, createSkeleton, FORE_ARM, PARENT, SHIN, THIGH, UPPER_ARM } from './rig';

const V = THREE.Vector3, Q = THREE.Quaternion;
type Vec = THREE.Vector3;

const BODY = new THREE.Sphere(new V(0, 0.95, 0), 2.1);
const PIVOT = new V(0, 0.52, 0);
const m4 = new THREE.Matrix4();
const e1 = new THREE.Euler(0, 0, 0, 'YXZ');
const X = new V(), Y = new V(), Z = new V();

/** Поворот, переводящий пару (главная ось a0, вторая b0) в (a, b) */
function basis(out: THREE.Matrix4, a: Vec, b: Vec) {
  X.copy(a).normalize();
  Z.crossVectors(X, b);
  if (Z.lengthSq() < 1e-6) Z.crossVectors(X, Math.abs(X.y) < 0.9 ? Y.set(0, 1, 0) : Y.set(0, 0, 1));
  Z.normalize();
  Y.crossVectors(Z, X);
  return out.makeBasis(X, Y, Z);
}
class Frame {
  private inv = new THREE.Matrix4();
  constructor(a0: Vec, b0: Vec) {
    this.inv.copy(basis(m4, a0, b0)).transpose();
  }
  quat(out: THREE.Quaternion, a: Vec, b: Vec) {
    return out.setFromRotationMatrix(basis(m4, a, b).multiply(this.inv));
  }
}
const BACK = new V(0, 0, -1), FWD = new V(0, 0, 1), DOWN = new V(0, -1, 0);
const ARM_F = { L: new Frame(ARM_DIR.L, BACK), R: new Frame(ARM_DIR.R, BACK) };
const HAND_F = { L: new Frame(FWD, ARM_DIR.L), R: new Frame(FWD, ARM_DIR.R) };
const LEG_F = new Frame(DOWN, FWD);

const tDir = new V(), tPole = new V(), tA = new V(), tB = new V(), tC = new V();

/** Двухзвенная IK: возвращает положение «локтя» и корректирует цель, если не дотянуться */
function solve2(root: Vec, target: Vec, pole: Vec, l1: number, l2: number, joint: Vec, bend: Vec) {
  tDir.subVectors(target, root);
  let d = tDir.length() || 1e-4;
  const max = (l1 + l2) * 0.998, min = Math.abs(l1 - l2) + 0.06;
  tDir.divideScalar(d);
  if (d > max || d < min) {
    d = Math.min(max, Math.max(min, d));
    target.copy(root).addScaledVector(tDir, d);
  }
  bend.copy(pole).addScaledVector(tDir, -pole.dot(tDir)).normalize();
  const cos = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d);
  const a = Math.min(1, Math.max(-1, cos));
  joint.copy(root).addScaledVector(tDir, l1 * a).addScaledVector(bend, l1 * Math.sqrt(1 - a * a));
}

export interface FigureOptions {
  look: Look;
  weapon: WeaponId;
  shield?: { color: number; trim: number; shape?: ShieldShape };
  /** вторая рука держит древко на таком расстоянии от первой */
  twoHand?: number;
  detail: number;
}

export class Figure {
  readonly group = new THREE.Group();
  readonly weapon: WeaponModel;
  private inner = new THREE.Group();
  private bones: THREE.Bone[];
  private P = Array.from({ length: BONES }, () => new V());
  private R = Array.from({ length: BONES }, () => new Q());
  private plume: { obj: THREE.Object3D; v: THREE.Vector2; a: THREE.Vector2; prev: Vec } | null = null;
  private cape: Cape | null = null;
  private hand: THREE.Object3D;
  private meshes: THREE.Mesh[] = [];
  private flask: THREE.Mesh;
  /** Поправка высоты стоп под рельеф [левая, правая] */
  footLift = [0, 0];

  constructor(private o: FigureOptions, m: Materials) {
    const { bones, skeleton } = createSkeleton();
    this.bones = bones;
    this.inner.add(bones[0]);
    this.group.add(this.inner);
    this.group.scale.setScalar(o.look.scale ?? 1);
    for (const p of buildBody(o.look, m, o.detail)) {
      const s = new THREE.SkinnedMesh(p.geometry, p.material);
      s.bind(skeleton, new THREE.Matrix4());
      this.add(s);
      this.inner.add(s);
    }
    const attach = (props: Prop[], bone: number, bindSpace: boolean, q?: THREE.Quaternion, at?: Vec) => {
      const g = new THREE.Group();
      for (const p of props) {
        const mesh = new THREE.Mesh(p.geometry, p.material);
        if (bindSpace) mesh.position.copy(BIND[bone]).negate();
        this.add(mesh);
        g.add(mesh);
      }
      if (q) g.quaternion.copy(q);
      if (at) g.position.copy(at);
      bones[bone].add(g);
      return g;
    };
    const h = helmet(o.look, m);
    attach(h.props, B.head, true);
    if (h.plumeAt && o.look.plume !== undefined) {
      const obj = attach([plume(o.look.plume, m)], B.head, false, undefined, h.plumeAt.clone().sub(BIND[B.head]));
      this.plume = { obj, v: new THREE.Vector2(), a: new THREE.Vector2(), prev: new V() };
    }
    // оружие: лезвие смотрит от предплечья
    this.weapon = weapon(o.weapon, m);
    const right = o.weapon !== 'bow';
    const d = right ? ARM_DIR.R : ARM_DIR.L;
    this.hand = attach(this.weapon.props, right ? B.haR : B.haL, false, new Q().setFromAxisAngle(new V(0, 0, 1), right ? -Math.PI / 4 : Math.PI / 4), d.clone().multiplyScalar(0.075));
    if (o.shield) {
      const n = new V(Math.SQRT1_2, Math.SQRT1_2, 0);
      attach(shield(o.shield.color, o.shield.trim, m, o.shield.shape), B.haL, false, new Q().setFromUnitVectors(new V(0, 1, 0), n), n.clone().multiplyScalar(0.055).addScaledVector(ARM_DIR.L, -0.03));
    }
    // торсық — кожаная фляга с қымызом: видна только когда герой пьёт
    const fg = new THREE.SphereGeometry(0.05, 12, 10).scale(1, 1.25, 0.7).translate(0, 0, 0.05);
    this.flask = new THREE.Mesh(fg, m.plain(0x6a3d1c, 0.6));
    this.flask.position.copy(ARM_DIR.L).multiplyScalar(0.09);
    this.flask.visible = false;
    bones[B.haL].add(this.flask);

    if (o.look.cape !== undefined) {
      this.cape = new Cape(m.body(o.look.furCollar !== undefined ? 'fur' : 'cloth', o.look.cape), (o.look.scale ?? 1) * (o.look.bulk ?? 1), o.look.scale ?? 1);
      this.cape.mesh.castShadow = true;
    }
  }

  private add(m: THREE.Mesh) {
    m.castShadow = true;
    m.receiveShadow = true;
    // габариты скиннинга меняются, но воин всегда помещается в эту сферу: камера и карта теней отсекают его сами
    if (m instanceof THREE.SkinnedMesh) m.boundingSphere = BODY;
    this.meshes.push(m);
  }

  /** Плащ живёт в мировых координатах, его нужно добавить в сцену отдельно */
  get extras(): THREE.Object3D[] {
    return this.cape ? [this.cape.mesh] : [];
  }

  setShadow(on: boolean) {
    for (const m of this.meshes) m.castShadow = on;
  }

  setVisible(on: boolean) {
    this.group.visible = on;
    if (this.cape) this.cape.mesh.visible = on;
  }

  showFlask(on: boolean) {
    this.flask.visible = on;
  }

  /** Концы клинка в мире (для следа и попаданий) */
  bladePoints(base: Vec, tip: Vec) {
    this.hand.localToWorld(base.set(0, 0, this.weapon.base));
    this.hand.localToWorld(tip.set(0, 0, this.weapon.tip));
  }

  headPoint(out: Vec) {
    return this.bones[B.head].getWorldPosition(out).setY(out.y + 0.12);
  }

  chestPoint(out: Vec) {
    return this.bones[B.chest].getWorldPosition(out);
  }

  handPoint(out: Vec) {
    return this.bones[B.haL].getWorldPosition(out);
  }

  apply(p: Pose, lookYaw = 0, lookPitch = 0) {
    const { P, R } = this;
    const euler = (i: number) => e1.set(p[i], p[i + 1], p[i + 2]);
    P[B.hips].set(p[0], BIND[B.hips].y + p[1], p[2]);
    R[B.hips].setFromEuler(euler(F.hipR));
    const chain = (b: number, par: number, q: THREE.Quaternion | null) => {
      P[b].copy(BIND[b]).sub(BIND[par]).applyQuaternion(R[par]).add(P[par]);
      R[b].copy(R[par]);
      if (q) R[b].multiply(q);
    };
    const q = tQ;
    chain(B.spine, B.hips, q.setFromEuler(euler(F.spine)));
    chain(B.chest, B.spine, q.setFromEuler(euler(F.chest)));
    e1.set(p[F.head] * 0.4 + lookPitch * 0.4, (p[F.head + 1] + lookYaw) * 0.4, p[F.head + 2] * 0.4);
    chain(B.neck, B.chest, q.setFromEuler(e1));
    e1.set(p[F.head] * 0.6 + lookPitch * 0.6, (p[F.head + 1] + lookYaw) * 0.6, p[F.head + 2] * 0.6);
    chain(B.head, B.neck, q.setFromEuler(e1));

    // руки
    this.arm('R', p, F.hR, F.wR, p[F.eR]);
    if (this.o.twoHand) {
      // левая кисть — на древке
      const w = tA.set(p[F.wR], p[F.wR + 1], p[F.wR + 2]).normalize().applyQuaternion(R[B.chest]);
      const grip = tB.copy(P[B.haR]).addScaledVector(w, this.o.twoHand);
      this.armTo('L', grip, w, p[F.eL]);
    } else this.arm('L', p, F.hL, F.wL, p[F.eL]);

    // ноги
    this.leg('L', p, F.fL, p[F.pL], this.footLift[0]);
    this.leg('R', p, F.fR, p[F.pR], this.footLift[1]);

    for (let i = 0; i < BONES; i++) {
      const par = PARENT[i];
      if (par < 0) {
        this.bones[i].position.copy(P[i]);
        this.bones[i].quaternion.copy(R[i]);
      } else this.bones[i].quaternion.copy(tQ.copy(R[par]).invert().multiply(R[i]));
    }
    // кувырок: вращение всего тела вокруг живота; spin — вокруг вертикали
    const roll = p[F.roll];
    this.inner.quaternion.setFromEuler(e1.set(roll, p[F.spin], 0));
    this.inner.position.copy(PIVOT).sub(tA.copy(PIVOT).applyQuaternion(this.inner.quaternion));
    if (roll > 0 && roll < Math.PI * 2) this.inner.position.y -= Math.sin(roll / 2) * 0.12;
  }

  private arm(s: 'L' | 'R', p: Pose, h: number, w: number, swivel: number) {
    const { P, R } = this;
    const target = tB.set(p[h], p[h + 1], p[h + 2]).applyQuaternion(R[B.chest]).add(P[B.chest]);
    const dir = tA.set(p[w], p[w + 1], p[w + 2]).normalize().applyQuaternion(R[B.chest]);
    this.armTo(s, target, dir, swivel);
  }

  private armTo(s: 'L' | 'R', target: Vec, wdir: Vec, swivel: number) {
    const { P, R } = this;
    const [ua, fa, ha] = s === 'L' ? [B.uaL, B.faL, B.haL] : [B.uaR, B.faR, B.haR];
    P[ua].copy(BIND[ua]).sub(BIND[B.chest]).applyQuaternion(R[B.chest]).add(P[B.chest]);
    const side = s === 'L' ? 1 : -1;
    tPole.set(side * (0.55 + swivel), -0.75, -0.45).applyQuaternion(R[B.chest]);
    const t = tC.copy(target), wd = tW.copy(wdir);
    solve2(P[ua], t, tPole, UPPER_ARM, FORE_ARM, P[fa], tBend);
    P[ha].copy(t);
    const up = tA.subVectors(P[fa], P[ua]).normalize();
    ARM_F[s].quat(R[ua], up, tBend);
    const fo = tB.subVectors(P[ha], P[fa]).normalize();
    // предплечье закручивается вслед за оружием наполовину
    ARM_F[s].quat(R[fa], fo, tBend);
    HAND_F[s].quat(R[ha], wd, fo);
  }

  private leg(s: 'L' | 'R', p: Pose, f: number, pitch: number, lift: number) {
    const { P, R } = this;
    const [th, sh, ft] = s === 'L' ? [B.thL, B.shL, B.ftL] : [B.thR, B.shR, B.ftR];
    P[th].copy(BIND[th]).sub(BIND[B.hips]).applyQuaternion(R[B.hips]).add(P[B.hips]);
    const tuck = p[F.tuck];
    const t = tC.set(p[f], p[f + 1] + ANKLE + Math.max(0, pitch) * 0.09 + lift, p[f + 2] - Math.max(0, pitch) * 0.03);
    if (tuck > 0) {
      tA.set(p[f], p[f + 1] + ANKLE, p[f + 2]).sub(BIND[B.hips]).applyQuaternion(R[B.hips]).add(P[B.hips]);
      t.lerp(tA, tuck);
    }
    const side = s === 'L' ? 1 : -1;
    // колено смотрит вперёд и чуть наружу
    tPole.set(side * 0.18, 0, 1).applyAxisAngle(UP, p[F.hipR + 1] * 0.5);
    if (tuck > 0.01) tPole.applyQuaternion(tQ.identity().slerp(R[B.hips], tuck));
    solve2(P[th], t, tPole, THIGH, SHIN, P[sh], tBend);
    P[ft].copy(t);
    LEG_F.quat(R[th], tA.subVectors(P[sh], P[th]).normalize(), tBend);
    LEG_F.quat(R[sh], tA.subVectors(P[ft], P[sh]).normalize(), tBend);
    // стопа: по направлению таза + наклон
    e1.set(pitch, p[F.hipR + 1] * 0.45 + side * 0.16, 0);
    R[ft].setFromEuler(e1);
    if (tuck > 0) R[ft].slerp(R[sh], tuck);
  }

  /** Плюмаж и плащ: вторичная динамика */
  secondary(dt: number, ground: number) {
    this.group.updateMatrixWorld(true);
    if (this.plume) {
      const pl = this.plume;
      const w = pl.obj.getWorldPosition(tA);
      const vx = (w.x - pl.prev.x) / Math.max(dt, 1e-3), vz = (w.z - pl.prev.z) / Math.max(dt, 1e-3);
      pl.prev.copy(w);
      const yaw = this.group.rotation.y;
      const fwd = Math.sin(yaw) * vx + Math.cos(yaw) * vz, side = Math.cos(yaw) * vx - Math.sin(yaw) * vz;
      const tx = Math.max(-0.9, Math.min(0.9, -fwd * 0.1)), tz = Math.max(-0.7, Math.min(0.7, side * 0.1));
      pl.v.x += ((tx - pl.a.x) * 70 - pl.v.x * 7) * dt;
      pl.v.y += ((tz - pl.a.y) * 70 - pl.v.y * 7) * dt;
      pl.a.addScaledVector(pl.v, dt);
      pl.obj.rotation.set(pl.a.x, 0, pl.a.y);
    }
    if (this.cape) {
      const c = this.bones[B.chest];
      this.cape.update(dt, c.matrixWorld, this.bones[B.hips].matrixWorld, ground);
    }
  }

  resetCape() {
    this.group.updateMatrixWorld(true);
    this.cape?.reset(this.bones[B.chest].matrixWorld);
  }

  dispose() {
    this.cape?.dispose();
    this.group.removeFromParent();
    this.cape?.mesh.removeFromParent();
    // тела общие для всех воинов одного облика (кэш в body.ts), снаряжение — своё
    for (const m of [...this.meshes, this.flask]) if (!m.geometry.userData.shared) m.geometry.dispose();
    (this.meshes[0] as THREE.SkinnedMesh).skeleton?.dispose();
  }
}

const tQ = new Q(), tBend = new V(), tW = new V(), UP = new V(0, 1, 0);

