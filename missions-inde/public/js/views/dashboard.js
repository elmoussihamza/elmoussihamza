/** Tableau de bord personnel : synthèse, favoris, alertes, notifications, compte (RGPD). */
import { api, qs } from '../api.js';
import { html, raw, esc, badge, fmtNum, timeAgo, toast, WORK_MODES } from '../ui.js';
import { state, navigate, refreshUser, refreshBell, loadMeta } from '../app.js';
import { mountLocationPicker } from '../location.js';

const TABS = [
  ['apercu', 'Vue d’ensemble'],
  ['favoris', 'Favoris'],
  ['alertes', 'Alertes'],
  ['notifications', 'Notifications'],
  ['compte', 'Mon compte'],
];
const STATUS_LABELS = { saved: 'Sauvegardée', applied: 'Candidature envoyée', interview: 'Échange en cours', won: 'Mission obtenue', lost: 'Non retenue' };

function describeAlert(p, meta) {
  const parts = [];
  if (p.q) parts.push(`« ${p.q} »`);
  if (p.locationLabel) parts.push(`${p.locationLabel} (${p.radius} km${p.includeRemote === false ? '' : ' + télétravail'})`);
  if (p.sector) parts.push(p.sector.split(',').map((s) => meta.sectors[s] || s).join(', '));
  if (p.workMode) parts.push(p.workMode.split(',').map((m) => WORK_MODES[m]).join(', '));
  if (p.minDailyRate) parts.push(`≥ ${p.minDailyRate} €/jour`);
  if (p.region) parts.push(p.region);
  parts.push(p.category === 'compatible' ? 'acceptés uniquement' : p.category === 'excluded' ? 'non compatibles' : 'acceptés + à vérifier');
  return parts.join(' · ');
}

export async function renderDashboard(app, { params }) {
  if (!state.user) {
    app.innerHTML = html`<div class="container auth-wrap card"><h1 style="font-size:1.5rem">Votre tableau de bord</h1>
      <p>Connectez-vous pour retrouver vos favoris, vos alertes et les nouvelles missions qui vous correspondent.</p>
      <a class="btn btn-primary" href="#/connexion?next=/tableau-de-bord">Connexion</a> <a class="btn" href="#/inscription">Créer un compte gratuit</a></div>`;
    return;
  }
  const meta = await loadMeta();
  const tab = TABS.some(([k]) => k === params.tab) ? params.tab : 'apercu';
  app.innerHTML = html`
  <div class="container" style="padding:24px 0 48px">
    <h1 style="font-size:1.7rem">Bonjour${state.user.display_name ? ` ${state.user.display_name}` : ''} 👋</h1>
    <nav class="tabs" aria-label="Sections du tableau de bord">${TABS.map(([k, l]) => raw(`<a href="#/tableau-de-bord?tab=${k}" class="${k === tab ? 'active' : ''}">${esc(l)}</a>`))}</nav>
    <div id="tab"></div>
  </div>`;
  const el = app.querySelector('#tab');
  await ({ apercu: overview, favoris: favorites, alertes: alerts, notifications, compte: account })[tab](el, meta);
}

