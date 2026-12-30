// Процедурные текстуры: рисуются видеокартой один раз при загрузке (файлов-картинок нет).
// Каждая поверхность = две бесшовные текстуры: цвет+шероховатость и нормаль+высота.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export type SurfaceId = 'rock' | 'ground' | 'grass' | 'path' | 'brick' | 'wood' | 'stone' | 'plaster' | 'snow';

export interface Surface {
  a: THREE.Texture;
  n: THREE.Texture;
}

const COMMON = /* glsl */ `
float hh(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec2 h22(vec2 p){ return vec2(hh(p), hh(p+71.7)); }
float vn(vec2 p, float per){ vec2 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.-15.)+10.);
  vec2 a=mod(i,per), b=mod(i+1.,per);
  return mix(mix(hh(a),hh(vec2(b.x,a.y)),f.x),mix(hh(vec2(a.x,b.y)),hh(b),f.x),f.y); }
float fb(vec2 uv, float per, int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ s+=a*vn(uv*per,per); n+=a; a*=.5; per*=2.; } return s/n; }
float rg(vec2 uv, float per, int o){ float a=.5,s=0.,n=0.; for(int i=0;i<o;i++){ float v=1.-abs(vn(uv*per,per)*2.-1.); s+=a*v*v; n+=a; a*=.5; per*=2.; } return s/n; }
// расстояния до ближайших точек (камешки, трещины); w — номер ячейки
vec3 voro(vec2 uv, float per){ vec2 p=uv*per,i=floor(p),f=fract(p); float d1=9.,d2=9.,id=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 c=mod(i+g,per); vec2 o=h22(c)*.8+.1; float d=length(g+o-f);
    if(d<d1){ d2=d1; d1=d; id=hh(c+3.3);} else if(d<d2) d2=d; } return vec3(d1,d2,id); }
vec2 wp(vec2 uv,float per,float k){ return uv+k*(vec2(fb(uv,per,3),fb(uv+.37,per,3))-.5); }
`;

