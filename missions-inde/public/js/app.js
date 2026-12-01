/**
 * Application monopage : routage par « # », état global (utilisateur, métadonnées)
 * et éléments communs (menu, cloche de notifications).
 */
import { api } from './api.js';
import { esc, toast } from './ui.js';
import { renderHome } from './views/home.js';
import { renderSearch } from './views/search.js';
import { renderOffer } from './views/offer.js';
import { renderDashboard } from './views/dashboard.js';
import { renderLogin, renderRegister } from './views/auth.js';
import { renderSources } from './views/sources.js';
import { renderPrivacy, renderHowItWorks } from './views/pages.js';
import { renderAnalyze } from './views/analyze.js';

export const state = { user: null, meta: null, unread: 0 };

const routes = [
  { re: /^$/, view: renderHome, nav: '' },
  { re: /^recherche$/, view: renderSearch, nav: 'recherche' },
  { re: /^offre\/(\d+)$/, view: renderOffer, nav: 'recherche' },
  { re: /^analyser$/, view: renderAnalyze, nav: 'analyser' },
  { re: /^tableau-de-bord$/, view: renderDashboard, nav: 'tableau-de-bord' },
  { re: /^connexion$/, view: renderLogin, nav: '' },
  { re: /^inscription$/, view: renderRegister, nav: '' },
  { re: /^sources$/, view: renderSources, nav: 'sources' },
  { re: /^confidentialite$/, view: renderPrivacy, nav: '' },
  { re: /^comment-ca-marche$/, view: renderHowItWorks, nav: '' },
];

let cleanup = null;

export function parseHash() {
  const h = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = h.split('?');
  return { path: path.replace(/\/$/, ''), params: Object.fromEntries(new URLSearchParams(query)) };
}

export function navigate(path, params) {
  const q = params ? new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')).toString() : '';
  location.hash = `#/${path}${q ? `?${q}` : ''}`;
}

/** Met à jour l'URL sans recharger la vue (filtres de recherche). */
export function replaceParams(path, params) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && !v.length))).toString();
  history.replaceState(null, '', `#/${path}${q ? `?${q}` : ''}`);
}

async function router() {
  const { path, params } = parseHash();
  const route = routes.find((r) => r.re.test(path)) || routes[0];
  const match = path.match(route.re) || [];
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const app = document.getElementById('app');
  document.querySelectorAll('[data-nav]').forEach((a) => {
    const isNear = a.dataset.nav === 'near';
    a.classList.toggle('active', isNear ? route.nav === 'recherche' && params.near === '1' : a.dataset.nav === route.nav && !(route.nav === 'recherche' && params.near === '1'));
  });
  document.getElementById('main-nav').classList.remove('open');
  document.getElementById('toast').hidden = true;
  document.querySelector('.nav-toggle').setAttribute('aria-expanded', 'false');
  try {
    cleanup = await route.view(app, { params, match });
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="container section"><div class="notice notice-red">Une erreur est survenue : ${esc(err.message)}</div></div>`;
  }
  if (!params.keepScroll) window.scrollTo(0, 0);
}

export async function refreshUser() {
  try {
    state.user = (await api.get('/api/me')).user;
  } catch {
    state.user = null;
  }
  renderAccount();
  await refreshBell();
}

function renderAccount() {
  const el = document.getElementById('nav-account');
  const bell = document.getElementById('nav-bell');
  if (state.user) {
    el.innerHTML = `<button class="btn btn-sm" id="logout-btn" title="${esc(state.user.email)}">Se déconnecter</button>`;
    el.querySelector('#logout-btn').addEventListener('click', async () => {
      await api.post('/api/auth/logout');
      state.user = null;
      renderAccount();
      toast('Vous êtes déconnecté.');
      navigate('');
    });
    bell.hidden = false;
  } else {
    el.innerHTML = '<a href="#/connexion" class="btn btn-sm">Connexion</a> <a href="#/inscription" class="btn btn-sm btn-primary">Créer un compte</a>';
    bell.hidden = true;
  }
}

export async function refreshBell() {
  const count = document.getElementById('bell-count');
  if (!state.user) return;
  try {
    const list = await api.get('/api/notifications?unread=1');
    const previous = state.unread;
    state.unread = list.length;
    count.textContent = list.length > 99 ? '99+' : String(list.length);
    count.hidden = list.length === 0;
    // Notification du navigateur (seulement si l'utilisateur l'a autorisée lui-même).
    if (list.length > previous && previous !== 0 && 'Notification' in window && Notification.permission === 'granted') {
      new Notification('MissionsIndé', { body: `${list.length - previous} nouvelle(s) mission(s) correspondent à vos alertes.`, icon: '/favicon.svg' });
    }
  } catch {
    /* ignoré */
  }
}

export async function loadMeta(force = false) {
  if (!state.meta || force) state.meta = await api.get('/api/meta');
  return state.meta;
}

document.querySelector('.nav-toggle').addEventListener('click', (e) => {
  const nav = document.getElementById('main-nav');
  const open = nav.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
});

window.addEventListener('hashchange', router);
await Promise.all([loadMeta(), refreshUser()]);
router();
setInterval(refreshBell, 60_000);