async function overview(el, meta) {
  const d = await api.get('/api/dashboard');
  const fav = d.favorites;
  const totalFav = Object.values(fav).reduce((a, b) => a + b, 0);
  el.innerHTML = html`
    <div class="grid-4" style="margin-bottom:20px">
      <a class="kpi" href="#/tableau-de-bord?tab=notifications" style="text-decoration:none;color:inherit"><div class="v">${fmtNum(d.unread)}</div><div class="l">nouvelles missions (alertes)</div></a>
      <a class="kpi" href="#/tableau-de-bord?tab=favoris" style="text-decoration:none;color:inherit"><div class="v">${fmtNum(totalFav)}</div><div class="l">favoris · ${fav.applied || 0} candidatures</div></a>
      <a class="kpi" href="#/tableau-de-bord?tab=alertes" style="text-decoration:none;color:inherit"><div class="v">${fmtNum(d.alerts.active)}</div><div class="l">alertes actives</div></a>
      <a class="kpi" href="#/recherche?category=compatible&publishedWithin=7" style="text-decoration:none;color:inherit"><div class="v">${fmtNum(d.newCompatibleThisWeek)}</div><div class="l">missions « acceptées » cette semaine</div></a>
    </div>
    <div class="grid-3" style="grid-template-columns:2fr 1fr">
      <div class="card">
        <h2>📍 Près de chez moi</h2>
        ${d.nearby ? raw(html`
          <p>Autour de <strong>${d.nearby.label}</strong> (${d.nearby.radius} km) : <span class="badge badge-compatible">${fmtNum(d.nearby.compatible)} acceptées</span> <span class="badge badge-verify">${fmtNum(d.nearby.verify)} à vérifier</span></p>
          <p>Et <strong>${fmtNum(d.nearby.remoteCompatible)}</strong> missions 100 % télétravail acceptant les auto-entrepreneurs, partout en France.</p>
          <a class="btn btn-primary" href="#/recherche?near=1&view=split">Voir sur la carte</a>`) : raw('<p class="muted">Enregistrez votre ville (facultatif) pour voir en un coup d’œil les missions proches. Elle sert uniquement à vos recherches.</p>')}
        <div style="margin-top:16px"><label>Ma ville de référence (facultatif)</label><div id="home-picker"></div></div>
        ${state.user.home_label ? raw('<button class="btn btn-sm btn-ghost" id="home-clear" style="margin-top:8px">Supprimer ma ville</button>') : ''}
      </div>
      <div class="card">
        <h2>Suivi des candidatures</h2>
        ${totalFav ? raw(Object.entries(STATUS_LABELS).map(([k, l]) => `<div class="list-row"><span>${l}</span><strong>${fav[k] || 0}</strong></div>`).join('')) : raw('<p class="muted">Ajoutez des missions à vos favoris (☆) pour suivre vos candidatures.</p>')}
        ${d.expiredFavorites ? raw(`<p class="small" style="color:var(--red)">${d.expiredFavorites} favori(s) ne sont plus en ligne.</p>`) : ''}
      </div>
    </div>`;
  mountLocationPicker(el.querySelector('#home-picker'), {
    value: state.user.home_label ? { label: state.user.home_label, lat: state.user.home_lat, lon: state.user.home_lon } : null,
    showRadius: false,
    id: 'home',
    onChange: async ({ location }) => {
      await api.patch('/api/me', { home: location ? { label: location.label, lat: location.lat, lon: location.lon } : null });
      await refreshUser();
      toast(location ? 'Ville enregistrée.' : 'Ville supprimée.');
      overview(el, meta);
    },
  });
  el.querySelector('#home-clear')?.addEventListener('click', async () => {
    await api.patch('/api/me', { home: null });
    await refreshUser();
    overview(el, meta);
  });
}

