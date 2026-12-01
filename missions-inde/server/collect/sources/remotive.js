/**
 * Source : Remotive — API publique de postes à distance.
 * ⚠ Désactivée par défaut : les conditions de Remotive interdisent d'afficher
 * leurs offres pour collecter des inscriptions. Activez-la (SOURCES=...,remotive)
 * uniquement après avoir lu https://remotive.com/api-documentation.
 * Remotive demande au maximum 4 appels par jour : la collecte respecte ce rythme.
 */
import { fetchJson } from '../../http/fetch.js';
import { htmlToText, parseRate, parseDuration, extractSkills, remoteOpenToFrance } from '../normalize.js';

let lastFetch = 0;

export default {
  id: 'remotive',
  name: 'Remotive',
  homepage: 'https://remotive.com',
  description: 'Postes freelance et contract à distance (désactivée par défaut, voir conditions).',
  terms: 'API publique — citer Remotive, lien direct, 4 appels/jour max, pas de collecte d’inscriptions.',
  requiresKey: false,
  isConfigured: () => true,

  async fetchOffers({ log = () => {} } = {}) {
    if (Date.now() - lastFetch < 6 * 3600e3) {
      log('  • ignorée : dernière collecte il y a moins de 6 h (limite Remotive)');
      return null; // null = « pas de collecte », les offres existantes ne sont pas expirées
    }
    lastFetch = Date.now();
    const out = [];
    for (const type of ['freelance', 'contract']) {
      const data = await fetchJson(`https://remotive.com/api/remote-jobs?job_type=${type}`);
      for (const j of data.jobs || []) {
        if (!remoteOpenToFrance(j.candidate_required_location)) continue;
        const description = htmlToText(j.description);
        out.push({
          source: 'remotive',
          externalId: String(j.id),
          url: j.url,
          title: j.title,
          company: j.company_name || null,
          description,
          contractLabel: j.job_type,
          locationLabel: `Télétravail — ${j.candidate_required_location || 'monde'}`,
          city: null, postalCode: null, department: null, region: null, lat: null, lon: null, geoPrecision: null,
          workMode: 'remote',
          remoteScope: /france/i.test(j.candidate_required_location) ? 'france' : /europe|emea/i.test(j.candidate_required_location) ? 'europe' : 'monde',
          rate: parseRate(j.salary || description),
          duration: parseDuration(description),
          publishedAt: j.publication_date ? new Date(`${j.publication_date}Z`).toISOString() : null,
          expiresAt: null,
          skills: extractSkills(description, j.tags || []),
          romeCode: null,
          sectorHint: j.category,
          metaSignals: [{ label: 'Type de poste (Remotive)', value: j.job_type, signal: 'weak' }],
          rawMeta: { category: j.category },
        });
      }
    }
    log(`  • ${out.length} annonces freelance/contract ouvertes à la France`);
    return out;
  },
};
