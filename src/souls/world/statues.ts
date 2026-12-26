// «Застывшие» воины: фигура в нужной позе превращается в обычную сетку — для статуй и рядов войска вдали.
import * as THREE from 'three';
import { Figure } from '../actors/figure';
import { KIT, type KitId } from '../actors/looks';
import { POSE_SIZE, type Pose } from '../actors/pose';
import type { Materials } from '../engine/materials';
import { merge } from '../actors/gear';

export interface Frozen {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
}

/** Все части фигуры в одной позе; stone — одним куском (для каменных статуй) */
export function freeze(kit: KitId, pose: Pose, m: Materials, detail: number, tweak?: (p: Pose) => void): Frozen[] {
  const f = new Figure({ ...KIT[kit], detail }, m);
  const p = new Float32Array(POSE_SIZE);
  p.set(pose);
  tweak?.(p);
  f.apply(p);
  f.group.updateMatrixWorld(true);
  const by = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const v = new THREE.Vector3();
  f.group.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return;
    const src = o.geometry as THREE.BufferGeometry;
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(src.attributes.position.count * 3);
    for (let i = 0; i < src.attributes.position.count; i++) {
      if (o instanceof THREE.SkinnedMesh) {
        v.fromBufferAttribute(src.attributes.position, i);
        o.applyBoneTransform(i, v);
        v.applyMatrix4(o.matrixWorld);
      } else v.fromBufferAttribute(src.attributes.position, i).applyMatrix4(o.matrixWorld);
      v.toArray(pos, i * 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const uv = src.attributes.uv;
    g.setAttribute('uv', uv ? uv.clone() : new THREE.BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
    if (src.index) g.setIndex(src.index.clone());
    g.computeVertexNormals();
    const mat = o.material as THREE.Material;
    g.userData.skin = o instanceof THREE.SkinnedMesh;
    (by.get(mat) ?? by.set(mat, []).get(mat)!).push(g);
  });
  f.dispose();
  return [...by].map(([material, list]) => ({ geometry: Object.assign(merge(list), { userData: { skin: list[0].userData.skin } }), material }));
}

export function stoneStatue(kit: KitId, pose: Pose, m: Materials, tweak?: (p: Pose) => void): THREE.BufferGeometry {
  return merge(freeze(kit, pose, m, 0.75, tweak).map((x) => x.geometry));
}

/** Упростить сетку: вершины внутри одной клетки склеиваются, выродившиеся треугольники выпадают */
function simplify(g: THREE.BufferGeometry, cell: number): number[] {
  const p = g.attributes.position, key: string[] = [], sum = new Map<string, [number, number, number, number]>();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = `${Math.round(x / cell)},${Math.round(y / cell)},${Math.round(z / cell)}`;
    key.push(k);
    const s = sum.get(k);
    if (s) (s[0] += x), (s[1] += y), (s[2] += z), s[3]++;
    else sum.set(k, [x, y, z, 1]);
  }
  const out: number[] = [], seen = new Set<string>();
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [key[i], key[i + 1], key[i + 2]];
    if (a === b || b === c || a === c) continue;
    const id = [a, b, c].sort().join('|');
    if (seen.has(id)) continue;
    seen.add(id);
    for (const k of [a, b, c]) {
      const s = sum.get(k)!;
      out.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]);
    }
  }
  return out;
}

/** Воин из толпы: одна лёгкая сетка с цветом в вершинах — целый ряд рисуется одним вызовом */
export function crowdMan(kit: KitId, pose: Pose, m: Materials): Frozen {
  const pos: number[] = [], col: number[] = [];
  for (const part of freeze(kit, pose, m, 0.32)) {
    const n = part.geometry.attributes.position.count / 3;
    const tris = part.geometry.userData.skin ? simplify(part.geometry, 0.042) : n > 700 ? simplify(part.geometry, 0.02) : Array.from(part.geometry.attributes.position.array);
    const c = (part.material as THREE.MeshStandardMaterial).color, metal = (part.material as THREE.MeshStandardMaterial).metalness;
    for (let i = 0; i < tris.length; i += 3) {
      const k = (0.55 + 0.45 * Math.min(1, tris[i + 1] / 1.3)) * (1 - metal * 0.45);
      col.push(c.r * k, c.g * k, c.b * k);
    }
    for (const v of tris) pos.push(v);
    part.geometry.dispose();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geometry.computeVertexNormals();
  return { geometry, material: m.crowd() };
}