// Для каждой поверхности: float H(uv) — высота 0..1, vec4 C(uv,h) — цвет и шероховатость, S — сила рельефа
const DEF: Record<SurfaceId, string> = {
  rock: `#define S 7.
  float H(vec2 u){ vec2 w=wp(u,4.,.12); vec3 v=voro(w,5.); float r=rg(w,4.,6); float st=fb(vec2(u.x*.5,u.y*3.+fb(u,4.,3)*.5),4.,4); return r*.45+smoothstep(0.,.35,v.y-v.x)*.3+st*.25; }
  vec4 C(vec2 u,float h){ float m=fb(u,3.,5); vec3 c=mix(vec3(.17,.15,.14),vec3(.47,.43,.39),h); c=mix(c,vec3(.36,.29,.22),smoothstep(.5,.75,m)*.55); c=mix(c,vec3(.17,.2,.11),smoothstep(.55,.8,fb(u+.3,6.,5))*.5*h); return vec4(c,.93-.15*h); }`,
  ground: `#define S 5.
  float peb(vec2 u,float per,float th){ vec3 v=voro(wp(u,14.,.1),per); float r=.2+.4*fract(v.z*17.3); return smoothstep(.0,.3,v.y-v.x)*smoothstep(r,r*.3,v.x+.25*(fb(u,64.,2)-.5))*step(th,v.z)*(.35+.65*fract(v.z*7.)); }
  float H(vec2 u){ return fb(u,8.,6)*.6+rg(u,12.,4)*.15+peb(u,29.,.74)*.22+peb(u+.3,11.,.9)*.3; }
  vec4 C(vec2 u,float h){ float m=fb(u,4.,5); float p=max(peb(u,29.,.74),peb(u+.3,11.,.9)); vec3 c=mix(vec3(.12,.09,.065),vec3(.33,.26,.18),m*.65+h*.4); c=mix(c,vec3(.31,.285,.25)*(.6+.8*fb(u,16.,3)),smoothstep(.15,.5,p)*.75); return vec4(c,.96-.1*p); }`,
  grass: `#define S 3.2
  float bl(vec2 u,vec2 f){ return vn(u*f+vec2(fb(u,8.,2)*3.,0.),max(f.x,f.y)); }
  float H(vec2 u){ float d=fb(u,28.,5); vec2 w=u+vec2(fb(u,8.,3),fb(u+.4,8.,3))*.09; float a=smoothstep(.55,.95,bl(w,vec2(96.,14.)))*smoothstep(.4,.62,fb(u+.2,14.,3)); return d*.6+a*.22+.18*fb(u,90.,2); }
  vec4 C(vec2 u,float h){ float m=fb(u,5.,5); vec3 c=mix(vec3(.09,.085,.035),vec3(.36,.31,.13),h*.7+m*.3); c=mix(c,vec3(.17,.23,.08),smoothstep(.45,.65,m)*.55); return vec4(c,.95); }`,
  path: `#define S 4.5
  float gr(vec2 u,float per,float th){ vec2 w=wp(u,16.,.09); vec3 v=voro(w,per); float r=.16+.3*fract(v.z*13.7); return smoothstep(r,r*.35,v.x+.22*(fb(u,64.,2)-.5))*step(th,v.z)*r*2.; }
  float H(vec2 u){ return fb(u,6.,7)*.62+gr(u,19.,.86)*.3+gr(u+.37,43.,.8)*.2+.12*fb(u,96.,2); }
  vec4 C(vec2 u,float h){ float m=fb(u,4.,5); vec3 c=mix(vec3(.2,.16,.115),vec3(.43,.35,.26),m*.5+h*.5); return vec4(c,.97-.25*smoothstep(.55,.35,m)); }`,
  brick: `#define S 6.
  vec4 B(vec2 u){ vec2 g=vec2(8.,20.); vec2 p=u*g+vec2(fb(u,8.,3),fb(u+.5,8.,3))*.16-.08; float row=floor(p.y); p.x+=mod(row,2.)*.5; vec2 i=floor(p),f=fract(p); vec2 e=min(f,1.-f)/vec2(g.y/g.x*.6,1.); float d=min(e.x*2.2,e.y); return vec4(smoothstep(.02,.16,d),hh(mod(vec2(i.x,row),g)+7.),f); }
  float H(vec2 u){ vec4 b=B(u); float er=fb(u,10.,5); float ex=smoothstep(.62,.75,fb(u+.2,4.,4)); return mix(b.x*(.55+.2*b.y)+er*.25,er*.8+.1,ex); }
  vec4 C(vec2 u,float h){ vec4 b=B(u); float ex=smoothstep(.62,.75,fb(u+.2,4.,4)); vec3 c=mix(vec3(.24,.18,.12),mix(vec3(.42,.31,.2),vec3(.55,.42,.28),b.y),b.x); c=mix(c,vec3(.4,.31,.21),ex); c*=.65+.6*fb(u,5.,5); return vec4(c,.95); }`,
  wood: `#define S 4.
  float H(vec2 u){ float pl=abs(fract(u.x*5.)-.5)*2.; float g=vn(vec2(u.x*90.+fb(u,6.,3)*5.,u.y*7.),90.); return (1.-smoothstep(.9,1.,pl))*(.5+.5*g)*.8+.2*fb(u,8.,4); }
  vec4 C(vec2 u,float h){ float id=hh(vec2(floor(u.x*5.),3.)); vec3 c=mix(vec3(.09,.06,.04),vec3(.33,.23,.15),h)*(.7+.5*id); return vec4(c,.85); }`,
  stone: `#define S 6.
  vec4 B(vec2 u){ vec2 g=vec2(4.,8.); vec2 p=u*g+(vec2(fb(u,6.,3),fb(u+.5,6.,3))-.5)*.22; float r=floor(p.y); p.x+=mod(r,2.)*.5; vec2 i=floor(p),f=fract(p); vec2 e=min(f,1.-f); return vec4(smoothstep(.01,.1,min(e.x*2.,e.y)),hh(mod(vec2(i.x,r),g)+1.),f); }
  float H(vec2 u){ vec4 b=B(u); return b.x*(.5+.15*b.y)+rg(u,8.,5)*.3+.05; }
  vec4 C(vec2 u,float h){ vec4 b=B(u); vec3 c=mix(vec3(.13,.12,.115),mix(vec3(.33,.32,.31),vec3(.46,.43,.38),b.y),b.x*.7+.3*h); c=mix(c,vec3(.17,.2,.12),smoothstep(.58,.8,fb(u,5.,5))*.6); return vec4(c,.86-.15*b.x); }`,
  snow: `#define S 2.6
  float H(vec2 u){ vec2 w=wp(u,4.,.18); float dr=fb(vec2(w.x*.6,w.y*2.4),5.,4); return dr*.75+.18*fb(u,28.,4)+.07*fb(u,120.,2); }
  vec4 C(vec2 u,float h){ float m=fb(u,5.,5); vec3 c=mix(vec3(.5,.56,.66),vec3(.86,.89,.93),h*.75+m*.35); return vec4(c,.78-.2*step(.86,vn(u*256.,256.))); }`,
  plaster: `#define S 3.5
  float H(vec2 u){ vec3 v=voro(wp(u,6.,.1),7.); return fb(u,8.,6)*.7+.3*smoothstep(.0,.05,v.y-v.x); }
  vec4 C(vec2 u,float h){ float m=fb(u,3.,6); vec3 c=mix(vec3(.3,.23,.16),vec3(.53,.42,.3),m*.6+h*.4); c*=.75+.4*fb(u+.4,9.,4); return vec4(c,.97); }`,
};

