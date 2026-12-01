/** Détail d'une annonce : classification justifiée, passages surlignés, carte, favoris. */
import { api, qs } from '../api.js';
import { html, raw, esc, badge, CATEGORY, WORK_MODES, fmtDate, timeAgo, fmtRate, fmtDistance, toast } from '../ui.js';
import { loadMeta, state, navigate } from '../app.js';
import { loadSavedLocation } from '../location.js';
import { miniMap } from '../map.js';

const POLARITY_LABEL = { positive: 'Preuve favorable', negative: 'Élément défavorable', neutral: 'Indice à confirmer' };
const STATUS_LABELS = { saved: 'Sauvegardée', applied: 'Candidature envoyée', interview: 'Échange en cours', won: 'Mission obtenue', lost: 'Non retenue' };

/** Surligne dans la description les mots qui ont déclenché la classification. */
export function highlightDescription(text, evidence) {
  let out = esc(text);
  const terms = [];
  for (const ev of evidence) for (const m of ev.matches || []) if (m && m.length >= 3) terms.push({ m: esc(m), cls: `m-${ev.polarity}` });
  terms.sort((a, b) => b.m.length - a.m.length);
  const seen = new Set();
  for (const { m, cls } of terms) {
    if (seen.has(m.toLowerCase())) continue;
    seen.add(m.toLowerCase());
    const re = new RegExp(`(?<![\\p{L}>])(${m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})(?![\\p{L}])(?![^<]*>)`, 'giu');
    out = out.replace(re, `<mark class="${cls}">$1</mark>`);
  }
  return out;
}

