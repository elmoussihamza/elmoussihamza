// Builds kit.html (the preview / copy page) from posts.js.
const fs = require('fs');
const path = require('path');
const posts = require('./posts.js');
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const bio = `🧠 Your brain, decoded in 60 seconds
🤖 Hosted by my AI twin · real science, cited
📅 1 brain fact + 1 daily tip
👇 Start with post #1`;

const postHTML = posts.map((p, i) => {
  const n = i + 1;
  const slides = p.slides.map((_, s) => `<img src="images/post${n}-slide${s + 1}.png" alt="${esc(p.title)}, slide ${s + 1}" loading="lazy">`).join('');
  const rows = p.tiktok.script.map(r => `<tr><td class="t">${esc(r[0])}</td><td>${esc(r[1])}</td><td>${esc(r[2])}</td></tr>`).join('');
  const full = p.caption + '\n\n' + p.hashtags;
  return `<section class="post band" id="post-${n}">
  <div class="ph"><span class="num">Post ${n}</span><h2>${esc(p.title)}</h2></div>
  <div class="grid">
    <div class="car-wrap">
      <div class="car" tabindex="0" aria-label="Slides for post ${n}">${slides}</div>
      <div class="nav"><button data-d="-1">Previous</button><span>${p.slides.length} slides · 1080×1350</span><button data-d="1">Next</button></div>
    </div>
    <div class="txt">
      <h3>Instagram caption</h3>
      <pre class="cap">${esc(full)}</pre>
      <button class="copy" data-text="${esc(full)}">Copy caption</button>
      <h3>TikTok script for your AI twin</h3>
      <p class="hook">Hook: “${esc(p.tiktok.hook)}”</p>
      <div class="scroll"><table class="stack"><thead><tr><th>Time</th><th>On screen</th><th>Voice</th></tr></thead><tbody>${rows.replace(/<td class="t">/g, '<td class="t" data-l="Time">').replace(/<td>([^<]*)<\/td><td>/g, '<td data-l="On screen">$1</td><td data-l="Voice">')}</tbody></table></div>
    </div>
  </div></section>`;
}).join('');

const grid = posts.map((p, i) => `<a href="#post-${i + 1}"><img src="images/post${i + 1}-slide1.png" alt="${esc(p.title)}"></a>`).join('');

