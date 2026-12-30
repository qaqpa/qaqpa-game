// Деревья разных стран: ствол из цилиндров, крона — карточки с нарисованными на канве листьями.
import * as THREE from 'three';
import { rng } from '../engine/noise';
import { merge, rod } from '../actors/gear';
import { leafMaterial, needles } from './foliage';
import { spruce } from './shapes';

type G = THREE.BufferGeometry;
type P3 = [number, number, number];
export type TreeId = 'spruce' | 'oak' | 'maple' | 'olive' | 'cypress' | 'palm' | 'bamboo' | 'sakura' | 'pine';

export interface Tree { leaves: G; wood: G; leafMat: THREE.Material; bark: number; /** радиус ствола для столкновений */ r: number }

const textures = new Map<string, THREE.Texture>();
function paint(id: string, draw: (g: CanvasRenderingContext2D, r: () => number, S: number) => void) {
  let t = textures.get(id);
  if (t) return t;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  draw(c.getContext('2d')!, rng(id.length * 7 + 3), S);
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  textures.set(id, t);
  return t;
}
const leaf = (g: CanvasRenderingContext2D, x: number, y: number, a: number, l: number, w: number, v: number, c: P3) => {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.fillStyle = `rgb(${v * c[0]},${v * c[1]},${v * c[2]})`;
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(l * 0.5, -w, l, 0);
  g.quadraticCurveTo(l * 0.5, w, 0, 0);
  g.fill();
  g.restore();
};
/** Облако мелких листьев: к краям реже */
const cloud = (n: number, l: number, w: number, c: P3) => (g: CanvasRenderingContext2D, r: () => number, S: number) => {
  for (let i = 0; i < n; i++) {
    const a = r() * 6.28, d = Math.pow(r(), 0.62) * S * 0.44;
    leaf(g, S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d, r() * 6.28, l * (0.7 + r() * 0.6), w, 120 + r() * 125 * (0.5 + i / n / 2), c);
  }
};
const tex = {
  broad: () => paint('broad', cloud(420, 26, 9, [0.72, 1, 0.5])),
  autumn: () => paint('autumn', cloud(420, 24, 9, [1, 0.72, 0.42])),
  olive: () => paint('olive', cloud(460, 24, 4.5, [0.86, 1, 0.78])),
  petal: () => paint('petal', cloud(620, 15, 7, [1, 0.8, 0.86])),
  bamboo: () => paint('bamboo-leaf', (g, r, S) => {
    for (let i = 0; i < 120; i++) leaf(g, S / 2 + (r() - 0.5) * S * 0.55, S * 0.12 + r() * S * 0.6, 1.57 + (r() - 0.5) * 1.5, 46 + r() * 34, 5, 120 + r() * 120, [0.75, 1, 0.45]);
  }),
  palm: () => paint('palm-frond', (g, r, S) => {
    g.strokeStyle = 'rgb(150,150,80)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(S / 2, S);
    g.lineTo(S / 2, 10);
    g.stroke();
    for (let i = 0; i < 46; i++) {
      const t = i / 46, y = S - 8 - t * (S - 22), l = S * 0.47 * Math.sin(Math.min(1, t * 1.3 + 0.25) * 2.6) * (1 - t * 0.35);
      for (const s of [-1, 1]) leaf(g, S / 2, y, s > 0 ? -0.75 - r() * 0.15 : Math.PI + 0.75 + r() * 0.15, l, 5, 110 + r() * 120, [0.78, 1, 0.48]);
    }
  }),
};

class Cards {
  pos: number[] = [];
  nor: number[] = [];
  uv: number[] = [];
  idx: number[] = [];
  quad(c: THREE.Vector3, ux: THREE.Vector3, uy: THREE.Vector3, n: THREE.Vector3) {
    const at = this.pos.length / 3;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      this.pos.push(c.x + ux.x * a + uy.x * b, c.y + ux.y * a + uy.y * b, c.z + ux.z * a + uy.z * b);
      this.nor.push(n.x, n.y, n.z);
      this.uv.push(a * 0.5 + 0.5, b * 0.5 + 0.5);
    }
    this.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.idx);
    return g;
  }
}
const n = new THREE.Vector3(), ux = new THREE.Vector3(), uy = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);

