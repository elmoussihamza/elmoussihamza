/**
 * Page de recherche : filtres, onglets de classification, liste, carte, pagination,
 * création d'alerte. Les filtres sont reflétés dans l'URL (partageables, retour arrière).
 */
import { api, qs } from '../api.js';
import { html, raw, esc, fmtNum, toast, debounce, emptyIcon, WORK_MODES, DURATIONS } from '../ui.js';
import { loadMeta, replaceParams, state, navigate } from '../app.js';
import { mountLocationPicker, loadSavedLocation } from '../location.js';
import { createMap } from '../map.js';
import { offerCard, bindFavoriteButtons } from './cards.js';
import { externalLinksBlock } from '../external.js';

const TABS = [
  { key: 'compatible,verify', label: 'Résultats principaux', hint: 'Accepté + à vérifier' },
  { key: 'compatible', label: 'Auto-entrepreneur accepté', cat: 'compatible' },
  { key: 'verify', label: 'Statut à vérifier', cat: 'verify' },
  { key: 'excluded', label: 'Non compatibles', cat: 'excluded' },
];

const csv = (v) => String(v || '').split(',').filter(Boolean);

export async function renderSearch(app, { params }) {
  const meta = await loadMeta();
  const saved = loadSavedLocation();

  // État initial à partir de l'URL (ou du lieu mémorisé pour « Près de chez moi »).
  const f = {
    q: params.q || '',
    category: params.category || 'compatible,verify',
    sector: csv(params.sector),
    workMode: csv(params.workMode),
    source: csv(params.source),
    duration: csv(params.duration),
    region: params.region || '',
    minDailyRate: params.minDailyRate || '',
    publishedWithin: params.publishedWithin || '',
    skills: params.skills || '',
    lat: params.lat ? Number(params.lat) : null,
    lon: params.lon ? Number(params.lon) : null,
    locationLabel: params.locationLabel || '',
    radius: Number(params.radius) || 25,
    includeRemote: params.includeRemote !== 'false',
    sort: params.sort || '',
    page: Number(params.page) || 1,
    view: params.view || (params.near === '1' ? 'split' : 'list'),
  };
  if (f.lat === null && (params.near === '1' || params.useSaved === '1') && saved) Object.assign(f, { lat: saved.lat, lon: saved.lon, locationLabel: saved.label });
  if (state.user?.home_lat != null && f.lat === null && params.near === '1') Object.assign(f, { lat: state.user.home_lat, lon: state.user.home_lon, locationLabel: state.user.home_label });

  const sourcesList = await api.get('/api/sources').catch(() => []);

  app.innerHTML = html`
  <div class="container">
    <div class="search-layout">
      <aside class="card filters" id="filters" aria-label="Filtres">
        <div class="filter-block">
          <h3>📍 Missions près de chez moi</h3>
          <div id="loc-picker"></div>
          <label class="checkbox" style="margin-top:10px"><input type="checkbox" id="f-remote" ${f.includeRemote ? 'checked' : ''}> Ajouter les missions 100 % télétravail (toute la France)</label>
          <p class="muted small" style="margin:6px 0 0">Votre position n'est jamais obligatoire ni enregistrée.</p>
        </div>
        <div class="filter-block">
          <h3>Mode de travail</h3>
          <div id="f-workmode">${['onsite', 'hybrid', 'remote'].map((m) => raw(`<label class="checkbox"><input type="checkbox" value="${m}" ${f.workMode.includes(m) ? 'checked' : ''}> ${esc(WORK_MODES[m])}<span class="count" data-wm-count="${m}"></span></label>`))}</div>
        </div>
        <div class="filter-block">
          <h3>Métier / secteur</h3>
          <div id="f-sector">${Object.entries(meta.sectors).map(([k, label]) => raw(`<label class="checkbox"><input type="checkbox" value="${esc(k)}" ${f.sector.includes(k) ? 'checked' : ''}> ${esc(label)}<span class="count" data-sector-count="${esc(k)}"></span></label>`))}</div>
        </div>
        <div class="filter-block">
          <h3>Rémunération minimale</h3>
          <label for="f-rate" class="sr-only">TJM minimum</label>
          <div class="loc-row"><input id="f-rate" class="input" type="number" min="0" step="10" inputmode="numeric" placeholder="ex : 300" value="${f.minDailyRate}"><span class="muted" style="align-self:center">€ / jour</span></div>
          <p class="muted small" style="margin:6px 0 0">Les montants horaires, mensuels ou annuels sont convertis en équivalent jour. Les annonces sans montant en euros sont exclues de ce filtre.</p>
        </div>
        <div class="filter-block">
          <h3>Durée de la mission</h3>
          <div id="f-duration">${Object.entries(DURATIONS).map(([k, label]) => raw(`<label class="checkbox"><input type="checkbox" value="${k}" ${f.duration.includes(k) ? 'checked' : ''}> ${esc(label)}</label>`))}</div>
        </div>
        <div class="filter-block">
          <h3>Compétences</h3>
          <input id="f-skills" class="input" type="text" placeholder="ex : Python, Figma, permis B" value="${f.skills}">
        </div>
        <div class="filter-block">
          <h3>Région</h3>
          <select id="f-region" class="input"><option value="">Toute la France</option>${meta.regions.map((r) => raw(`<option ${r === f.region ? 'selected' : ''}>${esc(r)}</option>`))}</select>
        </div>
        <div class="filter-block">
          <h3>Date de publication</h3>
          <select id="f-published" class="input">
            ${[['', 'Toutes'], ['1', 'Dernières 24 h'], ['3', '3 derniers jours'], ['7', '7 derniers jours'], ['14', '14 derniers jours'], ['31', '31 derniers jours']].map(([v, l]) => raw(`<option value="${v}" ${String(f.publishedWithin) === v ? 'selected' : ''}>${l}</option>`))}
          </select>
        </div>
        <div class="filter-block">
          <h3>Sources</h3>
          <div id="f-source">${sourcesList.filter((s) => s.enabled || s.active.compatible + s.active.verify + s.active.excluded > 0).map((s) => raw(`<label class="checkbox"><input type="checkbox" value="${esc(s.id)}" ${f.source.includes(s.id) ? 'checked' : ''}> ${esc(s.name)}</label>`))}</div>
        </div>
        <div class="filter-block">
          <button class="btn btn-sm" id="f-reset" type="button">Réinitialiser les filtres</button>
        </div>
      </aside>

      <section aria-label="Résultats">
        <form id="q-form" role="search" class="loc-row" style="margin-bottom:14px">
          <label for="q" class="sr-only">Rechercher</label>
          <input id="q" class="input" type="search" placeholder="Métier, compétence, mot-clé…" value="${f.q}">
          <button class="btn btn-primary" type="submit">Rechercher</button>
          <button class="btn filters-toggle" type="button" id="filters-toggle" aria-controls="filters" aria-expanded="false">Filtres</button>
        </form>
        <div class="cat-tabs" role="group" aria-label="Classification">
          ${TABS.map((t) => raw(`<button type="button" class="cat-tab" data-tab="${t.key}" aria-pressed="${f.category === t.key}">${t.cat ? `<span class="badge badge-${t.cat}">${esc(t.label)}</span>` : esc(t.label)} <b data-tab-count="${t.key}">…</b></button>`))}
        </div>
        <div id="cat-notice"></div>
        <div class="results-head">
          <h1 id="results-title" aria-live="polite">Recherche…</h1>
          <span class="spacer"></span>
          <label for="sort" class="sr-only">Trier par</label>
          <select id="sort" class="input" style="width:auto">
            <option value="">Tri automatique</option>
            <option value="date">Plus récentes</option>
            <option value="distance">Plus proches</option>
            <option value="pertinence">Pertinence</option>
            <option value="remuneration">Rémunération</option>
          </select>
          <div class="seg" role="group" aria-label="Affichage">
            <button type="button" data-view="list" aria-pressed="${f.view === 'list'}">Liste</button>
            <button type="button" data-view="split" aria-pressed="${f.view === 'split'}">Liste + carte</button>
            <button type="button" data-view="map" aria-pressed="${f.view === 'map'}">Carte</button>
          </div>
          <button type="button" class="btn btn-sm" id="save-alert">🔔 Créer une alerte</button>
        </div>
        <div id="external"></div>
        <div id="split" class="split">
          <div class="results-list">
            <div id="results"></div>
            <nav class="pagination" id="pagination" aria-label="Pagination"></nav>
          </div>
          <div class="map-box" id="map" hidden></div>
        </div>
      </section>
    </div>
  </div>`;

  app.querySelector('#sort').value = f.sort;
  const $ = (s) => app.querySelector(s);
  const checked = (sel) => [...app.querySelectorAll(`${sel} input:checked`)].map((i) => i.value);
  let map = null;
  let lastController = null;
  let remoteToastShown = false;
  let extStatus = true;
  const renderExternal = () => {
    $('#external').innerHTML = externalLinksBlock({ q: f.q, locationLabel: f.lat !== null ? f.locationLabel : '', radius: f.radius, addStatus: extStatus });
  };

  mountLocationPicker($('#loc-picker'), {
    value: f.lat !== null ? { lat: f.lat, lon: f.lon, label: f.locationLabel } : null,
    radius: meta.radii.includes(f.radius) ? f.radius : 25,
    radii: meta.radii,
    id: 'search-loc',
    onChange: ({ location, radius }) => {
      f.lat = location?.lat ?? null;
      f.lon = location?.lon ?? null;
      f.locationLabel = location?.label || '';
      f.radius = radius;
      if (location && f.view === 'list') setView('split');
      f.page = 1;
      run();
    },
  });

  function apiParams() {
    return {
      q: f.q, category: f.category, sector: f.sector, workMode: f.workMode, source: f.source, duration: f.duration,
      region: f.region, minDailyRate: f.minDailyRate, publishedWithin: f.publishedWithin, skills: f.skills,
      lat: f.lat, lon: f.lon, radius: f.lat !== null ? f.radius : '', includeRemote: f.lat !== null ? String(f.includeRemote) : '',
      locationLabel: f.lat !== null ? f.locationLabel : '', sort: f.sort, page: f.page, pageSize: 20,
    };
  }

  function setView(v) {
    f.view = v;
    app.querySelectorAll('[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === v)));
    const split = $('#split');
    split.className = `split ${v === 'split' ? 'with-map' : v === 'map' ? 'map-only' : ''}`;
    $('#map').hidden = v === 'list';
    if (v !== 'list' && !map) map = createMap($('#map'), { onSelect: highlight });
    map?.invalidate?.();
  }

  function highlight(id) {
    app.querySelectorAll('.offer-card.highlight').forEach((c) => c.classList.remove('highlight'));
    const card = app.querySelector(`.offer-card[data-id="${id}"]`);
    if (card) {
      card.classList.add('highlight');
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function noticeFor(cat) {
    if (cat === 'excluded') return '<div class="notice notice-red"><strong>Section séparée — annonces non compatibles.</strong> Ces offres exigent un contrat salarié (CDI, CDD, intérim, alternance…) ou refusent les indépendants. Elles ne figurent pas dans les résultats principaux.</div>';
    if (cat === 'verify') return '<div class="notice notice-orange"><strong>Statut à vérifier.</strong> L’annonce évoque une prestation (freelance, consultant, prestataire…) sans confirmer explicitement l’acceptation des micro-entrepreneurs. Demandez confirmation au recruteur avant de candidater.</div>';
    if (cat === 'compatible') return '<div class="notice notice-green"><strong>Auto-entrepreneur accepté.</strong> Chaque annonce affichée ici contient une mention explicite d’un statut indépendant (passages cités dans le détail).</div>';
    return '';
  }

  async function run() {
    replaceParams('recherche', { ...apiParams(), pageSize: undefined, view: f.view === 'list' ? undefined : f.view, category: f.category === 'compatible,verify' ? undefined : f.category, page: f.page > 1 ? f.page : undefined });
    $('#cat-notice').innerHTML = noticeFor(f.category);
    renderExternal();
    $('#results').innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';
    lastController?.abort();
    const controller = new AbortController();
    lastController = controller;
    let data;
    try {
      const res = await fetch(`/api/offers${qs(apiParams())}`, { signal: controller.signal, credentials: 'same-origin' });
      data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Erreur de recherche');
    } catch (err) {
      if (err.name === 'AbortError') return;
      $('#results').innerHTML = `<div class="notice notice-red">${esc(err.message)}</div>`;
      return;
    }

    // Compteurs des onglets et des filtres
    const cats = data.facets.categories;
    const tabCounts = { 'compatible,verify': cats.compatible + cats.verify, compatible: cats.compatible, verify: cats.verify, excluded: cats.excluded };
    for (const [k, v] of Object.entries(tabCounts)) { const el = app.querySelector(`[data-tab-count="${k}"]`); if (el) el.textContent = fmtNum(v); }
    app.querySelectorAll('[data-wm-count]').forEach((el) => (el.textContent = data.facets.workModes[el.dataset.wmCount] ?? ''));
    app.querySelectorAll('[data-sector-count]').forEach((el) => (el.textContent = data.facets.sectors[el.dataset.sectorCount] ?? ''));

    const where = f.lat !== null ? ` à ${f.radius} km de ${f.locationLabel || 'votre position'}${f.includeRemote ? ' + télétravail' : ''}` : '';
    $('#results-title').textContent = `${fmtNum(data.total)} mission${data.total > 1 ? 's' : ''}${where}`;

    if (!data.results.length) {
      $('#results').innerHTML = html`<div class="empty card">${emptyIcon}<h2>Aucune mission ne correspond</h2>
        <p>Essayez d'élargir le rayon, de retirer un filtre ou d'inclure les missions en télétravail.${f.category === 'compatible' ? ' Consultez aussi l’onglet « Statut à vérifier ».' : ''}</p>
        ${state.user ? raw('<p>Vous pouvez aussi <strong>créer une alerte</strong> pour être prévenu des nouvelles missions.</p>') : ''}</div>`;
    } else {
      $('#results').innerHTML = data.results.map((o) => offerCard(o, { sectors: meta.sectors })).join('');
    }

    // Pagination
    const pages = Math.ceil(data.total / data.pageSize);
    $('#pagination').innerHTML = pages > 1
      ? html`<button class="btn btn-sm" data-page="${f.page - 1}" ${f.page <= 1 ? 'disabled' : ''}>← Précédent</button>
             <span class="muted small">Page ${f.page} / ${pages}</span>
             <button class="btn btn-sm" data-page="${f.page + 1}" ${f.page >= pages ? 'disabled' : ''}>Suivant →</button>`
      : '';

    map?.update({ points: data.mapPoints, center: f.lat !== null ? { lat: f.lat, lon: f.lon, label: f.locationLabel } : null, radius: f.lat !== null ? f.radius : null });
    if (map && data.remoteCount && f.view !== 'list' && !remoteToastShown) {
      remoteToastShown = true;
      toast(`${data.remoteCount} mission(s) à distance ne sont pas affichées sur la carte (elles restent dans la liste).`);
    }
  }

  const rerun = () => { f.page = 1; run(); };
  const debounced = debounce(rerun, 400);

  // Événements
  $('#q-form').addEventListener('submit', (e) => { e.preventDefault(); f.q = $('#q').value.trim(); rerun(); });
  app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => {
    f.category = b.dataset.tab;
    app.querySelectorAll('[data-tab]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    rerun();
  }));
  app.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => { setView(b.dataset.view); run(); }));
  $('#sort').addEventListener('change', (e) => { f.sort = e.target.value; rerun(); });
  $('#f-remote').addEventListener('change', (e) => { f.includeRemote = e.target.checked; rerun(); });
  $('#f-workmode').addEventListener('change', () => { f.workMode = checked('#f-workmode'); rerun(); });
  $('#f-sector').addEventListener('change', () => { f.sector = checked('#f-sector'); rerun(); });
  $('#f-duration').addEventListener('change', () => { f.duration = checked('#f-duration'); rerun(); });
  $('#f-source').addEventListener('change', () => { f.source = checked('#f-source'); rerun(); });
  $('#f-region').addEventListener('change', (e) => { f.region = e.target.value; rerun(); });
  $('#f-published').addEventListener('change', (e) => { f.publishedWithin = e.target.value; rerun(); });
  $('#f-rate').addEventListener('input', (e) => { f.minDailyRate = e.target.value; debounced(); });
  $('#f-skills').addEventListener('input', (e) => { f.skills = e.target.value.trim(); debounced(); });
  $('#f-reset').addEventListener('click', () => navigate('recherche', {}));
  $('#filters-toggle').addEventListener('click', (e) => {
    const open = $('#filters').classList.toggle('open');
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  $('#pagination').addEventListener('click', (e) => {
    const b = e.target.closest('[data-page]');
    if (!b || b.disabled) return;
    f.page = Number(b.dataset.page);
    run();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  $('#save-alert').addEventListener('click', async () => {
    if (!state.user) {
      toast('Connectez-vous pour créer une alerte.');
      navigate('connexion', { next: location.hash.slice(1) });
      return;
    }
    const suggested = [f.q, f.locationLabel && `${f.locationLabel} (${f.radius} km)`].filter(Boolean).join(' — ') || 'Nouvelles missions';
    const name = prompt('Nom de l’alerte :', suggested);
    if (name === null) return;
    try {
      await api.post('/api/alerts', { name, params: apiParams() });
      toast('Alerte créée : vous serez prévenu des nouvelles missions correspondantes.');
      if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    } catch (err) {
      toast(err.message);
    }
  });
  bindFavoriteButtons($('#results'));
  $('#external').addEventListener('change', (e) => {
    if (!e.target.matches('[data-ext-status]')) return;
    extStatus = e.target.checked;
    renderExternal();
  });

  setView(f.view);
  if (params.near === '1' && f.lat === null) {
    $('#results-title').textContent = 'Indiquez une ville, un code postal ou utilisez la géolocalisation';
    $('#search-loc-input')?.focus();
  }
  run();

  return () => { lastController?.abort(); map?.destroy(); };
}