const html = `<title>Neuro Decoded Kit</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@800;900&family=Inter:wght@400;500;700&display=swap" rel="stylesheet">
<style>
/* VOICE everyday creator kit
   IDEA the account itself: a phone profile, then each post laid out like a creator's planning board
   PICTURE the profile mock with the 4-post grid, then each carousel at full size
   COLOUR night violet ground, lilac and coral from the brain logo, sun yellow for tips
   TYPE Archivo 900 + Inter
   LAYOUT profile phone beside setup notes; each post: carousel left, caption and script right; phone stacks */
:root{color-scheme:light dark;--bg:light-dark(#f6f3ff,#120d24);--panel:light-dark(#ffffff,#1c1536);--ink:light-dark(#170f33,#f4f0ff);--soft:light-dark(#574d7a,#b9b0dc);--line:light-dark(#ddd6f5,#2e2652);--coral:#ff5a4e;--lilac:#a99bff;--sun:#ffd23f}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{background:var(--bg);color:var(--ink);font:16px/1.55 Inter,system-ui,sans-serif;overflow-x:clip;margin:0}
.band{padding-block:clamp(28px,4vw,56px);padding-left:max(5vw,16px,env(safe-area-inset-left,0px));padding-right:max(5vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1240px;margin:0 auto}
.hero{background:#120d24;color:#f4f0ff;margin-top:calc(-1*env(safe-area-inset-top,0px));padding-top:calc(env(safe-area-inset-top,0px) + 3rem)}
.hero .wrap{display:grid;grid-template-columns:minmax(0,380px) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:start}
h1{font:900 clamp(38px,5vw,56px)/1.03 Archivo,sans-serif;letter-spacing:-.02em;margin:0 0 16px}
h1 span{color:var(--coral)}
.hero p{color:#b9b0dc;margin:0 0 14px;max-width:62ch}
.phone{background:#fff;color:#111;border-radius:36px;padding:22px 18px 18px;border:8px solid #2e2652}
.prof{display:flex;gap:16px;align-items:center}
.prof img{width:86px;height:86px;border-radius:50%;flex:none}
.stats{display:flex;gap:14px;flex:1;justify-content:space-around;text-align:center;font-size:13px;color:#555}
.stats b{display:block;font-size:17px;color:#111}
.pname{font-weight:700;margin:12px 0 2px;font-size:15px}
.pcat{color:#777;font-size:13px}
.pbio{white-space:pre-line;font-size:14px;line-height:1.45;margin:4px 0 12px}
.pbtn{display:flex;gap:6px}.pbtn span{flex:1;background:#efefef;border-radius:8px;text-align:center;font-size:13px;font-weight:700;padding:7px}
.pgrid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:2px;margin-top:14px}
.pgrid img{display:block;aspect-ratio:4/5;object-fit:cover;width:100%}
.pgrid a:nth-child(4){grid-column:1}
.setup{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-top:24px}
.card{background:#1c1536;border:1px solid #2e2652;border-radius:16px;padding:18px}
.card h3{margin:0 0 8px;font-size:17px;color:#f4f0ff}
.card p,.card li{color:#b9b0dc;font-size:15px;margin:0}
.card ol{margin:0;padding-left:20px}.card li{margin-bottom:6px}
.card code{background:#120d24;padding:2px 6px;border-radius:6px;color:#ffd23f;overflow-wrap:anywhere}
.post{border-top:1px solid var(--line)}
.post .ph,.post .grid{max-width:1240px;margin:0 auto}
.ph{display:flex;align-items:baseline;gap:14px;margin-bottom:20px!important}
.num{background:var(--coral);color:#fff;font-weight:700;font-size:14px;padding:4px 12px;border-radius:20px;white-space:nowrap}
h2{font:900 clamp(28px,3.4vw,40px)/1.05 Archivo,sans-serif;letter-spacing:-.02em;margin:0}
.grid{display:grid;grid-template-columns:minmax(0,440px) minmax(0,1fr);gap:clamp(20px,4vw,48px);align-items:start}
.car{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;border-radius:14px;scrollbar-width:thin}
.car img{flex:0 0 100%;width:100%;aspect-ratio:4/5;scroll-snap-align:start;border-radius:14px;display:block}
.nav{display:flex;justify-content:space-between;align-items:center;margin-top:10px;font-size:14px;color:var(--soft)}
button{font:700 15px Inter,sans-serif;border:1px solid var(--line);background:var(--panel);color:var(--ink);border-radius:10px;padding:10px 16px;min-height:44px;cursor:pointer}
button:hover{border-color:var(--lilac)}button:active{transform:translateY(1px)}
button.copy{background:var(--coral);border-color:var(--coral);color:#fff}
h3{font-size:18px;margin:0 0 10px}
.txt h3:not(:first-child){margin-top:28px}
.cap{white-space:pre-wrap;font:15px/1.55 Inter,sans-serif;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px;margin:0 0 12px;overflow-wrap:anywhere}
.hook{font-weight:700;margin:0 0 10px}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;font-size:15px;background:var(--panel);border-radius:14px;overflow:hidden}
th,td{text-align:left;padding:10px 12px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:14px;color:var(--soft)}
td.t{white-space:nowrap;font-weight:700;color:var(--coral)}
footer{color:var(--soft);font-size:14px;border-top:1px solid var(--line)}
@media(max-width:860px){.hero .wrap,.grid{grid-template-columns:minmax(0,1fr)}.phone{max-width:380px}.setup{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){table{font-size:14px}th,td{padding:6px 4px}.stack thead{display:none}.stack tr{display:grid;padding:10px}.stack td{display:flex;justify-content:space-between;gap:12px;border:0}.stack td::before{content:attr(data-l);color:var(--soft);font-weight:500;flex:none}}
</style>

<header class="hero band"><div class="wrap">
  <div class="phone">
    <div class="prof"><img src="images/profile-picture.png" alt="neuro.decoded logo">
      <div class="stats"><div><b>4</b>posts</div><div><b>0</b>followers</div><div><b>0</b>following</div></div></div>
    <div class="pname">Neuro Decoded | Brain Science</div>
    <div class="pcat">Science, Technology &amp; Engineering</div>
    <div class="pbio">${esc(bio)}</div>
    <div class="pbtn"><span>Follow</span><span>Message</span></div>
    <div class="pgrid">${grid}</div>
  </div>
  <div>
    <h1>neuro<span>.</span>decoded</h1>
    <p>Your Instagram and TikTok kit: profile, 4 ready-to-post carousels with captions, and a 40-second TikTok script for each one, spoken by your AI twin. Every fact has its study on the slide.</p>
    <div class="setup">
      <div class="card"><h3>Profile</h3><ol>
        <li>Handle: <code>@neuro.decoded</code> (backups: <code>@decoded.brain</code>, <code>@neuro.decode</code>)</li>
        <li>Name field: <code>Neuro Decoded | Brain Science</code>, so “brain science” is searchable</li>
        <li>Picture: <code>profile-picture.png</code></li>
        <li>Switch to a Creator account, category Science.</li></ol></div>
      <div class="card"><h3>Your AI twin</h3><ol>
        <li>Film 2 to 5 min of yourself talking to camera, good light, plain background.</li>
        <li>Create the avatar and voice clone in an avatar tool (HeyGen, Synthesia or Higgsfield).</li>
        <li>Paste the “Voice” column of each script; add the slides as background.</li>
        <li>Turn on the “AI-generated” label on TikTok and Instagram. Both platforms require it.</li></ol></div>
      <div class="card"><h3>Posting plan</h3><ol>
        <li>Post all 4 in order, one every 2 days, so the grid tells a story.</li>
        <li>Instagram: carousel. TikTok: the twin video, or the slides as a photo post.</li>
        <li>Best times to test: 12:00 to 14:00 and 19:00 to 21:00 your time.</li></ol></div>
      <div class="card"><h3>Daily format</h3><ol>
        <li>Slide 1: a surprising fact as the hook.</li>
        <li>Slides 2 to 3: the science, with the source.</li>
        <li>Slide 4: daily tip or quote of the day.</li>
        <li>Slide 5: follow, plus a teaser for the next post.</li></ol></div>
    </div>
  </div>
</div></header>

${postHTML}

<footer class="band"><div class="wrap">Follower counts on the profile mock are placeholders. Handles must be checked for availability on each app.</div></footer>

<script>{
document.querySelectorAll('.car-wrap').forEach(w=>{
  const car=w.querySelector('.car');
  const go=d=>car.scrollBy({left:d*car.clientWidth,behavior:'smooth'});
  w.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('click',()=>go(+b.dataset.d)));
  car.addEventListener('keydown',e=>{if(e.key==='ArrowRight'){e.preventDefault();go(1)}if(e.key==='ArrowLeft'){e.preventDefault();go(-1)}});
});
document.querySelectorAll('.copy').forEach(b=>b.addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText(b.dataset.text);b.textContent='Copied'}catch(e){b.textContent='Select the text above to copy'}
  setTimeout(()=>b.textContent='Copy caption',2000);
}));
}</script>`;

fs.writeFileSync(path.join(__dirname, 'kit.html'), html);
console.log('kit.html written');