/** Крона: карточки на поверхности шаров, нормали — от центра шара, поэтому свет ложится объёмом */
function crown(blobs: [P3, number][], per: number, size: number, r: () => number, flat = 1) {
  const cards = new Cards();
  for (const [p, rad] of blobs)
    for (let i = 0; i < per; i++) {
      const y = 1 - (2 * (i + 0.5)) / per, a = i * 2.4 + r(), k = Math.sqrt(1 - y * y);
      n.set(Math.cos(a) * k, y * flat, Math.sin(a) * k);
      c.set(...p).addScaledVector(n, rad * (0.62 + r() * 0.3));
      n.normalize();
      // карточка лежит почти по касательной, с разбросом
      ux.set(r() - 0.5, r() - 0.5, r() - 0.5).cross(n).normalize();
      uy.crossVectors(n, ux).applyQuaternion(q.setFromAxisAngle(ux, (r() - 0.5) * 1.3)).normalize();
      const s = size * rad * (0.8 + r() * 0.45);
      n.y += 0.35;
      cards.quad(c, ux.multiplyScalar(s), uy.multiplyScalar(s), n.normalize());
    }
  return cards.build();
}

/** Ветвистый ствол: от земли к центрам кроны */
function limbs(base: P3, blobs: [P3, number][], r0: number, bend: number, r: () => number) {
  const out: G[] = [];
  const mid: P3 = [base[0] + (r() - 0.5) * bend, base[1], base[2] + (r() - 0.5) * bend];
  out.push(rod([0, -0.4, 0], [mid[0] * 0.4, mid[1] * 0.5, mid[2] * 0.4], r0 * 1.25, r0, 8), rod([mid[0] * 0.4, mid[1] * 0.5, mid[2] * 0.4], mid, r0, r0 * 0.8, 8));
  for (const [p] of blobs) out.push(rod(mid, p, r0 * 0.55, r0 * 0.14, 6));
  return merge(out);
}

const ring = (count: number, R: number, y: number, rad: number, r: () => number): [P3, number][] =>
  Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 6.28 + r() * 0.7;
    return [[Math.cos(a) * R * (0.75 + r() * 0.5), y + (r() - 0.5) * rad, Math.sin(a) * R * (0.75 + r() * 0.5)], rad * (0.8 + r() * 0.4)];
  });

