// Строительные блоки мира: стены, башни, порталы, камни, юрты, ели. Всё — из формул.
import * as THREE from 'three';
import { fbm, noise3, ridge, rng } from '../engine/noise';
import { merge, rod } from '../actors/gear';

type G = THREE.BufferGeometry;
const V2 = (x: number, y: number) => new THREE.Vector2(x, y);

/** Сдвинуть вершины функцией и пересчитать нормали (грани остаются чёткими у non-indexed) */
export function warp(g: G, f: (p: THREE.Vector3) => void, flat = false): G {
  const out = flat && g.index ? g.toNonIndexed() : g;
  const p = out.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    f(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  out.computeVertexNormals();
  return out;
}

/** Потёртый блок из сырца: низ в y=0; ruin — насколько разрушен верх (м) */
export function wornBox(w: number, h: number, d: number, seed: number, ruin = 0, taper = 0.04): G {
  const seg = (v: number, s: number) => Math.max(1, Math.min(24, Math.round(v / s)));
  const g = new THREE.BoxGeometry(w, h, d, seg(w, 0.8), seg(h, 0.9), seg(d, 0.8));
  g.translate(0, h / 2, 0);
  return warp(g, (p) => {
    const t = p.y / h;
    const drop = ruin * Math.max(0, fbm(p.x * 0.35 + seed, seed * 3.1, p.z * 0.35, 3) * 1.6 + 0.35);
    p.y -= drop * t;
    const k = 1 - taper * t;
    p.x = p.x * k + noise3(p.x * 0.9 + seed, p.y * 0.9, p.z * 0.9) * 0.11;
    p.z = p.z * k + noise3(p.x * 0.9, p.y * 0.9 + seed, p.z * 0.9 + 9) * 0.11;
    p.y += noise3(p.x * 1.3, seed, p.z * 1.3) * 0.08 * t;
  });
}

/** Круглая башня с зубцами */
export function tower(r: number, h: number, seed: number, ruin = 0): G {
  const g = new THREE.CylinderGeometry(r * 0.82, r, h, 26, 9, false).translate(0, h / 2, 0);
  warp(g, (p) => {
    const t = p.y / h;
    p.y -= ruin * t * Math.max(0, fbm(p.x * 0.5 + seed, p.z * 0.5, seed, 3) + 0.5);
    const n = noise3(p.x * 0.7 + seed, p.y * 0.7, p.z * 0.7) * 0.12;
    p.x += p.x * n * 0.3;
    p.z += p.z * n * 0.3;
  });
  if (ruin > 0) return g;
  const teeth = Array.from({ length: 11 }, (_, i) => {
    const a = (i / 11) * Math.PI * 2;
    return wornBox(r * 0.27, 0.8, 0.35, i + seed).rotateY(a).translate(Math.sin(a) * r * 0.76, h - 0.05, Math.cos(a) * r * 0.76);
  });
  return merge([g, ...teeth]);
}

/** Стрельчатая арка в плите: портал-пештак */
export function archSlab(w: number, h: number, d: number, ow: number, oh: number): G {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-ow / 2, 0);
  s.lineTo(-ow / 2, oh * 0.6);
  s.quadraticCurveTo(-ow / 2, oh * 0.88, 0, oh);
  s.quadraticCurveTo(ow / 2, oh * 0.88, ow / 2, oh * 0.6);
  s.lineTo(ow / 2, 0);
  s.lineTo(w / 2, 0);
  s.lineTo(w / 2, h);
  s.lineTo(-w / 2, h);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 14 });
  return g.translate(0, 0, -d / 2);
}