const VERT = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';

/** Рисует поверхность на видеокарте. Цвет хранится как sqrt(линейный) — точнее в тенях */
export function bakeSurface(renderer: THREE.WebGLRenderer, id: SurfaceId, size: number): Surface {
  const make = () => {
    const rt = new THREE.WebGLRenderTarget(size, size, {
      depthBuffer: false, generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping,
    });
    rt.texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return rt;
  };
  const run = (body: string) => {
    const rt = make();
    const mat = new THREE.ShaderMaterial({
      vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `precision highp float; varying vec2 vUv; ${COMMON}\n${DEF[id]}\nvoid main(){ vec2 u=vUv; ${body} }`,
    });
    const q = new FullScreenQuad(mat);
    renderer.setRenderTarget(rt);
    q.render(renderer);
    renderer.setRenderTarget(null);
    q.dispose();
    mat.dispose();
    return rt.texture;
  };
  return {
    a: run('float h=H(u); vec4 c=C(u,h); gl_FragColor=vec4(sqrt(clamp(c.rgb,0.,1.)),c.a);'),
    n: run(`float e=1./${size.toFixed(1)}; float h=H(u); vec2 g=vec2(H(u-vec2(e,0.))-H(u+vec2(e,0.)),H(u-vec2(0.,e))-H(u+vec2(0.,e)))*S*${(size / 512 * 1.6).toFixed(2)};
      vec3 n=normalize(vec3(g,1.)); gl_FragColor=vec4(n*.5+.5,h);`),
  };
}

// ───────── Орнамент «қошқар мүйіз» (канва) — для ковров, щитов, кайм одежды ─────────
// У каждой культуры свой узор: steppe — қошқар мүйіз, meander — греческий, waves — японские волны, lattice — корейская решётка,
// lozenge — европейские ромбы, star — восьмиконечные звёзды, lotus — лепестки лотоса.
export type OrnamentId = 'steppe' | 'meander' | 'waves' | 'lattice' | 'lozenge' | 'star' | 'lotus';