async function favorites(el) {
  const list = await api.get('/api/favorites');
  if (!list.length) {
    el.innerHTML = '<div class="empty card"><h2>Aucun favori pour l’instant</h2><p>Cliquez sur ☆ sur une annonce pour la sauvegarder et suivre votre candidature, ou ajoutez une annonce trouvée sur LinkedIn, Indeed, Leboncoin…</p><a class="btn btn-primary" href="#/recherche">Rechercher des missions</a> <a class="btn" href="#/analyser">Analyser une annonce</a></div>';
    return;
  }
  el.innerHTML = html`<p style="margin:0 0 12px"><a class="btn btn-sm" href="#/analyser">📥 Ajouter une annonce trouvée ailleurs (LinkedIn, Indeed, Leboncoin…)</a></p><div class="card table-wrap"><table class="table">
    <thead><tr><th>Mission</th><th>Statut</th><th>Étape</th><th>Sauvegardée</th><th></th></tr></thead>
    <tbody>${list.map((f) => raw(html`<tr data-id="${f.id}">
      <td><a href="#/offre/${f.id}"><strong>${f.title}</strong></a><br><span class="muted small">${f.company || ''} · ${f.location_label || ''} · ${f.source_info.name}</span>${f.status !== 'active' && !f.is_import ? raw('<br><span class="small" style="color:var(--red)">Annonce retirée par la source</span>') : ''}</td>
      <td>${badge(f.category)}</td>
      <td><select class="input" data-status style="min-width:170px">${Object.entries(STATUS_LABELS).map(([k, l]) => raw(`<option value="${k}" ${k === f.fav_status ? 'selected' : ''}>${l}</option>`))}</select></td>
      <td class="small muted">${timeAgo(f.saved_at)}</td>
      <td style="white-space:nowrap">${f.url ? raw(html`<a class="btn btn-sm" href="${f.url}" target="_blank" rel="noopener nofollow">Annonce ↗</a>`) : ''} <button class="btn btn-sm btn-danger" data-remove>${f.is_import ? 'Supprimer' : 'Retirer'}</button></td>
    </tr>`))}</tbody></table></div>`;
  el.addEventListener('change', async (e) => {
    if (!e.target.matches('[data-status]')) return;
    const id = e.target.closest('tr').dataset.id;
    await api.put(`/api/favorites/${id}`, { status: e.target.value });
    toast('Étape mise à jour.');
  });
  el.addEventListener('click', async (e) => {
    if (!e.target.matches('[data-remove]')) return;
    const tr = e.target.closest('tr');
    await api.del(`/api/favorites/${tr.dataset.id}`);
    tr.remove();
    toast('Favori retiré.');
  });
}

async function alerts(el, meta) {
  const list = await api.get('/api/alerts');
  el.innerHTML = html`
    <div class="notice">Une alerte enregistre une recherche (mots-clés, lieu, rayon, secteur, rémunération…). Après chaque collecte, les nouvelles missions correspondantes apparaissent dans vos notifications.
      Pour créer une alerte : faites une recherche puis cliquez sur <strong>🔔 Créer une alerte</strong>.</div>
    ${list.length ? raw(`<div class="card">${list.map((a) => html`<div class="list-row" data-id="${a.id}">
        <div style="min-width:0;flex:1"><strong>${a.name}</strong> ${a.unread ? raw(`<span class="badge badge-compatible">${a.unread} nouvelle(s)</span>`) : ''}<br>
          <span class="muted small">${describeAlert(a.params, meta)}</span><br>
          <span class="muted small">${fmtNum(a.total_found)} mission(s) trouvée(s) depuis la création · dernier passage ${timeAgo(a.last_run_at)}</span></div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <a class="btn btn-sm" href="#/recherche${qs(a.params)}">Voir les résultats</a>
          <button class="btn btn-sm" data-toggle="${a.active ? '0' : '1'}">${a.active ? 'Mettre en pause' : 'Réactiver'}</button>
          <button class="btn btn-sm btn-danger" data-delete>Supprimer</button>
        </div></div>`).join('')}</div>`) : raw('<div class="empty card"><h2>Aucune alerte</h2><a class="btn btn-primary" href="#/recherche">Faire une recherche</a></div>')}`;
  el.addEventListener('click', async (e) => {
    const row = e.target.closest('[data-id]');
    if (!row) return;
    if (e.target.matches('[data-toggle]')) {
      await api.patch(`/api/alerts/${row.dataset.id}`, { active: e.target.dataset.toggle === '1' });
      alerts(el, meta);
    } else if (e.target.matches('[data-delete]') && confirm('Supprimer cette alerte ?')) {
      await api.del(`/api/alerts/${row.dataset.id}`);
      row.remove();
      toast('Alerte supprimée.');
    }
  });
}