/** Кайма вдоль арки (для изразцов), нужны uv */
export function archTrim(ow: number, oh: number, width: number, z: number): G {
  const pts: THREE.Vector2[] = [];
  const c1 = new THREE.QuadraticBezierCurve(V2(-ow / 2, oh * 0.6), V2(-ow / 2, oh * 0.88), V2(0, oh));
  const c2 = new THREE.QuadraticBezierCurve(V2(0, oh), V2(ow / 2, oh * 0.88), V2(ow / 2, oh * 0.6));
  pts.push(V2(-ow / 2, 0), V2(-ow / 2, oh * 0.3), ...c1.getPoints(10), ...c2.getPoints(10).slice(1), V2(ow / 2, oh * 0.3), V2(ow / 2, 0));
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  let len = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const n = V2(-(b.y - a.y), b.x - a.x).normalize();
    if (i) len += p.distanceTo(pts[i - 1]);
    pos.push(p.x, p.y, z, p.x + n.x * width, p.y + n.y * width, z);
    uv.push(len / (width * 2), 0.06, len / (width * 2), 0.94);
    if (i) idx.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Ребристый купол */
export function dome(r: number, h: number, ribs = 0): G {
  const pts = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    return V2(r * Math.cos(t * Math.PI * 0.5) * (1 + 0.1 * Math.sin(t * Math.PI)), h * Math.pow(Math.sin(t * Math.PI * 0.5), 1.15));
  });
  const g = new THREE.LatheGeometry(pts, ribs ? ribs * 4 : 28);
  if (ribs) warp(g, (p) => {
    const a = Math.atan2(p.x, p.z), k = 1 + 0.045 * Math.abs(Math.sin((a * ribs) / 2));
    p.x *= k;
    p.z *= k;
  });
  return g;
}

/** Камень: 0 — валун, 1 — скала-зуб */
export function rock(seed: number, kind = 0, detail = 3): G {
  const g = new THREE.IcosahedronGeometry(1, detail);
  return warp(g, (p) => {
    const n = ridge(p.x * 0.9 + seed, p.y * 0.9, p.z * 0.9 + seed * 2, 4), f = fbm(p.x * 2.4, p.y * 2.4 + seed, p.z * 2.4, 3);
    // «срезы» делают камень гранёным
    let k = 0.62 + n * 0.5 + f * 0.14;
    const cut = Math.max(Math.abs(p.x + p.y * 0.3 + noise3(seed, 1, 2) * 0.4), Math.abs(p.z * 0.9 - p.y * 0.25));
    k = Math.min(k, 0.8 / Math.max(0.35, cut));
    p.multiplyScalar(k);
    if (kind === 1) {
      p.y *= 2.3;
      const t = Math.max(0, p.y / 2);
      p.x *= 1 - t * 0.35;
      p.z *= 1 - t * 0.35;
    } else p.y *= 0.72;
  });
}

/** Балбал — древняя каменная статуя степи: лицо, сложенные руки с чашей */
export function balbal(seed: number): G {
  const r = rng(seed);
  const h = 1.7 + r() * 0.6;
  const g = new THREE.CylinderGeometry(0.24, 0.31, h, 18, 22).translate(0, h / 2, 0);
  return warp(g, (p) => {
    const t = p.y / h, a = Math.atan2(p.x, p.z), front = Math.max(0, Math.cos(a));
    const neck = Math.exp(-Math.pow((t - 0.7) / 0.035, 2)) * 0.24;
    const top = t > 0.93 ? 1 - Math.pow((t - 0.93) / 0.07, 2) * 0.65 : 1;
    let k = (1 - neck) * top * (t < 0.7 ? 1.05 : 0.86);
    const face = Math.exp(-Math.pow((t - 0.83) / 0.05, 2)) * Math.exp(-Math.pow(a / 0.16, 2)) * 0.24; // нос
    const brow = Math.exp(-Math.pow((t - 0.875) / 0.014, 2)) * front * 0.1;
    const eye = (Math.exp(-Math.pow((a - 0.42) / 0.16, 2)) + Math.exp(-Math.pow((a + 0.42) / 0.16, 2))) * Math.exp(-Math.pow((t - 0.85) / 0.015, 2)) * 0.13;
    const arms = Math.exp(-Math.pow((t - 0.5 - Math.abs(a) * 0.03) / 0.028, 2)) * front * 0.17;
    const cup = Math.exp(-Math.pow((t - 0.54) / 0.04, 2)) * Math.exp(-Math.pow(a / 0.2, 2)) * 0.2;
    k += face + brow - eye + arms + cup + fbm(p.x * 5 + seed, p.y * 5, p.z * 5, 3) * 0.07;
    p.x *= k;
    p.z *= k * 0.82;
    p.x += (p.y * ((seed % 5) - 2) * 0.02);
  });
}

