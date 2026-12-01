/**
 * Liens « Chercher aussi sur LinkedIn / Indeed / Leboncoin ».
 * Ces sites n'autorisent pas la collecte automatique de leurs annonces : on ouvre
 * simplement LEUR moteur de recherche dans un nouvel onglet, avec les critères pré-remplis.
 * Aucune donnée n'est récupérée par MissionsIndé.
 */
import { esc } from './ui.js';

const STATUS_KEYWORDS = 'freelance OR auto-entrepreneur OR indépendant';

/** « Lyon 3e Arrondissement (69003) » → « Lyon 3e Arrondissement » */
const cityName = (label) => String(label || '').replace(/\s*\(.*\)\s*$/, '').trim();
const nearest = (value, allowed) => allowed.reduce((best, a) => (Math.abs(a - value) < Math.abs(best - value) ? a : best), allowed[0]);

export function externalLinks({ q = '', locationLabel = '', radius = 25, addStatus = true }) {
  const city = cityName(locationLabel);
  const kwBool = [q, addStatus ? `(${STATUS_KEYWORDS})` : ''].filter(Boolean).join(' ');
  const kwPlain = [q, addStatus ? 'auto-entrepreneur' : ''].filter(Boolean).join(' ');

  const linkedin = new URL('https://www.linkedin.com/jobs/search/');
  if (kwBool) linkedin.searchParams.set('keywords', kwBool);
  linkedin.searchParams.set('location', city || 'France');
  if (city) linkedin.searchParams.set('distance', String(nearest(Math.round(radius / 1.609), [5, 10, 25, 50, 100]))); // LinkedIn compte en miles

  const indeed = new URL('https://fr.indeed.com/jobs');
  if (kwBool) indeed.searchParams.set('q', kwBool);
  if (city) {
    indeed.searchParams.set('l', city);
    indeed.searchParams.set('radius', String(nearest(radius, [5, 10, 15, 25, 35, 50, 100])));
  }

  const leboncoin = new URL('https://www.leboncoin.fr/recherche');
  leboncoin.searchParams.set('category', '33'); // catégorie « Offres d'emploi »
  if (kwPlain) leboncoin.searchParams.set('text', kwPlain);

  return [
    { name: 'LinkedIn', url: linkedin.toString(), hint: city ? `${city}, ${radius} km` : 'toute la France' },
    { name: 'Indeed', url: indeed.toString(), hint: city ? `${city}, ${radius} km` : 'toute la France' },
    { name: 'Leboncoin', url: leboncoin.toString(), hint: city ? 'choisissez la ville sur le site' : 'toute la France' },
  ];
}

/**
 * Plateformes de missions qui travaillent avec des indépendants / auto-entrepreneurs.
 * Elles n'ont pas d'API publique et fonctionnent surtout via leur application mobile :
 * on renvoie donc simplement vers leur site. Pour corriger une adresse, modifiez-la ici.
 */
export const INDEPENDENT_PLATFORMS = [
  { name: 'StaffMe', url: 'https://www.staffme.fr', hint: 'missions courtes · freelance et intérim : vérifiez le contrat' },
  { name: 'Brigad', url: 'https://www.brigad.co', hint: 'restauration, hôtellerie, santé' },
  { name: 'Student Pop', url: 'https://www.studentpop.fr', hint: 'missions pour étudiants auto-entrepreneurs' },
];

/** Bloc HTML prêt à insérer. */
export function externalLinksBlock(params) {
  const links = externalLinks(params);
  return `
  <div class="card external-box">
    <div class="external-head">
      <strong>Chercher aussi ailleurs</strong>
      <label class="checkbox small" style="margin:0"><input type="checkbox" data-ext-status ${params.addStatus !== false ? 'checked' : ''}> ajouter « freelance / auto-entrepreneur »</label>
    </div>
    <div class="external-links">
      ${links.map((l) => `<a class="btn btn-sm" href="${esc(l.url)}" target="_blank" rel="noopener noreferrer">${esc(l.name)} ↗ <span class="muted small">${esc(l.hint)}</span></a>`).join('')}
    </div>
    <div class="external-head" style="margin:14px 0 8px"><strong>Plateformes de missions pour indépendants</strong></div>
    <div class="external-links">
      ${INDEPENDENT_PLATFORMS.map((p) => `<a class="btn btn-sm" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(p.name)} ↗ <span class="muted small">${esc(p.hint)}</span></a>`).join('')}
    </div>
    <p class="small muted" style="margin:8px 0 0">Ces plateformes fonctionnent surtout via leur application mobile. Les conditions (âge, statut étudiant, métier) varient : vérifiez-les sur leur site.</p>
    <p class="small muted" style="margin:8px 0 0">Ces sites s'ouvrent dans un nouvel onglet : MissionsIndé ne copie pas leurs annonces.
      Vous en trouvez une intéressante ? <a href="#/analyser">Analysez-la ici</a> pour savoir si votre statut est accepté.</p>
  </div>`;
}