async function notifications(el) {
  const list = await api.get('/api/notifications');
  el.innerHTML = html`
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px">
      <button class="btn btn-sm" id="read-all">Tout marquer comme lu</button>
      ${'Notification' in window && Notification.permission !== 'granted' ? raw('<button class="btn btn-sm" id="enable-push">Activer les notifications du navigateur</button>') : ''}
    </div>
    ${list.length ? raw(`<div class="card">${list.map((n) => html`<div class="list-row" data-id="${n.id}">
      <div style="min-width:0;flex:1">${n.read_at ? '' : raw('<span class="unread-dot" title="Non lue"></span>')}<a href="#/offre/${n.offer_id}" data-open><strong>${n.title}</strong></a> ${badge(n.category)}<br>
      <span class="muted small">${n.company || ''} · ${n.location_label || ''} · alerte « ${n.alert_name || '—'} » · ${timeAgo(n.created_at)}</span></div></div>`).join('')}</div>`)
      : raw('<div class="empty card"><h2>Aucune notification</h2><p>Créez une alerte depuis la recherche : les nouvelles missions apparaîtront ici.</p></div>')}`;
  el.querySelector('#read-all').addEventListener('click', async () => {
    await api.post('/api/notifications/read', { all: true });
    await refreshBell();
    notifications(el);
  });
  el.querySelector('#enable-push')?.addEventListener('click', async () => {
    const p = await Notification.requestPermission();
    toast(p === 'granted' ? 'Notifications du navigateur activées.' : 'Notifications refusées.');
    notifications(el);
  });
  el.addEventListener('click', (e) => {
    const link = e.target.closest('[data-open]');
    if (!link) return;
    const id = Number(link.closest('[data-id]').dataset.id);
    api.post('/api/notifications/read', { ids: [id] }).then(refreshBell).catch(() => {});
  });
}

async function account(el) {
  el.innerHTML = html`
    <div class="grid-3" style="grid-template-columns:1fr 1fr">
      <div class="card">
        <h2>Profil</h2>
        <p class="muted small">Adresse e-mail : ${state.user.email}<br>Compte créé ${timeAgo(state.user.created_at)}</p>
        <div class="field"><label for="dn">Prénom ou pseudo (facultatif)</label><input id="dn" class="input" maxlength="60" value="${state.user.display_name || ''}"></div>
        <button class="btn btn-primary btn-sm" id="save-profile">Enregistrer</button>
      </div>
      <div class="card">
        <h2>Mes données (RGPD)</h2>
        <p class="small">Nous ne conservons que votre e-mail, votre mot de passe chiffré, et ce que vous enregistrez vous-même (favoris, alertes, ville facultative). Aucun traceur publicitaire.</p>
        <a class="btn btn-sm" href="/api/me/export" download>📥 Télécharger mes données (JSON)</a>
        <hr style="border:0;border-top:1px solid var(--border);margin:16px 0">
        <h3 style="color:var(--red)">Supprimer mon compte</h3>
        <p class="small">Suppression immédiate et définitive du compte, des favoris, des alertes et des notifications.</p>
        <div class="field"><label for="del-pw">Mot de passe pour confirmer</label><input id="del-pw" type="password" class="input" autocomplete="current-password"></div>
        <button class="btn btn-sm btn-danger" id="delete-account">Supprimer définitivement</button>
      </div>
    </div>`;
  el.querySelector('#save-profile').addEventListener('click', async () => {
    await api.patch('/api/me', { displayName: el.querySelector('#dn').value });
    await refreshUser();
    toast('Profil enregistré.');
  });
  el.querySelector('#delete-account').addEventListener('click', async () => {
    if (!confirm('Supprimer définitivement votre compte et toutes vos données ?')) return;
    try {
      await api.del('/api/me', { password: el.querySelector('#del-pw').value });
      await refreshUser();
      toast('Votre compte et vos données ont été supprimés.');
      navigate('');
    } catch (err) {
      toast(err.message);
    }
  });
}

