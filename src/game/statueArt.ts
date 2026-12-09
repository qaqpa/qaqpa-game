// Каменные статуи Зала славы (стиль — референс «итог примера Абылай хан.jpg»).
// Рисуем вектором (SVG 200×400), затем переводим в пиксель-арт 64×128 через pixelate().
import type { Statue } from '../content/types';

const LINE = '#1c1c24';
const STONE = { hi: '#c4c4cc', light: '#a6a6b0', mid: '#868692', dark: '#62626e', deep: '#44444e' };
const ORANGE = '#e8913a';

type Hat = 'khan' | 'helmet' | 'borik' | 'none';
type Pose = 'swordStaff' | 'spearShield' | 'scroll' | 'saber' | 'book' | 'staff' | 'handOnChest';

interface Fig {
  hat: Hat;
  pose: Pose;
  beard: 'short' | 'long' | 'mustache' | 'none';
  cape: boolean; // меховая накидка
  coat?: boolean; // пальто вместо халата (XX век)
}

const defs = `<defs>
  <linearGradient id="st" x1="0" y1="0" x2="1" y2="0.25">
    <stop offset="0" stop-color="${STONE.hi}"/><stop offset=".5" stop-color="${STONE.mid}"/><stop offset="1" stop-color="${STONE.deep}"/>
  </linearGradient>
  <linearGradient id="stDark" x1="0" y1="0" x2="1" y2="0.2">
    <stop offset="0" stop-color="${STONE.mid}"/><stop offset="1" stop-color="${STONE.deep}"/>
  </linearGradient>
  <linearGradient id="face" x1="0" y1="0" x2="1" y2="0.3">
    <stop offset="0" stop-color="${STONE.hi}"/><stop offset="1" stop-color="${STONE.dark}"/>
  </linearGradient>
  <linearGradient id="blade" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#dfe2ea"/><stop offset=".5" stop-color="#b4b8c4"/><stop offset="1" stop-color="#7a7e8a"/>
  </linearGradient>
</defs>`;

const S = `stroke="${LINE}" stroke-width="3" stroke-linejoin="round"`;

/** Узор «қошқар мүйіз» (маленький, для каймы) */
function hornMotif(x: number, y: number, k = 1, col = STONE.hi) {
  return `<path transform="translate(${x} ${y}) scale(${k})" d="M0,6 C0,0 -4,-3 -8,-1 C-11,1 -9,5 -6,4 M0,6 C0,0 4,-3 8,-1 C11,1 9,5 6,4" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`;
}

function pedestal() {
  let orn = '';
  for (let x = 46; x <= 154; x += 18) orn += `<rect x="${x - 3}" y="368" width="6" height="6" fill="${STONE.dark}"/>`;
  return `
  <rect x="22" y="296" width="156" height="16" fill="${STONE.mid}" ${S}/>
  <rect x="24" y="298" width="152" height="4" fill="${STONE.hi}"/>
  <rect x="30" y="312" width="140" height="74" fill="#3c3d48" ${S}/>
  <rect x="36" y="318" width="128" height="10" fill="#4c4d58"/>
  <rect x="38" y="332" width="124" height="22" fill="#2a2b34" stroke="#1a1a20" stroke-width="2"/>
  <rect x="40" y="338" width="120" height="6" fill="${ORANGE}"/>
  <rect x="90" y="338" width="20" height="12" fill="${ORANGE}"/>
  <rect x="94" y="344" width="12" height="2" fill="#ffc07a"/>
  ${orn}
  <rect x="16" y="384" width="168" height="16" fill="#2a2b34" ${S}/>
  <rect x="18" y="386" width="164" height="3" fill="#50515c"/>`;
}

