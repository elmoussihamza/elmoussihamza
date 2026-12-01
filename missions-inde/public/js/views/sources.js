/** Liste des sources : état, dernière collecte, conditions d'utilisation. */
import { api } from '../api.js';
import { html, raw, esc, fmtNum, timeAgo, toast } from '../ui.js';
import { loadMeta } from '../app.js';

export async function renderSources(app) {
  const [sources, meta] = await Promise.all([api.get('/api/sources'), loadMeta(true)]);
  app.innerHTML = html`
  <div class="container" style="padding:24px 0 48px">
    <h1 style="font-size:1.7rem">Sources des annonces</h1>
    <p class="muted" style="max-width:760px">MissionsIndé n'invente aucune annonce : toutes proviennent d'API officielles, de données ouvertes ou de flux publics dont les conditions autorisent la réutilisation. Aucun scraping interdit. Chaque annonce renvoie vers sa page d'origine.</p>
    <p class="small muted">Dernière collecte réussie : ${meta.lastCollectAt ? timeAgo(meta.lastCollectAt) : 'aucune'}${meta.collecting ? ' · collecte en cours…' : ''}${meta.llmEnabled ? ' · classification IA activée' : ''}
      <button class="btn btn-sm" id="collect-now" style="margin-left:8px">Lancer une collecte</button></p>
    <div class="grid-3" style="grid-template-columns:repeat(auto-fill,minmax(320px,1fr))">
      ${sources.map((s) => raw(html`<div class="card">
        <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
          <h2 style="font-size:1.1rem;margin:0">${s.homepage ? raw(`<a href="${esc(s.homepage)}" target="_blank" rel="noopener">${esc(s.name)}</a>`) : s.name}</h2>
          ${raw(!s.enabled ? '<span class="chip">Désactivée</span>' : !s.configured ? '<span class="badge badge-verify">À configurer</span>' : s.lastRun?.error ? '<span class="badge badge-excluded">Erreur</span>' : '<span class="badge badge-compatible">Active</span>')}
        </div>
        <p class="small" style="margin:8px 0">${s.description}</p>
        <p class="small muted" style="margin:0 0 8px"><strong>Conditions :</strong> ${s.terms}</p>
        <div class="offer-meta">
          <span class="badge badge-compatible">${fmtNum(s.active.compatible)}</span>
          <span class="badge badge-verify">${fmtNum(s.active.verify)}</span>
          <span class="badge badge-excluded">${fmtNum(s.active.excluded)}</span>
        </div>
        <p class="small muted" style="margin:0">${s.lastSuccessAt ? `Dernière collecte : ${timeAgo(s.lastSuccessAt)}` : 'Jamais collectée'}${s.lastRun?.error ? raw(`<br><span style="color:var(--red)">${esc(s.lastRun.error)}</span>`) : ''}</p>
        ${s.enabled && !s.configured && s.requiresKey ? raw('<p class="small" style="margin-top:8px">Ajoutez la clé API gratuite dans le fichier <code>.env</code> (voir le README).</p>') : ''}
      </div>`))}
    </div>
  </div>`;
  app.querySelector('#collect-now').addEventListener('click', async () => {
    try {
      const r = await api.post('/api/admin/collect');
      toast(r.started ? 'Collecte lancée : rechargez la page dans une minute.' : r.message);
    } catch (err) {
      toast(err.message);
    }
  });
}
