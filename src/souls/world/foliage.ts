// Трава (инстансы вокруг героя, ветер, приминание) и хвоя елей.
import * as THREE from 'three';
import { patch } from '../engine/atmosphere';
import { GLSL_NOISE, rng } from '../engine/noise';

/** Карточка еловой ветви: рисуется на канве */
let needleTex: THREE.Texture | null = null;
export function needles(): THREE.Texture {
  if (needleTex) return needleTex;
  const S = 256, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!, r = rng(5);
  g.clearRect(0, 0, S, S);
  g.lineCap = 'round';
  const twig = (x0: number, y0: number, x1: number, y1: number, len: number) => {
    const n = 42;
    for (let i = 0; i < n; i++) {
      const t = i / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, a = Math.atan2(y1 - y0, x1 - x0);
      for (const s of [-1, 1]) {
        const b = a + s * (0.55 + r() * 0.5), l = len * (1 - t * 0.6) * (0.7 + r() * 0.5);
        const v = 105 + r() * 120;
        g.strokeStyle = `rgb(${v * 0.62},${v},${v * 0.6})`;
        g.lineWidth = 2 + r() * 1.6;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l);
        g.stroke();
      }
    }
  };
  twig(S / 2, S, S / 2, 14, 26);
  for (let i = 0; i < 8; i++) {
    const y = S - 14 - i * 27, l = (108 - i * 11) * (0.85 + r() * 0.2);
    twig(S / 2, y, S / 2 - l, y - 46, 19);
    twig(S / 2, y - 10, S / 2 + l, y - 58, 19);
  }
  needleTex = new THREE.CanvasTexture(c);
  needleTex.colorSpace = THREE.SRGBColorSpace;
  needleTex.anisotropy = 4;
  return needleTex;
}

export function needleMaterial(tint: number, snow = 0): THREE.MeshStandardMaterial {
  return leafMaterial(needles(), tint, snow);
}

/** Листва из карточек с картинкой: качается на ветру, снег ложится пятнами */
export function leafMaterial(map: THREE.Texture, tint: number, snow = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ color: tint, map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.92 });
  m.alphaToCoverage = true;
  return patch(m, {
    key: `needle${snow > 0}`,
    vertex: `{ float ph=uTime*1.4+instanceMatrix[3].x*.7+position.y; transformed.xz+=vec2(sin(ph),cos(ph*.8))*.035*length(position.xz); }`,
    fragPars: GLSL_NOISE,
    color: `#include <map_fragment>
      diffuseColor.rgb*=.45+.75*vnoise(vWPos*.6)*(.5+vBind.y*.09); ${snow > 0 ? `diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.68,.78),${snow.toFixed(2)}*smoothstep(.35,.8,vnoise(vWPos*2.4)+.15));` : ''}`,
    // нормаль кроны одинакова с обеих сторон карточки — иначе половина листьев чёрная
    normal: 'normal*=faceDirection;',
    emissive: `{ vec3 vd=normalize(vWPos-cameraPosition); totalEmissiveRadiance+=diffuseColor.rgb*uFogSun*pow(max(dot(vd,uSunDir),0.),3.)*.7; }`,
  });
}

export interface GrassLook {
  low: number; // цвет у корня
  high: number; // цвет верхушки
  height: number;
  radius: number;
  count: number;
}

/** Трава следует за героем: каждый кустик «перекатывается» на другую сторону круга, поэтому хватает одной сетки */
export class Grass {
  readonly mesh: THREE.Mesh;
  constructor(look: GrassLook, density: number, field: THREE.DataTexture, bounds: THREE.Vector4) {
    const r = rng(11);
    const BL = 4, SEG = 3;
    const pos: number[] = [], idx: number[] = [], side: number[] = [];
    for (let b = 0; b < BL; b++) {
      const a = r() * 6.28, ox = Math.cos(a) * r() * 0.16, oz = Math.sin(a) * r() * 0.16, yaw = r() * 3.14, lean = (r() - 0.3) * 0.5, h = 0.6 + r() * 0.6, at = pos.length / 3;
      for (let i = 0; i <= SEG; i++) {
        const t = i / SEG, w = 0.017 * (1 - t * t) + 0.0015;
        for (const s of i === SEG ? [0] : [-1, 1]) {
          pos.push(ox + Math.cos(yaw) * w * s - Math.sin(yaw) * lean * t * t, t * h, oz + Math.sin(yaw) * w * s + Math.cos(yaw) * lean * t * t);
          side.push(t);
        }
        if (i && i < SEG) idx.push(at + i * 2 - 2, at + i * 2 - 1, at + i * 2, at + i * 2 - 1, at + i * 2 + 1, at + i * 2);
        if (i === SEG) idx.push(at + i * 2 - 2, at + i * 2 - 1, at + i * 2);
      }
    }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(side, 1));
    g.setIndex(idx);
    const n = Math.round(look.count * density);
    const base = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) base.set([r(), r(), r(), r()], i * 4);
    g.setAttribute('aBase', new THREE.InstancedBufferAttribute(base, 4));
    g.instanceCount = n;
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
    patch(m, {
      key: 'grass',
      uniforms: {
        tF: { value: field }, uB: { value: bounds }, uR: { value: look.radius }, uH: { value: look.height / Math.sqrt(Math.max(0.4, density)) ** 0.5 },
        cL: { value: new THREE.Color(look.low) }, cH: { value: new THREE.Color(look.high) },
      },
      vertPars: `attribute vec4 aBase; attribute float aT; uniform sampler2D tF; uniform vec4 uB; uniform float uR,uH; varying float vT; varying float vR; ${GLSL_NOISE}`,
      vertex: `{ float D=uR*2.; vec2 p=aBase.xy*D; p+=floor((uHero.xz-p)/D+.5)*D; vec3 f=texture2D(tF,(p-uB.xy)/uB.zw).xyz;
        float dist=distance(p,uHero.xz); float patch_=.55+.75*vnoise(vec3(p*.35,1.)); float k=f.y*smoothstep(uR,uR*.72,dist)*step(aBase.z,f.y)*patch_;
        float a=aBase.w*6.28; mat2 R=mat2(cos(a),-sin(a),sin(a),cos(a)); vec3 q=position; q.xz=R*q.xz*(1.+dist*.035); q.y*=uH*(.65+.7*aBase.z); q*=k;
        float w=vnoise(vec3(p*.12-uWind.xz*uTime*.9,uTime*.15)); float w2=sin(uTime*3.+aBase.w*30.+p.x)*.12; vec2 push=(p-uHero.xz)/max(dist,.05)*smoothstep(1.1,.2,dist);
        float b=aT*aT*k; q.xz+=(uWind.xz*(w*.62+w2)+push*.55)*b*uH; q.y-=b*(w*w*.2+length(push)*.35)*uH;
        transformed=vec3(p.x+q.x,f.x+q.y-.02,p.y+q.z); if(k<.02) transformed=vec3(0.,-999.,0.); vT=aT; vR=aBase.w+w*.8; }`,
      fragPars: 'uniform vec3 cL,cH; varying float vT; varying float vR;',
      color: `diffuseColor.rgb=mix(cL,cH*(.55+.6*vR),vT*vT*.85+.15*vT);`,
      normal: 'normal*=faceDirection;',
      // просвет солнца сквозь траву
      emissive: `{ vec3 vd=normalize(vWPos-cameraPosition); totalEmissiveRadiance+=diffuseColor.rgb*uFogSun*pow(max(dot(vd,uSunDir),0.),4.)*vT*1.3; }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }
}