function hat(type: Hat) {
  switch (type) {
    case 'khan':
      return `
      <path d="M80,68 Q82,30 100,10 Q118,30 120,68 Z" fill="url(#st)" ${S}/>
      <path d="M100,14 L100,64" stroke="${STONE.dark}" stroke-width="3"/>
      ${hornMotif(100, 42, 1.3)}
      <circle cx="100" cy="10" r="4" fill="${STONE.light}" ${S}/>
      <path d="M70,76 Q70,60 100,58 Q130,60 130,76 Q130,86 100,86 Q70,86 70,76 Z" fill="url(#st)" ${S}/>
      <path d="M76,72 l3,-6 M86,70 l2,-7 M96,69 l1,-7 M106,69 l-1,-7 M116,70 l-2,-7 M124,72 l-3,-6 M80,80 l2,4 M92,82 l1,3 M108,82 l-1,3 M120,80 l-2,4" stroke="${STONE.dark}" stroke-width="2" stroke-linecap="round"/>`;
    case 'helmet':
      return `
      <path d="M76,108 Q72,90 78,74 L122,74 Q128,90 124,108 Q118,96 114,82 L86,82 Q82,96 76,108 Z" fill="${STONE.dark}" ${S}/>
      <path d="M80,92 l0,10 M86,88 l0,12 M114,88 l0,12 M120,92 l0,10" stroke="${STONE.deep}" stroke-width="2" stroke-dasharray="3 2"/>
      <path d="M78,76 Q78,40 100,32 Q122,40 122,76 Z" fill="url(#st)" ${S}/>
      <path d="M100,32 L100,8" stroke="${LINE}" stroke-width="5"/><path d="M100,30 L100,10" stroke="${STONE.hi}" stroke-width="2"/>
      <path d="M96,12 Q100,0 104,12" fill="${STONE.light}" ${S}/>
      <rect x="76" y="70" width="48" height="8" rx="2" fill="${STONE.light}" ${S}/>
      <path d="M100,76 L100,94" stroke="${LINE}" stroke-width="5"/><path d="M100,77 L100,92" stroke="${STONE.light}" stroke-width="2"/>
      <path d="M88,50 Q100,44 112,50" fill="none" stroke="${STONE.hi}" stroke-width="2.5"/>`;
    case 'borik':
      return `
      <path d="M80,72 Q78,46 100,42 Q122,46 120,72 Z" fill="url(#stDark)" ${S}/>
      <path d="M90,48 Q100,44 110,48" fill="none" stroke="${STONE.light}" stroke-width="2"/>
      <path d="M72,78 Q72,64 100,62 Q128,64 128,78 Q128,86 100,86 Q72,86 72,78 Z" fill="url(#st)" ${S}/>
      <path d="M80,74 l2,-6 M90,72 l1,-7 M100,71 l0,-7 M110,72 l-1,-7 M120,74 l-2,-6" stroke="${STONE.dark}" stroke-width="2" stroke-linecap="round"/>`;
    case 'none':
      return `<path d="M78,90 Q76,62 100,60 Q124,62 122,90 Q118,74 100,72 Q84,72 78,90 Z" fill="${STONE.dark}" ${S}/>
      <path d="M86,70 Q96,66 108,68" fill="none" stroke="${STONE.light}" stroke-width="2"/>`;
  }
}

function head(f: Fig) {
  const beard =
    f.beard === 'short'
      ? `<path d="M84,100 Q86,122 100,128 Q114,122 116,100 Q110,110 100,110 Q90,110 84,100 Z" fill="${STONE.dark}" ${S}/>`
      : f.beard === 'long'
        ? `<path d="M82,98 Q84,138 100,148 Q116,138 118,98 Q110,110 100,110 Q90,110 82,98 Z" fill="${STONE.dark}" ${S}/>
           <path d="M94,116 L96,140 M106,116 L104,140 M100,114 L100,144" stroke="${STONE.mid}" stroke-width="2"/>`
        : '';
  const mustache = f.beard !== 'none' ? `<path d="M88,104 Q94,98 100,102 Q106,98 112,104 Q106,106 100,104 Q94,106 88,104 Z" fill="${STONE.deep}" ${S}/>` : '';
  return `
  <rect x="91" y="104" width="18" height="18" fill="${STONE.dark}" ${S}/>
  <ellipse cx="78" cy="92" rx="5" ry="8" fill="${STONE.mid}" ${S}/>
  <ellipse cx="122" cy="92" rx="5" ry="8" fill="${STONE.dark}" ${S}/>
  <path d="M80,80 Q80,64 100,64 Q120,64 120,80 L120,96 Q118,114 100,118 Q82,114 80,96 Z" fill="url(#face)" ${S}/>
  <path d="M85,83 L95,81 M105,81 L115,83" stroke="${LINE}" stroke-width="3" stroke-linecap="round"/>
  <path d="M87,88 L94,88 M106,88 L113,88" stroke="${LINE}" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M100,86 L98,99 L103,99" fill="none" stroke="${STONE.deep}" stroke-width="2.4"/>
  <path d="M84,94 Q86,104 92,108" fill="none" stroke="${STONE.dark}" stroke-width="2"/>
  <path d="M94,108 L106,108" stroke="${LINE}" stroke-width="2"/>
  ${beard}${mustache}
  ${hat(f.hat)}`;
}

