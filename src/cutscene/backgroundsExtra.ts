// Фоны катсцен главы «Абылай» (оригинальный векторный SVG, 1920×1080).

function rng(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

function hills(y0: number, amp: number, seed: number, color: string) {
  const r = rng(seed);
  let d = `M0,1080 L0,${y0}`;
  for (let x = 0; x <= 2000; x += 160) d += ` Q${x + 80},${y0 - amp * (0.4 + r())} ${x + 160},${y0 - r() * amp * 0.3}`;
  return `<path d="${d} L1920,1080Z" fill="${color}"/>`;
}

function grass(seed: number, color: string, y = 1080, density = 9) {
  const r = rng(seed);
  let g = '';
  for (let x = -10; x < 1940; x += density) {
    const h = 30 + r() * 60;
    g += `<path d="M${x},${y} Q${x + 4},${y - h * 0.6} ${x + 2 + (r() - 0.5) * 18},${y - h} Q${x + 6},${y - h * 0.5} ${x + 9},${y}Z" fill="${color}"/>`;
  }
  return g;
}

/** Силуэт верблюда (двугорбый), x,y — копыта, s — масштаб */
const camel = (x: number, y: number, s: number, col: string, flip = false) => `
  <g transform="translate(${x} ${y}) scale(${flip ? -s : s} ${s})" fill="${col}">
    <path d="M-60,-70 Q-58,-100 -40,-104 Q-30,-130 -14,-106 Q0,-100 8,-106 Q24,-132 36,-104 Q50,-98 54,-80 L70,-110 Q76,-128 92,-126 Q100,-120 96,-112 L84,-106 L66,-62 Q60,-50 46,-52 L-40,-52 Q-58,-54 -60,-70Z"/>
    <rect x="-50" y="-56" width="9" height="56" rx="3"/><rect x="-32" y="-56" width="9" height="56" rx="3"/>
    <rect x="22" y="-56" width="9" height="56" rx="3"/><rect x="40" y="-56" width="9" height="56" rx="3"/>
    <path d="M-60,-70 Q-72,-60 -70,-40" stroke="${col}" stroke-width="5" fill="none"/>
  </g>`;

const yurt = (x: number, y: number, s: number) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M-70,0 L-70,-40 Q-70,-86 0,-96 Q70,-86 70,-40 L70,0Z" fill="#f2e8d6" stroke="#6a5a48" stroke-width="4"/>
    <path d="M-70,-40 L70,-40" stroke="#a03030" stroke-width="6"/>
    <path d="M-40,-62 Q0,-72 40,-62" stroke="#a03030" stroke-width="4" fill="none"/>
    <rect x="-14" y="-34" width="28" height="34" fill="#8a3a2a" stroke="#4a2018" stroke-width="3"/>
  </g>`;

export function pasture() {
  const r = rng(21);
  let flowers = '';
  for (let i = 0; i < 40; i++) {
    const x = r() * 1920, y = 900 + r() * 170;
    flowers += `<circle cx="${x}" cy="${y}" r="${4 + r() * 4}" fill="${r() > 0.5 ? '#f2c14e' : '#e03848'}"/>`;
  }
  let clouds = '';
  for (let i = 0; i < 6; i++) {
    const x = r() * 1920, y = 120 + r() * 240, w = 160 + r() * 200;
    clouds += `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${w * 0.18}" fill="#fff" opacity=".55"/><ellipse cx="${x + w * 0.3}" cy="${y - 20}" rx="${w * 0.5}" ry="${w * 0.16}" fill="#fff" opacity=".6"/>`;
  }
  return `
<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="p-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a8ae0"/><stop offset=".6" stop-color="#9ad0ff"/><stop offset="1" stop-color="#fff0c8"/></linearGradient>
    <radialGradient id="p-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fffbe0"/><stop offset=".4" stop-color="#ffe9a0" stop-opacity=".6"/><stop offset="1" stop-color="#ffd070" stop-opacity="0"/></radialGradient>
    <radialGradient id="p-vig" cx=".5" cy=".5" r=".75"><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".6"/></radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#p-sky)"/>
  <circle cx="1500" cy="260" r="360" fill="url(#p-sun)"/>
  <circle cx="1500" cy="260" r="80" fill="#fffbe8"/>
  ${clouds}
  ${hills(640, 160, 3, '#8aa0c8')}
  ${hills(720, 110, 9, '#6a9a5a')}
  ${yurt(420, 760, 0.9)}${yurt(560, 772, 0.7)}
  ${hills(820, 70, 15, '#5a8a40')}
  ${camel(1180, 850, 1.1, '#6a4a2a')}${camel(1420, 880, 0.9, '#7a5634', true)}${camel(900, 890, 0.75, '#5a3c22')}
  ${hills(920, 40, 27, '#4a7a34')}
  ${flowers}
  ${grass(33, '#2e5a22')}
  <rect width="1920" height="1080" fill="url(#p-vig)"/>
</svg>`;
}

/** Поле поединка: два войска со знамёнами по краям, между ними открытая степь */
export function duel() {
  const r = rng(41);
  const army = (x0: number, x1: number, col: string, flagCol: string) => {
    let g = '';
    for (let i = 0; i < 60; i++) {
      const x = x0 + r() * (x1 - x0), y = 760 + r() * 60, s = 0.6 + r() * 0.5;
      g += `<g transform="translate(${x} ${y}) scale(${s})" fill="${col}"><circle cx="0" cy="-58" r="10"/><path d="M-14,-46 L14,-46 L18,0 L-18,0Z"/><path d="M0,-70 L2,-140" stroke="${col}" stroke-width="3"/></g>`;
    }
    for (let i = 0; i < 6; i++) {
      const x = x0 + ((i + 0.5) / 6) * (x1 - x0), y = 760;
      g += `<path d="M${x},${y} L${x},${y - 230}" stroke="#1a0e0a" stroke-width="6"/><path d="M${x},${y - 228} Q${x + 60},${y - 238} ${x + 100},${y - 210} Q${x + 60},${y - 198} ${x},${y - 184}Z" fill="${flagCol}" stroke="#120a10" stroke-width="3"/>`;
    }
    return g;
  };
  return `
<svg viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="d-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2a1a40"/><stop offset=".45" stop-color="#8a3a50"/><stop offset=".7" stop-color="#e8804a"/><stop offset="1" stop-color="#ffd08a"/></linearGradient>
    <radialGradient id="d-sun" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#fff0c0" stop-opacity=".9"/><stop offset="1" stop-color="#ff8040" stop-opacity="0"/></radialGradient>
    <linearGradient id="d-ground" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6a3a"/><stop offset="1" stop-color="#3a2a14"/></linearGradient>
    <radialGradient id="d-vig" cx=".5" cy=".5" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".75"/></radialGradient>
  </defs>
  <rect width="1920" height="1080" fill="url(#d-sky)"/>
  <circle cx="960" cy="640" r="480" fill="url(#d-sun)"/>
  <circle cx="960" cy="640" r="110" fill="#fff0c8" opacity=".9"/>
  ${hills(700, 140, 5, '#5a3a5a')}
  <path d="M0,780 Q960,740 1920,780 L1920,1080 L0,1080Z" fill="url(#d-ground)"/>
  ${army(0, 640, '#1e1420', '#2e5aa8')}
  ${army(1280, 1920, '#1e1420', '#a8303a')}
  <path d="M700,860 Q960,830 1220,860" stroke="#ffd08a" stroke-width="4" fill="none" opacity=".4"/>
  ${grass(47, '#1a120c', 1080, 11)}
  <rect width="1920" height="1080" fill="url(#d-vig)"/>
</svg>`;
}
