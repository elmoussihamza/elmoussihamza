/** Page d'accueil : recherche rapide, « près de chez moi », chiffres clés, secteurs. */
import { html, raw, esc, fmtNum, timeAgo } from '../ui.js';
import { loadMeta, navigate } from '../app.js';
import { mountLocationPicker, loadSavedLocation } from '../location.js';

export async function renderHome(app) {
  const meta = await loadMeta(true);
  const c = meta.counts;
  app.innerHTML = html`
  <section class="hero">
    <div class="container">
      <h1>Des missions <span style="color:var(--primary)">vraiment ouvertes</span><br>aux auto-entrepreneurs.</h1>
      <p class="lead">MissionsIndé rassemble les annonces de sources officielles et autorisées, lit le texte de chaque annonce
        et vous dit clairement si votre statut de micro-entrepreneur est accepté — preuves à l'appui.</p>
      <form class="search-panel" id="home-search" role="search">
        <div>
          <label for="home-q">Métier, compétence, mot-clé</label>
          <input id="home-q" class="input" type="search" placeholder="Ex : développeur React, plombier, livreur, graphiste…" autocomplete="off">
        </div>
        <div>
          <label>Où ? (facultatif)</label>
          <div id="home-loc"></div>
        </div>
        <div>
          <label for="home-radius">Rayon</label>
          <select id="home-radius" class="input">${meta.radii.map((r) => raw(`<option value="${r}" ${r === 25 ? 'selected' : ''}>${r} km</option>`))}</select>
        </div>
        <button class="btn btn-primary" type="submit" style="height:44px">Rechercher</button>
      </form>
      <label class="checkbox" style="margin-top:12px"><input type="checkbox" id="home-remote" checked> Inclure les missions 100 % télétravail (toute la France)</label>
      <div class="hero-stats">
        <a class="stat-pill" href="#/recherche?category=compatible" style="text-decoration:none;color:inherit"><span class="badge badge-compatible">Accepté</span><b>${fmtNum(c.compatible)}</b> missions</a>
        <a class="stat-pill" href="#/recherche?category=verify" style="text-decoration:none;color:inherit"><span class="badge badge-verify">À vérifier</span><b>${fmtNum(c.verify)}</b></a>
        <a class="stat-pill" href="#/recherche?category=excluded" style="text-decoration:none;color:inherit"><span class="badge badge-excluded">Non compatible</span><b>${fmtNum(c.excluded)}</b> écartées</a>
        <span class="stat-pill muted small">${meta.lastCollectAt ? `Mise à jour ${esc(timeAgo(meta.lastCollectAt))}` : 'Première collecte en cours…'}</span>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="container">
      <div class="grid-3">
        <div class="card">
          <div class="step-num">1</div>
          <h3>Collecte légale et vérifiable</h3>
          <p class="muted">API officielles (France Travail, BOAMP…) et flux autorisés uniquement. Chaque annonce affiche sa source, sa date et un lien direct vers l'original.</p>
        </div>
        <div class="card">
          <div class="step-num">2</div>
          <h3>Classement intelligent</h3>
          <p class="muted"><span class="badge badge-compatible">Accepté</span> seulement s'il y a une preuve écrite. En cas de doute : <span class="badge badge-verify">À vérifier</span>. Les CDI/CDD sont mis de côté.</p>
        </div>
        <div class="card">
          <div class="step-num">3</div>
          <h3>Près de chez vous</h3>
          <p class="muted">Ville, code postal ou géolocalisation facultative, rayon de 5 à 100 km, carte interactive, et missions à distance dans toute la France.</p>
        </div>
      </div>
    </div>
  </section>

  <section class="section" style="padding-top:0">
    <div class="container">
      <h2>Explorer par secteur</h2>
      <div class="grid-4">
        ${Object.entries(meta.sectors).map(([k, label]) => raw(`<a class="sector-tile" href="#/recherche?sector=${esc(k)}">${esc(label)}<span aria-hidden="true">→</span></a>`))}
      </div>
    </div>
  </section>`;

  let loc = loadSavedLocation();
  mountLocationPicker(app.querySelector('#home-loc'), { value: loc, showRadius: false, id: 'home-loc', onChange: ({ location }) => (loc = location) });

  app.querySelector('#home-search').addEventListener('submit', (e) => {
    e.preventDefault();
    const params = { q: app.querySelector('#home-q').value.trim() };
    if (loc) Object.assign(params, { lat: loc.lat, lon: loc.lon, locationLabel: loc.label, radius: app.querySelector('#home-radius').value });
    if (!app.querySelector('#home-remote').checked) params.includeRemote = 'false';
    navigate('recherche', params);
  });
}
