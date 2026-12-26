// Скелет человека: имена костей, их места в позе привязки (руки опущены на 45°, все повороты нулевые).
import * as THREE from 'three';

export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4,
  uaL: 5, faL: 6, haL: 7, uaR: 8, faR: 9, haR: 10,
  thL: 11, shL: 12, ftL: 13, thR: 14, shR: 15, ftR: 16,
} as const;
export const BONES = 17;

const D = Math.SQRT1_2;
export const UPPER_ARM = 0.285, FORE_ARM = 0.255, GRIP = 0.075, THIGH = 0.43, SHIN = 0.42, ANKLE = 0.08;

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const armL = v(D, -D, 0), armR = v(-D, -D, 0);
const shL = v(0.18, 1.425, -0.01), shR = v(-0.18, 1.425, -0.01);
const elL = shL.clone().addScaledVector(armL, UPPER_ARM), elR = shR.clone().addScaledVector(armR, UPPER_ARM);
const wrL = elL.clone().addScaledVector(armL, FORE_ARM), wrR = elR.clone().addScaledVector(armR, FORE_ARM);

/** Направление руки в позе привязки */
export const ARM_DIR = { L: armL, R: armR };

/** Места костей в позе привязки (в координатах модели) */
export const BIND: THREE.Vector3[] = [
  v(0, 0.95, 0), v(0, 1.05, 0), v(0, 1.25, -0.01), v(0, 1.48, -0.015), v(0, 1.56, 0.005),
  shL, elL, wrL, shR, elR, wrR,
  v(0.095, 0.93, 0), v(0.095, 0.93 - THIGH, 0), v(0.095, ANKLE, 0),
  v(-0.095, 0.93, 0), v(-0.095, 0.93 - THIGH, 0), v(-0.095, ANKLE, 0),
];

export const PARENT = [-1, 0, 1, 2, 3, 2, 5, 6, 2, 8, 9, 0, 11, 12, 0, 14, 15];

/** Отрезок, вдоль которого кость «владеет» вершинами (для весов скиннинга) */
export const SEGMENT: [THREE.Vector3, THREE.Vector3][] = BIND.map((p, i) => {
  const end: Record<number, THREE.Vector3> = {
    0: v(0, 1.0, 0), 1: v(0, 1.2, 0), 2: v(0, 1.42, 0), 3: v(0, 1.53, 0), 4: v(0, 1.72, 0.02),
    5: elL, 6: wrL, 7: wrL.clone().addScaledVector(armL, 0.09), 8: elR, 9: wrR, 10: wrR.clone().addScaledVector(armR, 0.09),
    11: BIND_(12), 12: BIND_(13), 13: v(0.095, 0.04, 0.12), 14: BIND_(15), 15: BIND_(16), 16: v(-0.095, 0.04, 0.12),
  };
  return [p, end[i]];
});
function BIND_(i: number) {
  return BIND[i];
}

export function createSkeleton() {
  const bones = BIND.map((p, i) => {
    const b = new THREE.Bone();
    const par = PARENT[i];
    b.position.copy(p);
    if (par >= 0) b.position.sub(BIND[par]);
    return b;
  });
  bones.forEach((b, i) => PARENT[i] >= 0 && bones[PARENT[i]].add(b));
  const inverses = BIND.map((p) => new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
  return { bones, skeleton: new THREE.Skeleton(bones, inverses) };
}
