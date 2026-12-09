// Портреты новых персонажей (оригинальный векторный SVG), собираются из деталей:
// лицо + причёска + борода + головной убор + одежда. Так проще добавлять героев новых глав.
import type { SpeakerId } from '../content/types';
import { LINE, eyes, horn, mirror, type EyeSpec } from './portraits';

type Age = 'young' | 'adult' | 'old';
type Hair = 'shaggy' | 'fringe' | 'short' | 'none';
type Beard = 'none' | 'mustache' | 'goatee' | 'full' | 'white';
type Hat = 'none' | 'borik' | 'helmet' | 'plumed' | 'oirat';

interface Spec {
  age: Age;
  skin: string;
  hair: Hair;
  hairColor: string;
  beard: Beard;
  hat: Hat;
  robe: [string, string]; // верх / низ градиента
  trim: string;
  fur?: boolean; // меховой воротник
  armor?: boolean; // ламеллярный доспех поверх халата
  rags?: boolean; // заплаты (бедная одежда)
  suit?: boolean; // костюм начала XX века: пиджак, белый воротник, галстук
  iris: [string, string];
  hatColor?: string;
}

const EYES: Record<Age, EyeSpec> = {
  young: {
    white: 'M146,276 Q158,260 184,262 Q194,267 192,278 Q182,292 164,292 Q150,289 146,276Z',
    lash: 'M140,276 Q154,254 188,258 L197,266 Q192,263 186,264 Q160,260 146,282Z',
    lower: 'M152,290 Q170,296 188,287',
    lid: 'M138,256 Q166,246 200,258 L200,296 Q166,302 138,294Z',
    ix: 172, iy: 278, ir: 12,
  },
  adult: {
    white: 'M146,276 Q160,262 186,265 Q193,269 191,276 Q180,288 162,287 Q151,285 146,276Z',
    lash: 'M141,277 Q156,258 189,262 L196,270 Q192,266 186,267 Q162,264 146,281Z',
    lower: 'M153,287 Q170,292 186,284',
    lid: 'M139,258 Q166,250 198,260 L198,292 Q166,298 139,290Z',
    ix: 171, iy: 276, ir: 10,
  },
  old: {
    white: 'M150,280 Q168,272 188,279 Q182,288 168,288 Q156,287 150,280Z',
    lash: 'M146,281 Q166,268 192,278 L192,282 Q168,274 148,284Z',
    lower: 'M156,289 Q170,292 184,287',
    lid: 'M144,268 Q168,260 196,270 L196,294 Q168,298 144,292Z',
    ix: 170, iy: 281, ir: 7,
  },
};

function body(id: string, s: Spec) {
  if (s.suit) return suit(s);
  const robe = `<path d="M56,600 L78,472 Q110,424 180,414 L200,452 L220,414 Q290,424 322,472 L344,600Z" fill="url(#${id}-robe)" stroke="${LINE}" stroke-width="3"/>`;
  const lapels = `<path d="M180,414 L200,452 L188,600 M220,414 L200,452 L212,600" fill="none" stroke="${s.trim}" stroke-width="8"/>`;
  const orn = `<g transform="translate(120 528) scale(1.5)" opacity=".85">${horn(s.trim, 2.5)}</g>`;
  const armor = s.armor
    ? `<path d="M84,600 L94,488 Q112,446 176,432 L200,456 L224,432 Q288,446 306,488 L316,600Z" fill="url(#${id}-steel)" stroke="${LINE}" stroke-width="3"/>
       <path d="M84,600 L94,488 Q112,446 176,432 L200,456 L224,432 Q288,446 306,488 L316,600Z" fill="url(#${id}-lam)" opacity=".6"/>
       <path d="M150,520 L250,520" stroke="${s.trim}" stroke-width="7"/>`
    : '';
  const fur = s.fur
    ? `<path d="M96,470 Q120,420 182,410 Q200,436 218,410 Q280,420 304,470 Q270,456 240,462 Q220,440 200,460 Q180,440 160,462 Q130,456 96,470Z" fill="#b8956a" stroke="#5a4028" stroke-width="2.5"/>
       <path d="M110,462 Q130,446 150,452 M250,452 Q270,446 290,462 M176,428 Q186,444 192,446 M224,428 Q214,444 208,446" stroke="#7a5a3a" stroke-width="2" fill="none"/>`
    : '';
  const rags = s.rags
    ? `<rect x="104" y="520" width="34" height="28" fill="#5a4a32" stroke="${LINE}" stroke-width="2" transform="rotate(-8 120 534)"/>
       <rect x="262" y="548" width="28" height="24" fill="#6a5034" stroke="${LINE}" stroke-width="2" transform="rotate(10 276 560)"/>
       <path d="M110,524 l6,4 M126,522 l4,6 M268,552 l5,5" stroke="#2a1a10" stroke-width="1.5"/>
       <path d="M96,590 l10,-14 l8,14 l10,-12 l8,12 M290,590 l8,-12 l8,12" fill="none" stroke="${LINE}" stroke-width="2"/>
       <path d="M110,500 Q200,512 290,500" stroke="#8a6a3a" stroke-width="6" fill="none"/>`
    : '';
  return `${robe}${robeDetails(id, s)}${s.rags ? '' : lapels + lapelOrnament(s)}${s.rags ? '' : orn + mirror(orn)}${armor}${armorDetails(id, s)}${rags}${fur}${furTexture(s)}${belt(s)}`;
}

