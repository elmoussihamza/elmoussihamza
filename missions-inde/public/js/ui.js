/** Fonctions d'affichage partagées (échappement HTML, badges, formats). */

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Échappe toute donnée dynamique avant insertion dans le HTML (anti-XSS). */
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/** Gabarit HTML : les valeurs interpolées sont échappées, sauf si elles sont marquées « raw ». */
export function html(strings, ...values) {
  return strings.reduce((out, s, i) => {
    if (i >= values.length) return out + s;
    const v = values[i];
    const str = Array.isArray(v) ? v.map((x) => (x?.__raw ? x.value : esc(x))).join('') : v?.__raw ? v.value : esc(v);
    return out + s + str;
  }, '');
}
export const raw = (value) => ({ __raw: true, value: String(value ?? '') });

export const CATEGORY = {
  compatible: { label: 'Auto-entrepreneur accepté', short: 'Accepté', icon: '✓' },
  verify: { label: 'Statut à vérifier', short: 'À vérifier', icon: '?' },
  excluded: { label: 'Non compatible', short: 'Non compatible', icon: '✕' },
};

export const badge = (cat) => raw(`<span class="badge badge-${esc(cat)}" title="${esc(CATEGORY[cat]?.label)}">${esc(CATEGORY[cat]?.label || cat)}</span>`);

export const WORK_MODES = { onsite: 'Sur site', hybrid: 'Hybride', remote: '100 % télétravail', unknown: 'Mode non précisé' };
export const WORK_ICONS = { onsite: '📍', hybrid: '🔀', remote: '🏠', unknown: '❔' };

export const DURATIONS = { court: 'Courte (≤ 1 mois)', moyen: 'Moyenne (1 à 6 mois)', long: 'Longue (> 6 mois)', inconnu: 'Non précisée' };

const rtf = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });
export function timeAgo(iso) {
  if (!iso) return 'date inconnue';
  const diff = (Date.parse(iso) - Date.now()) / 1000;
  const abs = Math.abs(diff);
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), 'day');
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
export const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '—');
export const fmtNum = (n) => new Intl.NumberFormat('fr-FR').format(n ?? 0);

const PERIOD = { hour: '/h', day: '/jour', week: '/sem.', month: '/mois', year: '/an' };
const CUR = { EUR: '€', USD: '$', GBP: '£' };
/** Rémunération lisible (montant d'origine, et équivalent TJM si en euros). */
export function fmtRate(o) {
  if (o.rate_min) {
    const cur = CUR[o.rate_currency] || o.rate_currency || '';
    const n = (x) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(x);
    const range = o.rate_max && o.rate_max !== o.rate_min ? `${n(o.rate_min)}–${n(o.rate_max)}` : n(o.rate_min);
    let out = `${range} ${cur}${PERIOD[o.rate_period] || ''}`;
    if (o.rate_currency === 'EUR' && o.rate_period !== 'day' && o.daily_rate_min) out += ` (≈ ${n(o.daily_rate_min)} €/jour)`;
    return out;
  }
  return o.rate_label || null;
}

export function fmtDistance(o) {
  if (o.work_mode === 'remote') return 'À distance — partout en France';
  if (o.distance_km === null || o.distance_km === undefined) return null;
  // Lieu connu seulement au niveau du département (ex. marchés publics) : distance indicative.
  if (o.geo_precision === 'departement') return `Département ${o.department || ''} (≈ ${Math.max(1, Math.round(o.distance_km))} km du centre)`;
  return `${o.distance_km < 1 ? '< 1' : Math.round(o.distance_km)} km`;
}

let toastTimer;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.hidden = true), 3200);
}

export function debounce(fn, ms = 300) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), ms);
  };
}

export const emptyIcon = raw('<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M10 2a8 8 0 0 1 6.32 12.9l5.39 5.4-1.41 1.4-5.4-5.38A8 8 0 1 1 10 2Zm0 2a6 6 0 1 0 0 12 6 6 0 0 0 0-12Z"/></svg>');