/** Юрта: стены-кереге, купол, верхнее кольцо. Полотно (с uv) и дерево — отдельно */
export function yurt(r: number): { felt: G; band: G; wood: G } {
  const wall = r * 0.62, top = r * 1.12;
  const felt = new THREE.LatheGeometry([V2(r * 0.99, -0.7), V2(r, 0), V2(r * 1.02, wall * 0.5), V2(r, wall), V2(r * 0.86, wall + r * 0.18), V2(r * 0.5, top * 0.94), V2(r * 0.2, top * 1.04), V2(0.001, top * 1.06)], 40);
  warp(felt, (p) => {
    const a = Math.atan2(p.x, p.z);
    const k = 1 + Math.sin(a * 20) * 0.007 + noise3(p.x, p.y * 2, p.z) * 0.02;
    p.x *= k;
    p.z *= k;
  });
  const ring = (y: number, h: number, k: number) => {
    const g = new THREE.CylinderGeometry(r * k, r * k, h, 44, 1, true).translate(0, y, 0);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 4, uv.getY(i));
    return g;
  };
  const band = merge([ring(wall * 0.9, r * 0.13, 1.035), ring(wall * 0.12, r * 0.1, 1.035)]);
  const wood = merge([
    new THREE.TorusGeometry(r * 0.21, 0.05, 6, 20).rotateX(Math.PI / 2).translate(0, top * 1.05, 0),
    new THREE.BoxGeometry(r * 0.42, wall * 0.96, 0.08).translate(0, wall * 0.48, r * 1.02),
    new THREE.BoxGeometry(0.1, wall, 0.14).translate(-r * 0.23, wall * 0.5, r * 1.03),
    new THREE.BoxGeometry(0.1, wall, 0.14).translate(r * 0.23, wall * 0.5, r * 1.03),
  ]);
  return { felt, band, wood };
}

/** Телега (сломанная) */
export function cart(): G {
  const wheel = (x: number, z: number, tilt: number) => {
    const w = merge([new THREE.TorusGeometry(0.55, 0.055, 6, 22), ...Array.from({ length: 8 }, (_, i) => rod([0, 0, 0], [Math.sin(i * 0.785) * 0.55, Math.cos(i * 0.785) * 0.55, 0], 0.028, 0.022, 5)), new THREE.CylinderGeometry(0.09, 0.09, 0.2, 8).rotateX(Math.PI / 2)]);
    return w.rotateY(Math.PI / 2).rotateZ(tilt).translate(x, 0.55, z);
  };
  const planks = Array.from({ length: 6 }, (_, i) => new THREE.BoxGeometry(0.21, 0.05, 2.3).rotateZ(0.02 * i).translate(-0.6 + i * 0.24, 0.78 + (i % 2) * 0.012, 0));
  return merge([wheel(-0.86, 0, 0.06), wheel(0.9, 0.05, -0.16), ...planks, rod([-0.5, 0.75, 1.1], [-0.42, 0.25, 2.9], 0.045, 0.035), rod([0.5, 0.75, 1.1], [0.42, 0.25, 2.9], 0.045, 0.035), new THREE.BoxGeometry(1.5, 0.32, 0.05).translate(0, 0.95, -1.12), new THREE.BoxGeometry(0.05, 0.32, 2.2).translate(-0.74, 0.95, 0)]);
}

/** Заострённые колья (заграждение) */
export function stakes(n: number, seed: number): G {
  const r = rng(seed);
  return merge(Array.from({ length: n }, (_, i) => {
    const x = (i - (n - 1) / 2) * 0.42 + (r() - 0.5) * 0.15, l = 1.7 + r() * 0.6;
    return merge([rod([x, -0.2, -0.2], [x + (r() - 0.5) * 0.2, l * 0.72, l * 0.6], 0.075, 0.055, 7), rod([x + 0, l * 0.72, l * 0.6], [x, l * 0.9, l * 0.78], 0.055, 0.004, 7)]);
  }));
}