/** Костюм начала XX века (Алаш): пиджак с лацканами, жилет, белая рубашка, галстук */
function suit(s: Spec) {
  const [top, bottom] = s.robe;
  return `
    <defs><linearGradient id="suit-g" x1="0" y1="0" x2="1" y2=".3"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient></defs>
    <path d="M52,600 L74,474 Q106,428 176,414 L224,414 Q294,428 326,474 L348,600Z" fill="url(#suit-g)" stroke="${LINE}" stroke-width="3"/>
    <path d="M172,414 L200,470 L228,414 L222,404 Q200,412 178,404Z" fill="#f4f0e6" stroke="${LINE}" stroke-width="2.5"/>
    <path d="M192,428 L208,428 L212,446 L204,520 L200,528 L196,520 L188,446Z" fill="#1c1a24" stroke="${LINE}" stroke-width="2"/>
    <path d="M150,440 L196,600 L204,600 L250,440 L230,480 L200,560 L170,480Z" fill="${bottom}" stroke="${LINE}" stroke-width="2.5"/>
    <path d="M176,414 L150,440 L176,470 L162,520 L196,600 M224,414 L250,440 L224,470 L238,520 L204,600" fill="none" stroke="${LINE}" stroke-width="3"/>
    <path d="M176,416 L156,440 L178,468" fill="none" stroke="rgba(255,255,255,.18)" stroke-width="4"/>
    <circle cx="206" cy="540" r="4" fill="${s.trim}" stroke="${LINE}" stroke-width="1.5"/><circle cx="208" cy="572" r="4" fill="${s.trim}" stroke="${LINE}" stroke-width="1.5"/>
    <path d="M90,600 Q96,530 120,486 M310,600 Q304,530 280,486" fill="none" stroke="rgba(0,0,0,.35)" stroke-width="5"/>
    <path d="M262,500 L292,496" stroke="#f4f0e6" stroke-width="5" stroke-linecap="round"/>`;
}

/** Складки ткани и тень под воротом */
function robeDetails(_id: string, s: Spec) {
  const fold = 'rgba(0,0,0,.28)', light = 'rgba(255,255,255,.14)';
  return `
    <path d="M70,600 Q86,520 104,480 M112,600 Q118,540 132,500 M290,600 Q282,530 268,488 M330,600 Q318,520 300,480" fill="none" stroke="${fold}" stroke-width="5" stroke-linecap="round"/>
    <path d="M84,560 Q92,520 106,492 M318,560 Q308,520 294,492" fill="none" stroke="${light}" stroke-width="4" stroke-linecap="round"/>
    <path d="M150,430 Q200,470 250,430 L250,446 Q200,488 150,446Z" fill="rgba(0,0,0,.25)"/>
    ${s.rags ? '' : `<path d="M78,472 Q110,424 180,414" fill="none" stroke="${light}" stroke-width="5"/>`}`;
}

