/** Carte d'annonce réutilisée dans la recherche et le tableau de bord. */
import { html, raw, badge, esc, WORK_MODES, WORK_ICONS, timeAgo, fmtRate, fmtDistance, toast } from '../ui.js';
import { api } from '../api.js';
import { state, navigate } from '../app.js';

export function offerCard(o, { sectors = {} } = {}) {
  const rate = fmtRate(o);
  const dist = fmtDistance(o);
  const skills = (o.skills || []).slice(0, 4);
  return html`
  <article class="offer-card" data-id="${o.id}">
    <div class="offer-top">
      <div>${badge(o.category)}</div>
      <div class="offer-actions">
        <button class="btn btn-sm btn-icon ${o.is_favorite ? 'is-fav' : ''}" data-fav="${o.id}" aria-pressed="${o.is_favorite ? 'true' : 'false'}"
          title="${o.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}" aria-label="${o.is_favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}">${o.is_favorite ? '★' : '☆'}</button>
      </div>
    </div>
    <h2 class="offer-title"><a href="#/offre/${o.id}">${o.title}</a></h2>
    <div class="offer-company">${o.company || 'Entreprise non communiquée'}${o.location_label ? ` · ${o.location_label}` : ''}</div>
    <div class="offer-meta">
      <span class="chip chip-strong">${WORK_ICONS[o.work_mode]} ${WORK_MODES[o.work_mode] || o.work_mode}</span>
      ${dist ? raw(`<span class="chip chip-strong">↔ ${esc(dist)}</span>`) : ''}
      ${rate ? raw(`<span class="chip chip-strong">💶 ${esc(rate)}</span>`) : ''}
      ${o.duration_label ? raw(`<span class="chip">⏱ ${esc(o.duration_label)}</span>`) : ''}
      ${o.sector && sectors[o.sector] ? raw(`<span class="chip">${esc(sectors[o.sector])}</span>`) : ''}
      ${skills.map((s) => raw(`<span class="chip">${esc(s)}</span>`))}
    </div>
    <p class="offer-why ${o.category}"><strong>Pourquoi ce classement :</strong> ${o.justification || ''}</p>
    <div class="offer-bottom">
      <span>Source : <strong>${o.source_info?.name || o.source}</strong> · publiée ${timeAgo(o.published_at || o.first_seen_at)}</span>
      <span class="offer-actions">
        <a class="btn btn-sm" href="#/offre/${o.id}">Détails & justification</a>
        <a class="btn btn-sm btn-primary" href="${o.url}" target="_blank" rel="noopener noreferrer nofollow">Voir l'annonce ↗</a>
      </span>
    </div>
  </article>`;
}

/** Active les boutons « favori » d'un conteneur (délégation d'événements). */
export function bindFavoriteButtons(container) {
  container.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-fav]');
    if (!btn) return;
    if (!state.user) {
      toast('Créez un compte gratuit pour sauvegarder vos missions.');
      navigate('connexion', { next: location.hash.slice(1) });
      return;
    }
    const id = btn.dataset.fav;
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.disabled = true;
    try {
      if (on) await api.put(`/api/favorites/${id}`, {});
      else await api.del(`/api/favorites/${id}`);
      btn.setAttribute('aria-pressed', String(on));
      btn.classList.toggle('is-fav', on);
      btn.textContent = on ? '★' : '☆';
      btn.title = on ? 'Retirer des favoris' : 'Ajouter aux favoris';
      toast(on ? 'Ajoutée à vos favoris.' : 'Retirée de vos favoris.');
    } catch (err) {
      toast(err.message);
    } finally {
      btn.disabled = false;
    }
  });
}
