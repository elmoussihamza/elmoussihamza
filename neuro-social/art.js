// SVG illustrations used on the slides.
const C = { bg: '#120d24', ink: '#f4f0ff', soft: '#b9b0dc', coral: '#ff5a4e', lilac: '#a99bff', sun: '#ffd23f', deep: '#2a1f55' };

// Stylised brain built from two hemispheres with gyri, plus a spark.
function brainMark(cx, cy, k = 1) {
  const g = (d, c, w = 14) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  return `<g transform="translate(${cx} ${cy}) scale(${k})">
    <path d="M-10,-190 C-90,-200 -170,-160 -190,-90 C-240,-70 -250,10 -215,50 C-235,110 -190,170 -120,170 C-90,205 -40,205 -10,180 Z" fill="${C.lilac}"/>
    <path d="M10,-190 C90,-200 170,-160 190,-90 C240,-70 250,10 215,50 C235,110 190,170 120,170 C90,205 40,205 10,180 Z" fill="${C.coral}"/>
    ${g('M-60,-150 C-120,-140 -140,-90 -110,-60 M-170,-40 C-120,-50 -90,-10 -120,30 M-60,-70 C-40,-30 -70,10 -50,50 M-170,90 C-130,70 -90,110 -70,140', C.bg, 12)}
    ${g('M60,-150 C120,-140 140,-90 110,-60 M170,-40 C120,-50 90,-10 120,30 M60,-70 C40,-30 70,10 50,50 M170,90 C130,70 90,110 70,140', C.bg, 12)}
        <g transform="translate(205 -170)"><path d="M0,-50 L12,-12 L50,0 L12,12 L0,50 L-12,12 L-50,0 L-12,-12Z" fill="${C.sun}"/></g>
  </g>`;
}

// 2% of body mass vs 20% of energy: two proportional columns.
function energy() {
  const H = 520;
  const col = (x, pct, label, sub, color) => {
    const h = H * pct / 25;
    return `<rect x="${x}" y="${600 - h}" width="300" height="${h}" rx="18" fill="${color}"/>
    <text x="${x + 150}" y="${580 - h}" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="120" fill="${color}">${pct}%</text>
    <text x="${x + 150}" y="660" text-anchor="middle" font-family="Inter" font-weight="700" font-size="34" fill="${C.ink}">${label}</text>
    <text x="${x + 150}" y="704" text-anchor="middle" font-family="Inter" font-size="28" fill="${C.soft}">${sub}</text>`;
  };
  return `<svg viewBox="0 0 936 720"><line x1="40" y1="600" x2="896" y2="600" stroke="#3a3160" stroke-width="4"/>
  ${col(110, 2, 'of your weight', 'about 1.4 kg', C.lilac)}${col(526, 20, 'of your energy', 'at rest, every day', C.coral)}</svg>`;
}

// A neuron firing: soma, dendrites, axon with travelling pulses.
function neuron() {
  const dend = [[-150, -120], [-190, 10], [-140, 130], [-40, -180], [-30, 170]]
    .map(([x, y]) => `<path d="M0,0 Q${x * 0.5},${y * 0.2} ${x},${y}" stroke="${C.lilac}" stroke-width="14" fill="none" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="10" fill="${C.lilac}"/>`).join('');
  const pulses = [140, 300, 460].map((x, i) => `<circle cx="${x}" cy="0" r="${22 - i * 4}" fill="${C.sun}" opacity="${1 - i * 0.25}"/>`).join('');
  return `<svg viewBox="-260 -260 960 520"><g>${dend}
  <path d="M60,0 L600,0" stroke="${C.coral}" stroke-width="18" stroke-linecap="round"/>
  ${[180, 340, 500].map(x => `<rect x="${x - 34}" y="-22" width="68" height="44" rx="22" fill="none" stroke="${C.coral}" stroke-width="8"/>`).join('')}
  ${pulses}
  <circle r="80" fill="${C.lilac}"/><circle r="30" fill="${C.bg}"/>
  <g transform="translate(640 0)">${[-40, 0, 40].map(y => `<path d="M-40,0 Q0,${y} 30,${y * 1.4}" stroke="${C.coral}" stroke-width="10" fill="none"/><circle cx="34" cy="${y * 1.4}" r="14" fill="${C.coral}"/>`).join('')}</g>
  </g></svg>`;
}