export async function renderOffer(app, { match }) {
  const id = Number(match[1]);
  const meta = await loadMeta();
  const loc = loadSavedLocation() || (state.user?.home_lat != null ? { lat: state.user.home_lat, lon: state.user.home_lon, label: state.user.home_label } : null);
  let o;
  try {
    o = await api.get(`/api/offers/${id}${qs(loc ? { lat: loc.lat, lon: loc.lon } : {})}`);
  } catch (err) {
    app.innerHTML = `<div class="container section"><div class="notice notice-red">${esc(err.message)}</div><a href="#/recherche">← Retour à la recherche</a></div>`;
    return;
  }
  const rate = fmtRate(o);
  const dist = fmtDistance(o);
  const inactive = o.status !== 'active';

  app.innerHTML = html`
  <div class="container">
    <div class="detail">
      <article class="card">
        <p style="margin-bottom:8px"><button type="button" class="btn btn-sm btn-ghost" id="back-btn">← Retour aux résultats</button></p>
        ${o.is_import ? raw(`<div class="notice import-note">📥 Annonce ajoutée par vous depuis <strong>${esc(o.source_info?.name?.replace(' (ajoutée par vous)', '') || 'un autre site')}</strong> — visible uniquement par vous. Le classement est calculé à partir du texte que vous avez collé.</div>`) : ''}
        ${inactive ? raw('<div class="notice notice-red">Cette annonce n’est plus disponible sur sa source (retirée ou expirée). Elle reste visible car elle figure dans vos favoris.</div>') : ''}
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">${badge(o.category)}<span class="chip">${WORK_MODES[o.work_mode]}</span>${o.sector ? raw(`<span class="chip">${esc(meta.sectors[o.sector] || o.sector)}</span>`) : ''}</div>
        <h1 style="font-size:1.7rem;margin-top:12px">${o.title}</h1>
        <p class="offer-company" style="font-size:1rem">${o.company || 'Entreprise non communiquée'}${o.location_label ? ` · ${o.location_label}` : ''}</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin:16px 0">
          ${o.url ? raw(html`<a class="btn btn-primary" href="${o.url}" target="_blank" rel="noopener noreferrer nofollow">Voir et postuler sur ${o.is_import ? 'le site d’origine' : o.source_info?.name || o.source} ↗</a>`) : ''}
          <button class="btn ${o.is_favorite && !o.is_import ? 'is-fav' : ''} ${o.is_import ? 'btn-danger' : ''}" id="fav-btn">${o.is_import ? '🗑 Supprimer cette annonce' : o.is_favorite ? '★ Dans vos favoris' : '☆ Sauvegarder'}</button>
        </div>
        <h2>Description de l'annonce</h2>
        <p class="muted small">Texte d'origine fourni par la source. Les passages <mark class="m-positive">favorables</mark>, <mark class="m-negative">défavorables</mark> ou <mark class="m-neutral">à confirmer</mark> sont surlignés.</p>
        <div class="detail-desc">${raw(highlightDescription(o.description, o.evidence))}</div>
        ${o.skills?.length ? raw(`<h2 style="margin-top:24px">Compétences</h2><div class="offer-meta">${o.skills.map((s) => `<span class="chip">${esc(s)}</span>`).join('')}</div>`) : ''}
      </article>

      <aside>
        <div class="classif-box ${o.category}">
          <h2 style="font-size:1.1rem">${CATEGORY[o.category].icon} ${CATEGORY[o.category].label}</h2>
          <p style="margin:0">${o.justification}</p>
          <p class="small muted" style="margin:8px 0 0">Indice de confiance : ${o.confidence}/100 · Analyse : ${o.classifier === 'rules+ia' ? 'règles + IA (citations vérifiées)' : 'moteur de règles'}</p>
          ${o.evidence.length ? raw(`<ul class="evidence">${o.evidence.map((ev) => `
            <li><div class="ev-signal ${esc(ev.polarity)}">${esc(POLARITY_LABEL[ev.polarity] || '')} · ${esc(ev.signal)}${ev.origin === 'métadonnée' ? ' (donnée structurée de la source)' : ''}</div>
            <blockquote>« ${esc(ev.quote)} »</blockquote></li>`).join('')}</ul>`) : raw('<p class="small" style="margin-top:10px">Aucun passage ne précise le statut attendu.</p>')}
          ${o.category !== 'compatible' ? raw('<p class="small" style="margin:10px 0 0"><strong>Conseil :</strong> demandez au recruteur si une prestation en micro-entreprise (facturation avec SIRET) est possible.</p>') : ''}
        </div>

        <div class="card" style="margin-bottom:16px">
          <h2 style="font-size:1.05rem">Informations</h2>
          <dl class="kv">
            <dt>Source</dt><dd>${o.source_info?.homepage ? raw(`<a href="${esc(o.source_info.homepage)}" target="_blank" rel="noopener">${esc(o.source_info.name)}</a>`) : o.source_info?.name}</dd>
            <dt>Publiée</dt><dd>${fmtDate(o.published_at)} (${timeAgo(o.published_at || o.first_seen_at)})</dd>
            ${o.expires_at ? raw(`<dt>Date limite</dt><dd>${esc(fmtDate(o.expires_at))}</dd>`) : ''}
            <dt>Vue pour la 1re fois</dt><dd>${fmtDate(o.first_seen_at)}</dd>
            <dt>Lien vérifié</dt><dd>${o.last_checked_at ? timeAgo(o.last_checked_at) : 'pas encore'}</dd>
            ${o.contract_label ? raw(`<dt>Contrat / type</dt><dd>${esc(o.contract_label)}</dd>`) : ''}
            <dt>Mode</dt><dd>${WORK_MODES[o.work_mode]}${o.remote_scope ? ` (${o.remote_scope === 'france' ? 'France' : o.remote_scope === 'europe' ? 'Europe' : 'monde'})` : ''}</dd>
            ${rate ? raw(`<dt>Rémunération</dt><dd>${esc(rate)}</dd>`) : ''}
            ${o.duration_label ? raw(`<dt>Durée</dt><dd>${esc(o.duration_label)}</dd>`) : ''}
            ${dist ? raw(`<dt>Distance</dt><dd>${esc(dist)}${loc ? ` de ${esc(loc.label)}` : ''}</dd>`) : ''}
          </dl>
          ${o.lat !== null && o.work_mode !== 'remote' ? raw(`<div class="mini-map" id="mini-map"></div>${o.geo_precision === 'departement' ? '<p class="small muted" style="margin:6px 0 0">Localisation approximative : seul le département est connu.</p>' : ''}`) : ''}
          ${o.duplicates?.length ? raw(`<p class="small" style="margin-top:12px"><strong>Aussi publiée sur :</strong> ${o.duplicates.map((d) => `<a href="${esc(d.url)}" target="_blank" rel="noopener nofollow">${esc(d.source_info.name)}</a>`).join(', ')}</p>`) : ''}
        </div>

        ${o.is_favorite ? raw(`<div class="card" id="fav-card">
          <h2 style="font-size:1.05rem">Suivi de candidature</h2>
          <div class="field"><label for="fav-status">Étape</label><select id="fav-status" class="input">${Object.entries(STATUS_LABELS).map(([k, l]) => `<option value="${k}" ${o.favorite?.status === k ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label for="fav-note">Notes personnelles</label><textarea id="fav-note" class="input" rows="4" maxlength="2000">${esc(o.favorite?.note || '')}</textarea></div>
          <button class="btn btn-sm btn-primary" id="fav-save">Enregistrer</button>
        </div>`) : ''}
      </aside>
    </div>
  </div>`;

  app.querySelector('#back-btn').addEventListener('click', () => (history.length > 1 ? history.back() : navigate('recherche')));
  const mm = app.querySelector('#mini-map');
  if (mm) miniMap(mm, { lat: o.lat, lon: o.lon, approx: o.geo_precision === 'departement', center: loc });

  app.querySelector('#fav-btn').addEventListener('click', async () => {
    if (o.is_import && !confirm('Supprimer définitivement cette annonce importée ?')) return;
    if (!state.user) {
      toast('Créez un compte gratuit pour sauvegarder vos missions.');
      navigate('connexion', { next: `/offre/${id}` });
      return;
    }
    try {
      if (o.is_favorite) await api.del(`/api/favorites/${id}`);
      else await api.put(`/api/favorites/${id}`, {});
      if (o.is_import) {
        toast('Annonce supprimée.');
        navigate('tableau-de-bord', { tab: 'favoris' });
        return;
      }
      toast(o.is_favorite ? 'Retirée des favoris.' : 'Ajoutée aux favoris.');
      renderOffer(app, { match });
    } catch (err) {
      toast(err.message);
    }
  });
  app.querySelector('#fav-save')?.addEventListener('click', async () => {
    try {
      await api.put(`/api/favorites/${id}`, { status: app.querySelector('#fav-status').value, note: app.querySelector('#fav-note').value });
      toast('Suivi enregistré.');
    } catch (err) {
      toast(err.message);
    }
  });
}