/** Треногая чаша-жаровня */
export function brazier(): G {
  const legs = [0, 1, 2].map((i) => rod([Math.sin(i * 2.09) * 0.38, 0, Math.cos(i * 2.09) * 0.38], [Math.sin(i * 2.09) * 0.16, 0.95, Math.cos(i * 2.09) * 0.16], 0.026, 0.022, 6));
  return merge([...legs, new THREE.LatheGeometry([V2(0.05, 0.78), V2(0.24, 0.86), V2(0.34, 1.02), V2(0.36, 1.08), V2(0.32, 1.06), V2(0.2, 0.93), V2(0, 0.9)], 18)]);
}

/** Осадная камнемётная машина */
export function trebuchet(): G {
  const b = (a: [number, number, number], c: [number, number, number], r = 0.11) => rod(a, c, r, r * 0.85, 7);
  return merge([
    b([-1.3, 0.2, -2], [-1.3, 0.2, 2]), b([1.3, 0.2, -2], [1.3, 0.2, 2]), b([-1.4, 0.2, -1.6], [1.4, 0.2, -1.6]), b([-1.4, 0.2, 1.6], [1.4, 0.2, 1.6]),
    b([-1.3, 0.2, -1.5], [-0.6, 4, 0]), b([-1.3, 0.2, 1.5], [-0.6, 4, 0]), b([1.3, 0.2, -1.5], [0.6, 4, 0]), b([1.3, 0.2, 1.5], [0.6, 4, 0]),
    b([-0.8, 4, 0], [0.8, 4, 0], 0.13), b([0, 2.5, -1.7], [0, 7.6, 3.9], 0.12), new THREE.BoxGeometry(1.1, 1.1, 1).translate(0, 2.1, -2),
  ]);
}

/** Поваленное или стоячее бревно, доски */
export function planks(n: number, seed: number): G {
  const r = rng(seed);
  return merge(Array.from({ length: n }, () => new THREE.BoxGeometry(0.16 + r() * 0.1, 0.05, 1.2 + r() * 1.6).rotateX((r() - 0.5) * 0.5).rotateY(r() * 6.28).translate((r() - 0.5) * 1.6, 0.06 + r() * 0.3, (r() - 0.5) * 1.6)));
}

/** Тяньшаньская ель: ярусы свисающих ветвей (карточки с хвоей) + ствол */
export function spruce(seed: number, tiers = 12): { needles: G; trunk: G } {
  const r = rng(seed), H = 9;
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], idx: number[] = [];
  const card = (y: number, a: number, len: number, w: number, droop: number) => {
    const s = Math.sin(a), c = Math.cos(a), at = pos.length / 3;
    for (let i = 0; i <= 2; i++) {
      const t = i / 2, out = len * t, dy = -droop * t * t * len + 0.12 * Math.sin(t * 3) * len;
      for (const e of [-1, 1]) {
        const ww = w * (0.55 + 0.45 * Math.sin(Math.min(1, t * 1.2) * Math.PI));
        pos.push(s * out + c * e * ww, y + dy - Math.abs(e) * 0.12 * w, c * out - s * e * ww);
        // нормаль «от ствола»: крона освещается как объём
        nor.push(s * 0.8 + c * e * 0.25, 0.55, c * 0.8 - s * e * 0.25);
        uv.push(e * 0.5 + 0.5, t);
      }
      if (i) idx.push(at + i * 2 - 2, at + i * 2 - 1, at + i * 2, at + i * 2 - 1, at + i * 2 + 1, at + i * 2);
    }
  };
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1), y = 0.9 + (H - 1.4) * Math.pow(t, 0.92), len = (1.75 * (1 - t) + 0.28) * (0.88 + r() * 0.24), n = Math.max(4, Math.round(8 - t * 4));
    for (let j = 0; j < n; j++) card(y + (r() - 0.5) * 0.25, ((j + r() * 0.5) / n) * 6.283 + i * 0.7, len * (0.85 + r() * 0.3), len * 0.42 + 0.08, 0.42 + 0.25 * (1 - t));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const trunk = rod([0, -0.5, 0], [0, H * 0.96, 0], 0.2, 0.02, 7);
  return { needles: g, trunk };
}