/** Орнамент «қошқар мүйіз» вдоль бортов халата */
function lapelOrnament(s: Spec) {
  let g = '';
  for (let k = 0; k < 4; k++) {
    const t = k / 4, x = 184 + t * 6, y = 470 + t * 120;
    g += `<g transform="translate(${x - 14} ${y}) scale(.42)">${horn(s.trim, 3)}</g><g transform="translate(${414 - x} ${y}) scale(.42)">${horn(s.trim, 3)}</g>`;
  }
  return g;
}

/** Пояс с металлическими бляхами */
function belt(s: Spec) {
  if (s.rags) return '';
  let plates = '';
  for (let x = 96; x <= 304; x += 26) plates += `<rect x="${x - 6}" y="571" width="12" height="12" rx="2" fill="${s.trim}" stroke="#2a1608" stroke-width="2"/>`;
  return `<path d="M70,566 Q200,590 330,566 L332,588 Q200,612 68,588Z" fill="#3a2414" stroke="#160a04" stroke-width="3"/>${plates}
    <rect x="186" y="572" width="28" height="22" rx="4" fill="${s.trim}" stroke="#2a1608" stroke-width="3"/><rect x="194" y="578" width="12" height="10" fill="#2a1608"/>`;
}

/** Фактура меха: короткие штрихи */
function furTexture(s: Spec) {
  if (!s.fur) return '';
  let g = '';
  for (let i = 0; i < 26; i++) {
    const t = i / 25, x = 104 + t * 192, y = 466 - Math.sin(t * Math.PI) * 44 + (i % 3) * 4;
    g += `<path d="M${x},${y} l${(i % 2 ? 3 : -3)},-9" stroke="${i % 2 ? '#e0c494' : '#6a4a2a'}" stroke-width="2.5" stroke-linecap="round"/>`;
  }
  return g;
}

/** Наплечники и заклёпки доспеха */
function armorDetails(id: string, s: Spec) {
  if (!s.armor) return '';
  const pauldron = `<path d="M60,520 Q54,458 120,442 Q164,436 180,470 Q148,482 130,520 Q94,532 60,520Z" fill="url(#${id}-steel)" stroke="${LINE}" stroke-width="3"/>
    <path d="M66,514 Q96,524 128,512 Q146,480 174,470" fill="none" stroke="${s.trim}" stroke-width="5"/>
    <path d="M78,500 Q100,506 120,498 M86,484 Q104,488 124,482" fill="none" stroke="#1a1f2c" stroke-width="2"/>`;
  let rivets = '';
  for (let x = 120; x <= 280; x += 20) rivets += `<circle cx="${x}" cy="508" r="2.6" fill="#d0d6e2"/>`;
  return `${pauldron}${mirror(pauldron)}${rivets}`;
}

/** Светотень лица: скулы, тень у линии волос, блик на носу, складки у старших */
function faceDetails(s: Spec) {
  const shade = 'rgba(120,50,30,.22)';
  const old = s.age === 'old', young = s.age === 'young';
  return `
    <path d="M140,236 Q200,224 260,236 L262,252 Q200,240 138,252Z" fill="${shade}"/>
    <path d="M148,300 Q156,330 176,346" fill="none" stroke="${shade}" stroke-width="6" stroke-linecap="round"/>
    ${mirror(`<path d="M148,300 Q156,330 176,346" fill="none" stroke="${shade}" stroke-width="6" stroke-linecap="round"/>`)}
    <path d="M200,300 L203,316" stroke="#fff3e0" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>
    <path d="M194,322 Q197,326 201,324 M206,324 Q209,326 212,322" fill="none" stroke="#8a4a34" stroke-width="2" stroke-linecap="round"/>
    <path d="M131,272 Q137,282 133,294" fill="none" stroke="#9a5a40" stroke-width="2"/>
    ${mirror('<path d="M131,272 Q137,282 133,294" fill="none" stroke="#9a5a40" stroke-width="2"/>')}
    ${young ? '' : `<path d="M154,292 Q170,298 186,292" fill="none" stroke="#9a5a40" stroke-width="1.8" opacity=".7"/>${mirror('<path d="M154,292 Q170,298 186,292" fill="none" stroke="#9a5a40" stroke-width="1.8" opacity=".7"/>')}`}
    ${old ? `<path d="M176,334 Q170,350 176,362" fill="none" stroke="#9a5a40" stroke-width="2"/>${mirror('<path d="M176,334 Q170,350 176,362" fill="none" stroke="#9a5a40" stroke-width="2"/>')}` : ''}
    <path d="M150,318 Q176,370 200,384" fill="none" stroke="rgba(0,0,0,.15)" stroke-width="5"/>`;
}

