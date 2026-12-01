// Renders the Neuro Decoded profile picture and carousel slides to PNG.
// Run: node neuro-social/build.js
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const posts = require('./posts.js');

const OUT = path.join(__dirname, 'images');
fs.mkdirSync(OUT, { recursive: true });

const C = { bg: '#120d24', ink: '#f4f0ff', soft: '#b9b0dc', coral: '#ff5a4e', lilac: '#a99bff', sun: '#ffd23f' };

const FONTS = `<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@500;800;900&family=Inter:wght@400;500;700&display=block" rel="stylesheet">`;

const base = `
*{box-sizing:border-box;margin:0}
body{width:1080px;height:1350px;background:${C.bg};color:${C.ink};font-family:Inter,sans-serif;overflow:hidden;position:relative}
.net{position:absolute;inset:0;z-index:0}
.top{position:absolute;top:56px;left:72px;right:72px;display:flex;justify-content:space-between;align-items:center;z-index:2;font:500 28px Inter;color:${C.soft}}
.top b{color:${C.ink};font:800 30px Archivo}
.dots{display:flex;gap:10px}.dots i{width:14px;height:14px;border-radius:50%;background:#3a3160}.dots i.on{background:${C.coral}}
.main{position:absolute;left:72px;right:72px;top:170px;bottom:150px;z-index:2;display:flex;flex-direction:column}
h1{font:900 104px/0.98 Archivo;letter-spacing:-.03em}
h2{font:800 72px/1.02 Archivo;letter-spacing:-.02em}
p{font:400 38px/1.4 Inter;color:${C.soft};max-width:900px}
p strong{color:${C.ink};font-weight:700}
.hl{color:${C.coral}}
.tag{display:inline-block;align-self:flex-start;font:700 28px Inter;padding:12px 26px;border-radius:40px;background:${C.coral};color:#fff;margin-bottom:36px}
.tag.sun{background:${C.sun};color:${C.bg}}.tag.lil{background:${C.lilac};color:${C.bg}}
.art{flex:1;display:flex;align-items:center;justify-content:center;min-height:0}
.art svg{width:100%;height:100%;max-height:640px}
.src{position:absolute;left:72px;right:72px;bottom:64px;z-index:2;font:500 24px Inter;color:#8a80b5;display:flex;justify-content:space-between}
.quote{font:800 76px/1.08 Archivo;letter-spacing:-.02em}
.who{font:500 34px Inter;color:${C.soft};margin-top:40px}
.big{font:900 360px/0.85 Archivo;letter-spacing:-.05em;color:${C.coral}}
ul.tips{list-style:none;padding:0;margin-top:20px}
ul.tips li{font:500 40px/1.35 Inter;padding:26px 0 26px 76px;border-top:2px solid #2c2450;position:relative}
ul.tips li:before{content:"";position:absolute;left:0;top:32px;width:44px;height:44px;border-radius:50%;background:${C.sun}}
ul.tips li:after{content:"";position:absolute;left:13px;top:44px;width:16px;height:9px;border-left:5px solid ${C.bg};border-bottom:5px solid ${C.bg};transform:rotate(-45deg)}
`;

// faint neuron network in the background, seeded so every slide differs but is reproducible
function network(seed, density = 18) {
  let s = seed * 7919 + 13;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const pts = Array.from({ length: density }, () => [r() * 1080, r() * 1350, 3 + r() * 6]);
  let lines = '';
  pts.forEach((a, i) => pts.forEach((b, j) => {
    if (j <= i) return;
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (d < 330) lines += `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${C.lilac}" stroke-opacity="${(0.16 * (1 - d / 330)).toFixed(3)}" stroke-width="2"/>`;
  }));
  const dots = pts.map(p => `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}" fill="${C.lilac}" fill-opacity=".22"/>`).join('');
  return `<svg class="net" viewBox="0 0 1080 1350">${lines}${dots}</svg>`;
}

function slideHTML(post, slide, i, n, seed) {
  const dots = Array.from({ length: n }, (_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('');
  return `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>${base}</style></head><body>
${network(seed)}
<div class="top"><b>@neuro.decoded</b><div class="dots">${dots}</div></div>
<div class="main">${slide.html}${slide.html.includes('class="tips"') ? `<div class="art"><svg viewBox="0 0 936 460">${require('./art.js').brainMark(468, 240, 0.9)}</svg></div>` : ''}</div>
<div class="src"><span>${slide.src || ''}</span><span>${i < n - 1 ? 'swipe →' : 'save · share'}</span></div>
</body></html>`;
}

function avatarHTML() {
  return `<!doctype html><html><head><meta charset="utf-8">${FONTS}<style>
*{margin:0}body{width:1080px;height:1080px;background:${C.bg};overflow:hidden}
</style></head><body>
<svg viewBox="0 0 1080 1080" width="1080" height="1080">
  <defs><radialGradient id="g" cx="50%" cy="45%" r="60%"><stop offset="0" stop-color="#2a1f55"/><stop offset="1" stop-color="${C.bg}"/></radialGradient></defs>
  <rect width="1080" height="1080" fill="url(#g)"/>
  ${require('./art.js').brainMark(540, 560, 1.75)}
</svg></body></html>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });

  await page.setViewportSize({ width: 1080, height: 1080 });
  await page.setContent(avatarHTML(), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(OUT, 'profile-picture.png') });

  await page.setViewportSize({ width: 1080, height: 1350 });
  for (const [pi, post] of posts.entries()) {
    for (const [si, slide] of post.slides.entries()) {
      await page.setContent(slideHTML(post, slide, si, post.slides.length, pi * 10 + si + 1), { waitUntil: 'networkidle' });
      await page.evaluate(() => document.fonts.ready);
      const file = `post${pi + 1}-slide${si + 1}.png`;
      await page.screenshot({ path: path.join(OUT, file) });
      console.log('wrote', file);
    }
  }
  await browser.close();
})();