const DRAW: Record<Exclude<OrnamentId, 'steppe'>, (g: CanvasRenderingContext2D) => void> = {
  meander: (g) => {
    g.lineWidth = 10;
    g.lineCap = 'butt';
    for (const x of [0, 128]) {
      g.beginPath();
      [[0, 106], [16, 106], [16, 24], [112, 24], [112, 88], [48, 88], [48, 56], [80, 56]].forEach(([a, b], i) => (i ? g.lineTo(x + a, b) : g.moveTo(x + a, b)));
      g.moveTo(x + 16, 106);
      g.lineTo(x + 128, 106);
      g.stroke();
    }
  },
  waves: (g) => {
    g.lineWidth = 6;
    for (let row = 0; row < 4; row++) for (let i = -1; i < 5; i++) {
      const x = i * 64 + (row % 2) * 32 + 32, y = 40 + row * 28;
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#000';
      g.beginPath();
      g.arc(x, y, 34, Math.PI, 0);
      g.fill();
      for (const r of [31, 20, 9]) {
        g.beginPath();
        g.arc(x, y, r, Math.PI, 0);
        g.stroke();
      }
    }
  },
  lattice: (g) => {
    g.lineWidth = 8;
    for (const x of [0, 128]) {
      g.strokeRect(x + 40, 40, 48, 48);
      g.beginPath();
      for (const [a, b, c, d] of [[0, 64, 40, 64], [88, 64, 128, 64], [64, 14, 64, 40], [64, 88, 64, 114], [20, 14, 20, 114], [108, 14, 108, 114]]) {
        g.moveTo(x + a, b);
        g.lineTo(x + c, d);
      }
      g.stroke();
      g.fillRect(x + 54, 54, 20, 20);
    }
  },
  lozenge: (g) => {
    g.lineWidth = 7;
    for (const x of [64, 192]) {
      g.beginPath();
      g.moveTo(x, 14); g.lineTo(x + 58, 64); g.lineTo(x, 114); g.lineTo(x - 58, 64); g.closePath();
      g.stroke();
      g.beginPath();
      g.moveTo(x, 40); g.lineTo(x + 26, 64); g.lineTo(x, 88); g.lineTo(x - 26, 64);
      g.fill();
    }
  },
  star: (g) => {
    g.lineWidth = 7;
    for (const x of [64, 192]) {
      for (const a of [0, Math.PI / 4]) {
        g.save();
        g.translate(x, 64);
        g.rotate(a);
        g.strokeRect(-31, -31, 62, 62);
        g.restore();
      }
      g.beginPath();
      g.arc(x, 64, 12, 0, 7);
      g.fill();
      g.beginPath();
      g.moveTo(x + 44, 64); g.lineTo(x + 84, 64);
      g.stroke();
    }
  },
  lotus: (g) => {
    g.lineWidth = 6;
    for (const x of [32, 96, 160, 224]) for (const w of [26, 13]) {
      g.beginPath();
      g.moveTo(x - w, 112);
      g.quadraticCurveTo(x - w * 1.1, 52, x, w > 20 ? 18 : 50);
      g.quadraticCurveTo(x + w * 1.1, 52, x + w, 112);
      if (w > 20) g.stroke();
      else g.fill();
    }
  },
};

export function ornamentTexture(renderer: THREE.WebGLRenderer, id: OrnamentId = 'steppe'): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 128);
  g.strokeStyle = '#fff';
  g.lineWidth = 11;
  g.lineCap = 'round';
  const horn = (cx: number, dir: number) => {
    g.beginPath();
    g.moveTo(cx, 112);
    g.bezierCurveTo(cx, 60, cx + dir * 18, 22, cx + dir * 42, 26);
    g.bezierCurveTo(cx + dir * 66, 32, cx + dir * 60, 72, cx + dir * 36, 66);
    g.bezierCurveTo(cx + dir * 24, 62, cx + dir * 30, 46, cx + dir * 40, 48);
    g.stroke();
  };
  if (id !== 'steppe') {
    g.fillStyle = '#fff';
    DRAW[id](g);
    g.fillStyle = '#fff';
  } else for (const cx of [64, 192]) {
    horn(cx, 1);
    horn(cx, -1);
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(cx, 12); g.lineTo(cx + 9, 26); g.lineTo(cx, 40); g.lineTo(cx - 9, 26);
    g.fill();
  }
  g.fillRect(0, 118, 256, 6);
  g.fillRect(0, 2, 256, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return t;
}