export function tree(id: TreeId, seed: number, snow = 0): Tree {
  const r = rng(seed * 13 + 1);
  const make = (blobs: [P3, number][], trunkTop: number, r0: number, bend: number, map: THREE.Texture, tint: number, bark: number, per = 15, size = 0.75, flat = 1): Tree => ({
    leaves: crown(blobs, per, size, r, flat), wood: limbs([0, trunkTop, 0], blobs, r0, bend, r), leafMat: leafMaterial(map, tint, snow), bark, r: r0 * 1.3,
  });
  switch (id) {
    case 'oak': return make([...ring(5, 1.9, 4.6, 1.5, r), ...ring(3, 0.9, 6.3, 1.4, r)], 2.6, 0.24, 0.5, tex.broad(), 0xa8b880, 0x3a3026);
    case 'maple': return make([...ring(5, 1.7, 4.4, 1.35, r), ...ring(3, 0.8, 5.9, 1.2, r)], 2.4, 0.2, 0.5, tex.autumn(), [0xd87838, 0xc84a2c, 0xd8a040][seed % 3], 0x3a2e28);
    case 'olive': return make([...ring(4, 1.2, 2.9, 1.05, r), [[0, 3.6, 0], 1]], 1.4, 0.26, 0.7, tex.olive(), 0x9aa68c, 0x5a5044);
    case 'sakura': return make([...ring(6, 1.8, 3.7, 1.15, r), ...ring(3, 0.8, 4.7, 1.1, r)], 1.9, 0.19, 0.8, tex.petal(), 0xf4ccd6, 0x3a2824, 16, 0.72, 0.75);
    case 'pine': { // сосна: плоские «подушки» хвои на изогнутом стволе
      const b = Array.from({ length: 6 }, (_, i): [P3, number] => { const a = i * 2.3 + r(), d = 1.7 - i * 0.2; return [[Math.cos(a) * d, 4 + i * 0.75, Math.sin(a) * d], 1.25 - i * 0.07]; });
      return make(b, 3.8, 0.19, 1.6, needles(), 0x7c9468, 0x6a3c28, 13, 0.85, 0.35);
    }
    case 'cypress': return { ...make(Array.from({ length: 8 }, (_, i): [P3, number] => [[(r() - 0.5) * 0.15, 0.9 + i * 0.82, (r() - 0.5) * 0.15], 0.82 * Math.sin(((i + 1.6) / 10) * Math.PI) + 0.12]), 1, 0.13, 0.05, needles(), 0x5c7450, 0x4a3c30, 13, 0.9), r: 0.5 };
    case 'palm': {
      const H = 5.4 + r() * 2, bx = (r() - 0.5) * 1.6, cards = new Cards(), wood: G[] = [];
      for (let i = 0; i < 6; i++) {
        const f = (t: number): P3 => [bx * t * t, H * t - 0.3, 0];
        wood.push(rod(f(i / 6), f((i + 1) / 6), 0.2 - i * 0.012, 0.165 - i * 0.012, 9));
      }
      for (let i = 0; i < 15; i++) {
        const a = i * 2.4, droop = 0.1 + (i / 15) * 1.0, dx = Math.cos(a), dz = Math.sin(a);
        // ваи изогнуты: три звена
        let px = bx, py = H - 0.3, pz = 0;
        for (let k = 0; k < 3; k++) {
          const e = 0.75 - droop - k * 0.52, l = 0.95;
          uy.set(dx * Math.cos(e), Math.sin(e), dz * Math.cos(e));
          ux.crossVectors(uy, Y).normalize();
          n.crossVectors(ux, uy).normalize();
          if (n.y < 0) n.negate();
          const at = cards.pos.length / 3, w = [0.35, 0.62, 0.5, 0.1];
          for (const t of [0, 1]) for (const s of [-1, 1]) {
            cards.pos.push(px + uy.x * l * t + ux.x * s * w[k + t], py + uy.y * l * t - 0.14 * w[k + t], pz + uy.z * l * t + ux.z * s * w[k + t]);
            cards.nor.push(n.x, n.y, n.z);
            cards.uv.push(s * 0.5 + 0.5, (k + t) / 3);
          }
          cards.idx.push(at, at + 1, at + 2, at + 1, at + 3, at + 2);
          px += uy.x * l;
          py += uy.y * l;
          pz += uy.z * l;
        }
      }
      return { leaves: cards.build(), wood: merge(wood), leafMat: leafMaterial(tex.palm(), 0xa8b078, snow), bark: 0x6a563e, r: 0.26 };
    }
    case 'bamboo': {
      const cards = new Cards(), wood: G[] = [];
      for (let j = 0; j < 7; j++) {
        const x = (r() - 0.5) * 1.8, z = (r() - 0.5) * 1.8, H = 5.5 + r() * 3, lx = (r() - 0.5) * 1.5, lz = (r() - 0.5) * 1.5;
        wood.push(rod([x, -0.3, z], [x + lx * 0.4, H * 0.6, z + lz * 0.4], 0.05, 0.042, 6), rod([x + lx * 0.4, H * 0.6, z + lz * 0.4], [x + lx, H, z + lz], 0.042, 0.012, 6));
        for (let i = 0; i < 7; i++) {
          const t = 0.42 + (i / 7) * 0.6, a = r() * 6.28;
          c.set(x + lx * t * t + Math.cos(a) * 0.4, H * t, z + lz * t * t + Math.sin(a) * 0.4);
          n.set(Math.cos(a), 0.6, Math.sin(a)).normalize();
          ux.set(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(0.55 + r() * 0.2);
          uy.set(Math.cos(a) * 0.35, 0.6, Math.sin(a) * 0.35);
          cards.quad(c, ux, uy, n);
        }
      }
      return { leaves: cards.build(), wood: merge(wood), leafMat: leafMaterial(tex.bamboo(), 0xa4b470, snow), bark: 0x7c8a4a, r: 0.7 };
    }
    default: {
      const s = spruce(seed + 2);
      return { leaves: s.needles, wood: s.trunk, leafMat: leafMaterial(needles(), 0x8aa07c, snow), bark: 0x3a2c22, r: 0.24 };
    }
  }
}