/** Халат с орнаментом, пояс, сапоги */
function robe(f: Fig) {
  let hemOrn = '';
  for (let x = 58; x <= 142; x += 14) hemOrn += hornMotif(x, 266, 0.8, STONE.hi);
  let lapel = '';
  for (let y = 150; y <= 270; y += 16) lapel += `<path d="M${88 - (y - 150) * 0.06},${y} l-4,5 l4,5 M${112 + (y - 150) * 0.06},${y} l4,5 l-4,5" fill="none" stroke="${STONE.hi}" stroke-width="2"/>`;
  const boots = `
  <path d="M70,286 L70,300 L98,300 L96,284 Z" fill="${STONE.deep}" ${S}/>
  <path d="M104,284 L102,300 L130,300 L130,286 Z" fill="${STONE.deep}" ${S}/>`;
  if (f.coat) {
    let btn = '';
    for (let y = 150; y <= 260; y += 18) btn += `<circle cx="104" cy="${y}" r="3" fill="${STONE.hi}" ${S}/>`;
    return `${boots}
    <path d="M62,128 Q54,210 58,290 L142,290 Q146,210 138,128 Q120,120 100,120 Q80,120 62,128 Z" fill="url(#st)" ${S}/>
    <path d="M100,124 L96,290" stroke="${LINE}" stroke-width="3"/>
    <path d="M86,122 L100,150 L114,122" fill="${STONE.dark}" ${S}/>
    <path d="M74,200 L90,206 M110,206 L126,200" stroke="${STONE.dark}" stroke-width="3"/>
    <path d="M70,170 Q66,230 70,280 M130,170 Q134,230 130,280" fill="none" stroke="${STONE.dark}" stroke-width="2.5"/>
    ${btn}`;
  }
  return `${boots}
  <path d="M60,130 Q50,210 42,292 L158,292 Q150,210 140,130 Q120,122 100,122 Q80,122 60,130 Z" fill="url(#st)" ${S}/>
  <path d="M92,140 L84,292 L116,292 L108,140 Z" fill="${STONE.dark}" ${S}/>
  <path d="M100,150 L100,290" stroke="${STONE.deep}" stroke-width="2"/>
  ${lapel}
  <path d="M44,262 L156,262 L158,292 L42,292 Z" fill="${STONE.dark}" ${S}/>
  ${hemOrn}
  <path d="M64,160 Q58,220 54,256 M136,160 Q142,220 146,256" fill="none" stroke="${STONE.dark}" stroke-width="3"/>
  <path d="M58,190 Q100,204 142,190 L142,204 Q100,218 58,204 Z" fill="${STONE.deep}" ${S}/>
  ${[70, 84, 116, 130].map((x) => `<rect x="${x - 3}" y="${196 + Math.abs(x - 100) * -0.1}" width="6" height="7" fill="${STONE.light}"/>`).join('')}
  <rect x="92" y="194" width="16" height="14" rx="2" fill="${STONE.light}" ${S}/>`;
}

function cape() {
  let fur = '';
  for (let i = 0; i < 18; i++) {
    const t = i / 17, x = 50 + t * 100, y = 140 - Math.sin(t * Math.PI) * 18;
    fur += `<path d="M${x},${y} l${i % 2 ? 3 : -3},-8" stroke="${i % 2 ? STONE.hi : STONE.dark}" stroke-width="2.4" stroke-linecap="round"/>`;
  }
  return {
    back: `<path d="M50,140 L28,294 L172,294 L150,140 Z" fill="${STONE.deep}" ${S}/>
           <path d="M40,200 L34,290 M160,200 L166,290" stroke="${STONE.dark}" stroke-width="3"/>`,
    front: `<path d="M44,150 Q46,118 100,114 Q154,118 156,150 Q150,160 132,154 Q100,130 68,154 Q50,160 44,150 Z" fill="url(#st)" ${S}/>${fur}`,
  };
}

