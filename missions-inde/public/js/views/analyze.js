/**
 * Page « Analyser une annonce » : l'utilisateur colle une annonce trouvée sur LinkedIn,
 * Indeed, Leboncoin… et obtient le même classement que pour les annonces collectées.
 * Il peut ensuite l'ajouter à ses favoris (annonce privée, visible par lui seul).
 */
import { api } from '../api.js';
import { html, raw, esc, badge, CATEGORY, WORK_MODES, fmtRate, fmtDistance, toast } from '../ui.js';
import { state, loadMeta, navigate } from '../app.js';
import { loadSavedLocation } from '../location.js';
import { highlightDescription } from './offer.js';

const DRAFT_KEY = 'mi_analyze_draft';
const POLARITY_LABEL = { positive: 'Preuve favorable', negative: 'Élément défavorable', neutral: 'Indice à confirmer' };

function loadDraft() {
  try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || 'null') || {}; } catch { return {}; }
}
function saveDraft(d) {
  try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d)); } catch { /* stockage indisponible */ }
}
function clearDraft() {
  try { sessionStorage.removeItem(DRAFT_KEY); } catch { /* idem */ }
}

export async function renderAnalyze(app) {
  const [meta, platforms] = await Promise.all([loadMeta(), api.get('/api/analyze/platforms')]);
  const d = loadDraft();
  app.innerHTML = html`
  <div class="container">
    <div class="analyze-layout">
      <section class="card">
        <h1 style="font-size:1.5rem">Analyser une annonce</h1>
        <p class="muted">Vous avez trouvé une annonce sur <strong>LinkedIn, Indeed, Leboncoin</strong> ou ailleurs ?
          Collez son texte : MissionsIndé vous dit si le statut d'auto-entrepreneur est accepté, preuves à l'appui.</p>
        <form id="analyze-form" novalidate>
          <div class="field">
            <label for="a-text">Texte complet de l'annonce *</label>
            <textarea id="a-text" class="input" required placeholder="Sur l'annonce, sélectionnez tout le texte (titre, description, type de contrat…), copiez-le (Ctrl + C) puis collez-le ici (Ctrl + V).">${d.text || ''}</textarea>
          </div>
          <div class="field">
            <label for="a-url">Lien de l'annonce (facultatif, pour la retrouver)</label>
            <input id="a-url" class="input" type="url" placeholder="https://www.linkedin.com/jobs/view/…" value="${d.url || ''}">
          </div>
          <div class="grid-3" style="grid-template-columns:1fr 1fr;gap:12px">
            <div class="field"><label for="a-title">Intitulé (facultatif)</label><input id="a-title" class="input" maxlength="200" value="${d.title || ''}"></div>
            <div class="field"><label for="a-company">Entreprise (facultatif)</label><input id="a-company" class="input" maxlength="120" value="${d.company || ''}"></div>
            <div class="field"><label for="a-location">Ville (facultatif)</label><input id="a-location" class="input" maxlength="120" placeholder="ex : Lyon, ou télétravail" value="${d.location || ''}"></div>
            <div class="field"><label for="a-platform">Site d'origine</label>
              <select id="a-platform" class="input"><option value="">Détecter depuis le lien</option>${Object.entries(platforms).map(([k, v]) => raw(`<option value="${esc(k)}" ${d.platform === k ? 'selected' : ''}>${esc(v)}</option>`))}</select></div>
          </div>
          <p class="form-error" id="a-err" role="alert" hidden></p>
          <button class="btn btn-primary" type="submit">Analyser l'annonce</button>
          <button class="btn btn-ghost" type="button" id="a-clear">Effacer</button>
        </form>
        <p class="small muted" style="margin-top:14px">🔒 Le texte est analysé sur votre serveur MissionsIndé, rien n'est envoyé aux sites d'origine.
          Il n'est enregistré que si vous l'ajoutez à vos favoris, et reste alors visible par vous seul.</p>
      </section>
      <section id="a-result" aria-live="polite">
        <div class="card empty"><h2>Le résultat s'affichera ici</h2><p>Badge, justification et passages de l'annonce qui la confirment.</p></div>
      </section>
    </div>
  </div>`;

  const $ = (s) => app.querySelector(s);
  const read = () => ({
    text: $('#a-text').value,
    url: $('#a-url').value.trim(),
    title: $('#a-title').value.trim(),
    company: $('#a-company').value.trim(),
    location: $('#a-location').value.trim(),
    platform: $('#a-platform').value,
  });
  const loc = loadSavedLocation();

  async function analyze() {
    const input = read();
    saveDraft(input);
    $('#a-err').hidden = true;
    $('#a-result').innerHTML = '<div class="skeleton" style="height:320px"></div>';
    let r;
    try {
      r = await api.post('/api/analyze', { ...input, lat: loc?.lat, lon: loc?.lon });
    } catch (err) {
      $('#a-err').textContent = err.message;
      $('#a-err').hidden = false;
      $('#a-result').innerHTML = '';
      return;
    }
    const rate = fmtRate(r);
    const dist = fmtDistance(r);
    $('#a-result').innerHTML = html`
      <div class="classif-box ${r.category}">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px">${badge(r.category)}<span class="chip">${r.platformName}</span></div>
        <h2 style="font-size:1.15rem">${CATEGORY[r.category].icon} ${CATEGORY[r.category].label}</h2>
        <p style="margin:0">${r.justification}</p>
        <p class="small muted" style="margin:8px 0 0">Indice de confiance : ${r.confidence}/100</p>
        ${r.evidence.length ? raw(`<ul class="evidence">${r.evidence.map((ev) => `
          <li><div class="ev-signal ${esc(ev.polarity)}">${esc(POLARITY_LABEL[ev.polarity] || '')} · ${esc(ev.signal)}</div>
          <blockquote>« ${esc(ev.quote)} »</blockquote></li>`).join('')}</ul>`) : raw('<p class="small" style="margin-top:10px">Aucun passage ne précise le statut attendu.</p>')}
        ${r.category !== 'compatible' ? raw('<p class="small" style="margin:10px 0 0"><strong>Conseil :</strong> demandez au recruteur si une prestation en micro-entreprise (facturation avec SIRET) est possible.</p>') : ''}
      </div>
      <div class="card" style="margin-bottom:16px">
        <h2 style="font-size:1.05rem">${r.title}</h2>
        <div class="offer-meta">
          <span class="chip chip-strong">${WORK_MODES[r.work_mode]}</span>
          ${r.location_label ? raw(`<span class="chip">📍 ${esc(r.location_label)}</span>`) : ''}
          ${dist ? raw(`<span class="chip chip-strong">↔ ${esc(dist)}</span>`) : ''}
          ${rate ? raw(`<span class="chip chip-strong">💶 ${esc(rate)}</span>`) : ''}
          ${r.duration_label ? raw(`<span class="chip">⏱ ${esc(r.duration_label)}</span>`) : ''}
          ${r.sector ? raw(`<span class="chip">${esc(meta.sectors[r.sector] || r.sector)}</span>`) : ''}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px">
          <button class="btn btn-primary" id="a-save">☆ Ajouter à mes favoris</button>
          ${r.url ? raw(`<a class="btn" href="${esc(r.url)}" target="_blank" rel="noopener noreferrer nofollow">Ouvrir l'annonce d'origine ↗</a>`) : ''}
        </div>
      </div>
      <div class="card">
        <h2 style="font-size:1.05rem">Texte analysé</h2>
        <div class="detail-desc">${raw(highlightDescription(r.description, r.evidence))}</div>
      </div>`;

    $('#a-save').addEventListener('click', async (e) => {
      if (!state.user) {
        toast('Connectez-vous pour enregistrer cette annonce : votre texte est conservé.');
        navigate('connexion', { next: '/analyser' });
        return;
      }
      e.currentTarget.disabled = true;
      try {
        const saved = await api.post('/api/imports', read());
        clearDraft();
        toast('Annonce ajoutée à vos favoris (visible par vous seul).');
        navigate(`offre/${saved.id}`);
      } catch (err) {
        toast(err.message);
        e.currentTarget.disabled = false;
      }
    });
  }

  $('#analyze-form').addEventListener('submit', (e) => { e.preventDefault(); analyze(); });
  $('#a-clear').addEventListener('click', () => { clearDraft(); renderAnalyze(app); });
  // Retour après connexion : on relance l'analyse du brouillon automatiquement.
  if (d.text && d.text.length >= 30) analyze();
}