// Taxi map: street grid with one highlighted route, hippocampus pin.
function taxiMap() {
  let s = 4242; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  let streets = '';
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 44 + r() * 12; streets += `<path d="M0,${y} C300,${y + (r() - .5) * 60} 600,${y + (r() - .5) * 60} 936,${y}" stroke="#3a3160" stroke-width="${2 + r() * 4}" fill="none"/>`;
    const x = 30 + i * 66 + r() * 12; streets += `<path d="M${x},0 C${x + (r() - .5) * 60},200 ${x + (r() - .5) * 60},400 ${x},640" stroke="#3a3160" stroke-width="${2 + r() * 4}" fill="none"/>`;
  }
  return `<svg viewBox="0 0 936 640">${streets}
  <path d="M90,560 L90,420 L300,400 L330,250 L560,230 L600,120 L820,100" stroke="${C.sun}" stroke-width="14" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
  <circle cx="90" cy="560" r="24" fill="${C.lilac}"/>
  <g transform="translate(820 100)"><circle r="30" fill="${C.coral}"/><circle r="12" fill="${C.bg}"/></g>
  <text x="120" y="610" font-family="Inter" font-weight="700" font-size="30" fill="${C.ink}">~25,000 streets memorised</text></svg>`;
}

// Moon over a brain with waste particles being washed away.
function sleepClean() {
  let s = 99; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const bits = Array.from({ length: 26 }, (_, i) => {
    const x = 640 + r() * 280, y = 260 + r() * 300;
    return `<rect x="${x}" y="${y}" width="${10 + r() * 16}" height="${10 + r() * 16}" rx="4" fill="${C.soft}" opacity="${0.15 + r() * 0.6}" transform="rotate(${r() * 90} ${x} ${y})"/>`;
  }).join('');
  const waves = [0, 1, 2].map(i => `<path d="M420,${330 + i * 70} C520,${300 + i * 70} 600,${370 + i * 70} 720,${330 + i * 70}" stroke="${C.lilac}" stroke-width="10" fill="none" stroke-linecap="round" opacity="${1 - i * 0.25}"/>`).join('');
  return `<svg viewBox="0 0 936 640">
  <circle cx="160" cy="130" r="90" fill="${C.sun}"/><circle cx="200" cy="100" r="80" fill="${C.bg}"/>
  ${[[380, 80], [820, 60], [700, 160], [520, 40]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="5" fill="${C.ink}" opacity=".7"/>`).join('')}
  ${brainMark(250, 420, 0.95)}${waves}${bits}</svg>`;
}

// Dopamine firing: expected vs unexpected reward, three small panels.
function dopamine() {
  const panel = (x, title, spikes, color) => {
    let d = `M${x},300`;
    for (let i = 0; i < 26; i++) {
      const px = x + i * 10, big = spikes(i);
      d += ` L${px},${300 - big} L${px + 5},300`;
    }
    return `<text x="${x}" y="60" font-family="Inter" font-weight="700" font-size="28" fill="${C.ink}">${title}</text>
    <path d="${d}" stroke="${color}" stroke-width="5" fill="none"/><line x1="${x}" y1="304" x2="${x + 260}" y2="304" stroke="#3a3160" stroke-width="3"/>`;
  };
  return `<svg viewBox="0 30 936 290">
  ${panel(10, 'Surprise reward', i => (i > 11 && i < 16 ? 200 : 30), C.coral)}
  ${panel(330, 'Expected reward', i => (i > 2 && i < 6 ? 140 : 30), C.lilac)}
  ${panel(650, 'Reward missing', i => (i > 11 && i < 16 ? 0 : 30), C.soft)}</svg>`;
}

// Phone with notification badge.
function phone() {
  return `<svg viewBox="0 0 936 600"><g transform="translate(330 20)">
  <rect width="280" height="540" rx="44" fill="${C.deep}" stroke="${C.lilac}" stroke-width="8"/>
  <rect x="100" y="20" width="80" height="14" rx="7" fill="${C.bg}"/>
  ${[0, 1, 2, 3].map(i => `<rect x="30" y="${80 + i * 100}" width="220" height="76" rx="18" fill="${C.bg}"/><circle cx="66" cy="${118 + i * 100}" r="20" fill="${[C.coral, C.lilac, C.sun, C.soft][i]}"/><rect x="100" y="${104 + i * 100}" width="${120 - i * 14}" height="12" rx="6" fill="${C.soft}"/><rect x="100" y="${124 + i * 100}" width="80" height="10" rx="5" fill="#3a3160"/>`).join('')}
  <circle cx="270" cy="12" r="44" fill="${C.coral}"/><text x="270" y="30" text-anchor="middle" font-family="Archivo" font-weight="900" font-size="50" fill="#fff">?</text>
  </g></svg>`;
}

module.exports = { brainMark, energy, neuron, taxiMap, sleepClean, dopamine, phone };