/** Пряди лохматых волос */
function hairStrands(s: Spec) {
  if (s.hair !== 'shaggy') return '';
  return `<g fill="none" stroke="#5a4a5a" stroke-width="2.5" stroke-linecap="round" opacity=".7">
    <path d="M150,200 Q160,226 156,248"/><path d="M178,182 Q186,210 182,238"/><path d="M214,180 Q210,212 218,240"/><path d="M246,198 Q240,224 248,250"/>
    <path d="M130,236 Q122,254 126,272"/><path d="M272,236 Q280,256 274,276"/></g>`;
}

function hairBack(s: Spec) {
  if (s.hair === 'shaggy')
    return `<path d="M120,280 Q100,200 140,156 Q176,120 214,124 Q266,128 286,176 Q302,224 280,288 L266,262 Q262,206 200,196 Q140,206 136,262Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="3"/>`;
  return '';
}

function hairFront(s: Spec) {
  if (s.hair === 'shaggy')
    // Сабалақ — «лохматый»: торчащие пряди во все стороны
    return `
      <path d="M128,250 L112,214 L140,222 L126,176 L160,196 L156,150 L188,180 L200,136 L216,178 L246,146 L244,194 L278,174 L264,220 L292,216 L272,252 L262,230 L256,264 L240,226 L228,270 L214,228 L200,276 L188,228 L174,270 L162,228 L148,262 L140,232Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="3" stroke-linejoin="round"/>
      <path d="M170,190 Q200,178 236,192" fill="none" stroke="#7a6a5a" stroke-width="3" opacity=".5"/>`;
  if (s.hair === 'short')
    // аккуратная короткая стрижка с пробором
    return `<path d="M132,256 Q124,188 200,180 Q276,188 268,256 Q262,222 236,212 Q214,206 186,212 L170,226 Q148,226 132,256Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="3"/>
      <path d="M170,226 Q176,200 200,192" fill="none" stroke="#5a5060" stroke-width="2.5"/>`;
  if (s.hair === 'fringe')
    return `<path d="M136,226 L148,258 L160,236 L172,256 L184,238 L198,266 L212,238 L226,256 L240,236 L252,258 L264,226 Q240,200 200,198 Q160,200 136,226Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="2.5"/>`;
  return '';
}

function beard(s: Spec) {
  const mustache = `<path d="M200,334 C192,333 184,335 178,340 C175,343 173,350 172,356 C176,349 180,344 186,341 C191,339 196,339 200,339 C204,339 209,339 214,341 C220,344 224,349 228,356 C227,350 225,343 222,340 C216,335 208,333 200,334Z" fill="${s.hairColor}"/>`;
  switch (s.beard) {
    case 'mustache':
      return mustache;
    case 'goatee':
      return `${mustache}<path d="M188,364 Q200,400 212,364 Q206,372 200,372 Q194,372 188,364Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="1.5"/>`;
    case 'full':
      return `<path d="M140,300 Q138,370 170,402 Q190,420 200,424 Q210,420 230,402 Q262,370 260,300 Q248,344 228,356 Q214,360 200,360 Q186,360 172,356 Q152,344 140,300Z" fill="${s.hairColor}" stroke="${LINE}" stroke-width="2"/>${mustache}`;
    case 'white':
      return `<path d="M146,318 Q140,388 162,450 Q182,510 200,542 Q218,510 238,450 Q260,388 254,318 Q240,362 222,370 Q200,378 178,370 Q160,362 146,318Z" fill="url(#beard-white)" stroke="#9a958c" stroke-width="2"/>
        <g fill="none" stroke="#c9c3ba" stroke-width="1.6"><path d="M170,384 Q175,432 190,482"/><path d="M200,384 Q200,452 200,522"/><path d="M230,384 Q225,432 210,482"/></g>
        <path d="M200,342 C186,340 170,348 160,378 C174,360 188,354 200,355 C212,354 226,360 240,378 C230,348 214,340 200,342Z" fill="#fafafa" stroke="#a8a39b" stroke-width="1.5"/>`;
    default:
      return '';
  }
}