const sleeve = (x1: number, y1: number, x2: number, y2: number) =>
  `<path d="M${x1},${y1} L${x2},${y2}" stroke="${LINE}" stroke-width="22" stroke-linecap="round"/><path d="M${x1},${y1} L${x2},${y2}" stroke="${STONE.mid}" stroke-width="16" stroke-linecap="round"/>
   <path d="M${x1 - 4},${y1} L${x2 - 4},${y2}" stroke="${STONE.light}" stroke-width="5" stroke-linecap="round"/>`;
const hand = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="9" fill="${STONE.light}" ${S}/><path d="M${x - 5},${y - 2} l10,0 M${x - 5},${y + 2} l10,0" stroke="${STONE.dark}" stroke-width="1.6"/>`;

function sword(x: number, top: number, bottom: number) {
  return `<path d="M${x - 6},${top + 30} L${x + 6},${top + 30} L${x + 4},${bottom - 10} L${x},${bottom} L${x - 4},${bottom - 10} Z" fill="url(#blade)" ${S}/>
  <path d="M${x},${top + 34} L${x},${bottom - 12}" stroke="#eef0f4" stroke-width="1.6"/>
  <rect x="${x - 18}" y="${top + 22}" width="36" height="8" rx="3" fill="${STONE.light}" ${S}/>
  <rect x="${x - 4}" y="${top}" width="8" height="24" fill="${STONE.dark}" ${S}/>
  <circle cx="${x}" cy="${top - 2}" r="6" fill="${STONE.light}" ${S}/>`;
}

function props(f: Fig) {
  switch (f.pose) {
    case 'swordStaff':
      // правая рука на посохе, левая на рукояти меча (как на референсе)
      return {
        back: '',
        front: `<path d="M58,190 L58,300" stroke="${LINE}" stroke-width="9"/><path d="M58,190 L58,298" stroke="${STONE.mid}" stroke-width="4"/>
          ${sleeve(66, 140, 60, 186)}${hand(60, 192)}
          ${sword(104, 168, 300)}
          ${sleeve(136, 140, 112, 190)}${hand(108, 192)}`,
      };
    case 'spearShield':
      return {
        back: `<path d="M152,8 L152,300" stroke="${LINE}" stroke-width="8"/><path d="M152,30 L152,298" stroke="${STONE.dark}" stroke-width="3"/>
          <path d="M146,30 L152,4 L158,30 Z" fill="url(#blade)" ${S}/><path d="M144,34 Q152,44 160,34" fill="${STONE.light}" ${S}/>`,
        front: `${sleeve(134, 142, 148, 178)}${hand(150, 182)}
          <circle cx="66" cy="214" r="32" fill="url(#st)" ${S}/><circle cx="66" cy="214" r="24" fill="none" stroke="${STONE.dark}" stroke-width="3"/>
          <circle cx="66" cy="214" r="8" fill="${STONE.hi}" ${S}/>
          ${hornMotif(66, 192, 1.1)}${hornMotif(66, 228, 1.1)}`,
      };
    case 'scroll':
      return {
        back: '',
        front: `${sleeve(64, 142, 74, 184)}${sleeve(136, 142, 126, 184)}
          <rect x="70" y="168" width="60" height="44" fill="${STONE.hi}" ${S}/>
          <rect x="66" y="162" width="68" height="9" rx="4" fill="${STONE.mid}" ${S}/><rect x="66" y="208" width="68" height="9" rx="4" fill="${STONE.mid}" ${S}/>
          <path d="M78,180 L122,180 M78,188 L118,188 M78,196 L122,196 M78,204 L110,204" stroke="${STONE.dark}" stroke-width="2"/>
          ${hand(68, 190)}${hand(132, 190)}`,
      };
    case 'saber':
      return {
        back: `<path d="M150,108 Q176,70 176,20" fill="none" stroke="${LINE}" stroke-width="9" stroke-linecap="round"/>
          <path d="M150,108 Q176,70 176,20" fill="none" stroke="url(#blade)" stroke-width="5" stroke-linecap="round"/>`,
        front: `${sleeve(132, 142, 148, 112)}<rect x="140" y="104" width="20" height="6" rx="2" fill="${STONE.light}" ${S}/>${hand(148, 116)}
          ${sleeve(66, 142, 70, 190)}${hand(72, 196)}`,
      };
    case 'book':
      return {
        back: '',
        front: `${sleeve(66, 140, 84, 184)}${sleeve(134, 140, 118, 184)}
          <path d="M80,170 L100,176 L120,170 L120,204 L100,210 L80,204 Z" fill="${STONE.light}" ${S}/>
          <path d="M100,176 L100,210" stroke="${LINE}" stroke-width="2"/>
          <path d="M86,182 L96,185 M86,190 L96,193 M104,185 L114,182 M104,193 L114,190" stroke="${STONE.dark}" stroke-width="1.6"/>
          ${hand(84, 196)}${hand(116, 196)}`,
      };
    case 'staff':
      return {
        back: '',
        front: `<path d="M62,120 L62,300" stroke="${LINE}" stroke-width="9"/><path d="M62,122 L62,298" stroke="${STONE.mid}" stroke-width="4"/>
          <path d="M54,126 Q62,108 70,126 Q62,120 54,126 Z" fill="${STONE.light}" ${S}/>
          ${sleeve(70, 140, 64, 180)}${hand(64, 184)}${sleeve(132, 142, 120, 186)}${hand(116, 190)}`,
      };
    case 'handOnChest':
      return {
        back: '',
        front: `${sleeve(66, 142, 70, 196)}${hand(72, 200)}${sleeve(134, 142, 112, 160)}${hand(106, 160)}`,
      };
  }
}

function figure(f: Fig) {
  const c = f.cape ? cape() : { back: '', front: '' };
  const p = props(f);
  const medal = f.cape && f.hat === 'khan' ? `<circle cx="100" cy="146" r="9" fill="${STONE.hi}" ${S}/><circle cx="100" cy="146" r="4" fill="${STONE.dark}"/>` : '';
  // голова чуть крупнее (так лицо читается в пиксель-арте), вся фигура немного ниже, чтобы шапка влезла
  const bigHead = `<g transform="translate(100 120) scale(1.16) translate(-100 -120)">${head(f)}</g>`;
  return `<g transform="translate(100 300) scale(0.94) translate(-100 -300)">${c.back}${p.back}${robe(f)}${c.front}${medal}${bigHead}${p.front}</g>`;
}

const FIGURES: Record<Statue['figure'], Fig[]> = {
  khan: [{ hat: 'khan', pose: 'swordStaff', beard: 'short', cape: true }],
  helmet: [{ hat: 'helmet', pose: 'spearShield', beard: 'short', cape: false }],
  scroll: [{ hat: 'borik', pose: 'scroll', beard: 'long', cape: true }],
  saber: [{ hat: 'helmet', pose: 'saber', beard: 'short', cape: true }],
  coat: [{ hat: 'none', pose: 'book', beard: 'mustache', cape: false, coat: true }],
  pair: [
    { hat: 'khan', pose: 'staff', beard: 'long', cape: false },
    { hat: 'borik', pose: 'handOnChest', beard: 'short', cape: false },
  ],
};

/** SVG статуи 200×400 на постаменте */
export function statueSvg(type: Statue['figure']): string {
  const figs = FIGURES[type];
  let body = '';
  if (figs.length === 1) body = figure(figs[0]);
  else {
    // две фигуры поменьше, ноги на уровне постамента (y = 300)
    const k = 0.62;
    body = figs.map((f, i) => `<g transform="translate(${(i ? 128 : 72) - 100 * k} ${300 - 300 * k}) scale(${k})">${figure(f)}</g>`).join('');
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="400" viewBox="0 0 200 400">${defs}${pedestal()}${body}</svg>`;
}