function hat(id: string, s: Spec) {
  const c = s.hatColor ?? '#7a1a26';
  switch (s.hat) {
    case 'borik':
      // бөрік: мягкий верх и широкая меховая опушка
      return `
        <path d="M144,206 Q138,130 200,118 Q262,130 256,206Z" fill="${c}" stroke="${LINE}" stroke-width="3"/>
        <path d="M200,120 L200,204 M170,128 Q164,170 166,204 M230,128 Q236,170 234,204" stroke="#f2c14e" stroke-width="2.5" fill="none" opacity=".8"/>
        <path d="M128,236 Q124,196 200,190 Q276,196 272,236 Q240,222 200,222 Q160,222 128,236Z" fill="#a8845a" stroke="#4a3018" stroke-width="3"/>
        <path d="M140,214 l6,10 M160,206 l4,12 M184,202 l2,12 M216,202 l-2,12 M240,206 l-4,12 M260,214 l-6,10" stroke="#6a4a2a" stroke-width="2"/>`;
    case 'oirat':
      // круглая шапка с отогнутыми полями и кистью на макушке
      return `
        <path d="M150,206 Q146,142 200,134 Q254,142 250,206Z" fill="${c}" stroke="${LINE}" stroke-width="3"/>
        <path d="M120,232 Q118,198 200,194 Q282,198 280,232 Q240,214 200,214 Q160,214 120,232Z" fill="#2a2440" stroke="${LINE}" stroke-width="3"/>
        <path d="M128,226 Q200,206 272,226" stroke="#f2c14e" stroke-width="3" fill="none"/>
        <path d="M200,134 Q180,150 176,176 M200,134 Q196,160 192,184 M200,134 Q206,160 210,184 M200,134 Q222,150 226,176" stroke="#d8303a" stroke-width="5" fill="none" stroke-linecap="round"/>
        <circle cx="200" cy="132" r="9" fill="url(#${id}-gold)" stroke="${LINE}" stroke-width="2"/>`;
    case 'helmet':
    case 'plumed': {
      const plume = s.hat === 'plumed'
        ? `<path d="M200,70 C192,50 196,26 206,10 C204,34 210,52 204,72Z" fill="#f4efe6" stroke="#6a5f55" stroke-width="1.5"/>`
        : `<path d="M200,78 Q186,96 184,124 M200,78 Q214,96 216,124" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      return `
        <path d="M126,218 L117,330 Q124,392 176,414 L180,384 Q150,356 144,300 L142,228Z" fill="url(#${id}-chain)" stroke="${LINE}" stroke-width="2.5"/>
        ${mirror(`<path d="M126,218 L117,330 Q124,392 176,414 L180,384 Q150,356 144,300 L142,228Z" fill="url(#${id}-chain)" stroke="${LINE}" stroke-width="2.5"/>`)}
        ${plume}
        <path d="M124,222 C122,164 160,124 200,88 C240,124 278,164 276,222Z" fill="url(#${id}-steel)" stroke="${LINE}" stroke-width="3"/>
        <path d="M200,90 L200,214 M200,90 Q168,150 160,216 M200,90 Q232,150 240,216" stroke="#1a2236" stroke-width="2" fill="none" opacity=".6"/>
        <path d="M150,202 C148,160 172,128 194,106 C180,136 168,170 168,206Z" fill="#fff" opacity=".25"/>
        <path d="M195,92 L200,64 L205,92Z" fill="url(#${id}-gold)" stroke="${LINE}" stroke-width="2"/>
        <path d="M120,204 Q200,190 280,204 L282,230 Q200,216 118,230Z" fill="url(#${id}-gold)" stroke="${LINE}" stroke-width="3"/>`;
    }
    default:
      return '';
  }
}

function build(id: string, s: Spec) {
  const old = s.age === 'old';
  const young = s.age === 'young';
  const ear = `<path d="M139,262 Q124,262 126,286 Q130,308 146,306Z" fill="url(#${id}-skin)" stroke="${LINE}" stroke-width="2.5"/>`;
  const browCol = old ? '#f2f0ec' : s.hairColor;
  const brow = young
    ? `<path d="M148,250 Q168,242 190,250 L189,255 Q168,248 150,256Z" fill="${LINE}"/>`
    : `<path d="M146,252 Q168,240 192,252 L191,259 Q168,248 148,259Z" fill="${browCol}" stroke="${LINE}" stroke-width="1"/>`;
  const wrinkles = old
    ? `<path d="M168,226 Q200,218 232,226 M175,237 Q200,231 225,237" fill="none" stroke="#a87458" stroke-width="1.8" opacity=".7"/>
       <path d="M178,330 Q170,346 173,358" fill="none" stroke="#a87458" stroke-width="1.8" opacity=".6"/>${mirror('<path d="M178,330 Q170,346 173,358" fill="none" stroke="#a87458" stroke-width="1.8" opacity=".6"/>')}`
    : '';
  const blush = young ? `<ellipse cx="158" cy="314" rx="13" ry="5" fill="#ff8a8a" opacity=".28"/><ellipse cx="242" cy="314" rx="13" ry="5" fill="#ff8a8a" opacity=".28"/>` : '';
  const mouthY = young ? 342 : 352;
  return `
<svg viewBox="0 0 400 600" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="${id}-skin" cx=".38" cy=".35" r=".8"><stop offset="0" stop-color="#ffe2c8"/><stop offset=".6" stop-color="${s.skin}"/><stop offset="1" stop-color="#b87a5c"/></radialGradient>
    <linearGradient id="${id}-robe" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${s.robe[0]}"/><stop offset="1" stop-color="${s.robe[1]}"/></linearGradient>
    <linearGradient id="${id}-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a96aa"/><stop offset=".55" stop-color="#3c4558"/><stop offset="1" stop-color="#1a1f2c"/></linearGradient>
    <linearGradient id="${id}-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1b0"/><stop offset=".4" stop-color="#f2c14e"/><stop offset="1" stop-color="#8a5a18"/></linearGradient>
    <linearGradient id="beard-white" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d4cfc6"/></linearGradient>
    <radialGradient id="${id}-iris" cx=".45" cy=".4" r=".7"><stop offset="0" stop-color="${s.iris[0]}"/><stop offset=".6" stop-color="${s.iris[1]}"/><stop offset="1" stop-color="#1a0c06"/></radialGradient>
    <pattern id="${id}-chain" width="8" height="7" patternUnits="userSpaceOnUse"><rect width="8" height="7" fill="#4b5568"/><circle cx="4" cy="3.5" r="2.8" fill="none" stroke="#a9b4c6" stroke-width="1.2"/></pattern>
    <pattern id="${id}-lam" width="16" height="12" patternUnits="userSpaceOnUse"><rect x="1" y="1" width="14" height="10" rx="3" fill="none" stroke="#0e1424" stroke-width="1.5"/></pattern>
  </defs>
  ${hairBack(s)}
  ${body(id, s)}
  <path d="M180,352 L178,424 Q200,436 222,424 L220,352Z" fill="url(#${id}-skin)" stroke="${LINE}" stroke-width="2.5"/>
  <path d="M180,368 Q200,392 220,368 L220,388 Q200,408 180,388Z" fill="#b8785c" opacity=".5"/>
  ${ear}${mirror(ear)}
  <path d="M136,254 C136,320 160,364 200,388 C240,364 264,320 264,254 C264,194 237,166 200,166 C163,166 136,194 136,254Z" fill="url(#${id}-skin)" stroke="${LINE}" stroke-width="3"/>
  <path d="M264,254 C264,320 240,364 200,388 C228,356 240,320 240,266 C240,226 232,204 222,194 C248,204 264,226 264,254Z" fill="#b8785c" opacity=".45"/>
  ${blush}${wrinkles}
  ${faceDetails(s)}
  ${hairFront(s)}${hairStrands(s)}
  ${brow}${mirror(brow)}
  ${eyes(id, EYES[s.age], s.skin)}
  <path d="M205,296 Q201,312 196,321 Q203,324 209,320" fill="none" stroke="#a0604a" stroke-width="2.2" stroke-linecap="round"/>
  <g class="mouth-closed"><path d="M189,${mouthY} Q200,${mouthY + 4} 211,${mouthY - 1}" fill="none" stroke="#6b2e24" stroke-width="2.6" stroke-linecap="round"/></g>
  <g class="mouth-open"><path d="M190,${mouthY - 2} Q200,${mouthY - 4} 210,${mouthY - 2} Q206,${mouthY + 10} 200,${mouthY + 10} Q194,${mouthY + 10} 190,${mouthY - 2}Z" fill="#4a1414" stroke="#2a0a0a" stroke-width="1.5"/></g>
  ${beard(s)}
  ${hat(id, s)}
</svg>`;
}

const SPECS: Partial<Record<SpeakerId, Spec>> = {
  // Төле би — мудрый старец в бөріке
  tole: {
    age: 'old', skin: '#e2ae88', hair: 'none', hairColor: '#ecebe8', beard: 'white', hat: 'borik', hatColor: '#3a5a3a',
    robe: ['#2e6a4a', '#0e2a1c'], trim: '#f2c14e', fur: true, iris: ['#b07a42', '#5a3216'],
  },
  // Сабалақ — лохматый юноша в бедной одежде
  sabalaq: {
    age: 'young', skin: '#e8b48a', hair: 'shaggy', hairColor: '#2a2028', beard: 'none', hat: 'none',
    robe: ['#8a6a44', '#3a2a18'], trim: '#c9a070', rags: true, iris: ['#e0a050', '#7a4418'],
  },
  // Қалдан Серен — правитель в шапке с кистью, богатый халат
  kaldan: {
    age: 'adult', skin: '#e6b48e', hair: 'none', hairColor: '#1a1218', beard: 'goatee', hat: 'oirat', hatColor: '#c8a040',
    robe: ['#3a3a8a', '#141432'], trim: '#f2c14e', fur: true, iris: ['#c08a4a', '#5a2e10'],
  },
  // Шарыш — сильный воин в шлеме и доспехе
  sharysh: {
    age: 'adult', skin: '#d8a07c', hair: 'none', hairColor: '#120c10', beard: 'full', hat: 'helmet', hatColor: '#c0303a',
    robe: ['#5a2a2a', '#200c0c'], trim: '#c08a3a', armor: true, iris: ['#a06a3a', '#401c08'],
  },
  // Жалаңтөс батыр — шлем с пером, красный плащ
  zhalantos: {
    age: 'adult', skin: '#ecb894', hair: 'none', hairColor: '#1a1014', beard: 'goatee', hat: 'plumed',
    robe: ['#c83a3a', '#5a0e14'], trim: '#f2c14e', armor: true, iris: ['#d8a050', '#6a3a14'],
  },
  // Ахмет Байтұрсынұлы — просветитель, редактор газеты «Қазақ»: костюм, усы
  baitursynuly: {
    age: 'adult', skin: '#e6b48e', hair: 'short', hairColor: '#1a1418', beard: 'mustache', hat: 'none',
    robe: ['#3a3a48', '#14141c'], trim: '#c8c0b0', suit: true, iris: ['#8a5a32', '#3a2010'],
  },
  // Сарбаз — молодой воин Жәңгір хана
  sarbaz: {
    age: 'young', skin: '#f2c29c', hair: 'fringe', hairColor: '#241a28', beard: 'none', hat: 'helmet', hatColor: '#2f6fb3',
    robe: ['#2f6fb3', '#10284a'], trim: '#f2c14e', armor: true, iris: ['#e0a050', '#8a4e1e'],
  },
  // Абылай хан — запасной SVG, если нет картинки в manifest.json
  abylai: {
    age: 'adult', skin: '#e6b48e', hair: 'none', hairColor: '#141014', beard: 'full', hat: 'borik', hatColor: '#a01e26',
    robe: ['#a01e26', '#3a060c'], trim: '#f2c14e', fur: true, iris: ['#c08a4a', '#5a2e10'],
  },
};

export function extraPortrait(id: SpeakerId): string {
  const spec = SPECS[id] ?? SPECS.sarbaz!;
  return build(`p-${id}`, spec);
}
