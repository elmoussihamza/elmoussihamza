/**
 * Source : Jobicy — API publique de missions 100 % à distance.
 * Conditions : citer Jobicy et renvoyer vers l'URL d'origine (respecté dans l'interface).
 */
import { fetchJson } from '../../http/fetch.js';
import { htmlToText, parseRate, parseDuration, extractSkills, remoteOpenToFrance } from '../normalize.js';

const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

function mapJob(j) {
  const description = htmlToText(j.jobDescription || j.jobExcerpt || '');
  const types = asList(j.jobType);
  const meta = [];
  for (const t of types) {
    if (/contract|freelance/i.test(t)) meta.push({ label: 'Type de poste (Jobicy)', value: t, signal: 'weak' });
    else if (/full|part|intern/i.test(t)) meta.push({ label: 'Type de poste (Jobicy)', value: `${t} (emploi salarié)`, signal: 'contract' });
  }
  const salary = j.salaryMin || j.annualSalaryMin
    ? { min: Number(j.salaryMin || j.annualSalaryMin), max: Number(j.salaryMax || j.annualSalaryMax || j.salaryMin || j.annualSalaryMin), period: ({ hourly: 'hour', daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year' })[String(j.salaryPeriod || 'yearly').toLowerCase()] || 'year', currency: j.salaryCurrency || 'USD', label: null }
    : parseRate(description);
  return {
    source: 'jobicy',
    externalId: String(j.id),
    url: j.url,
    title: htmlToText(j.jobTitle),
    company: j.companyName || null,
    description,
    contractLabel: types.join(', ') || null,
    locationLabel: `Télétravail — ${j.jobGeo || 'monde'}`,
    city: null, postalCode: null, department: null, region: null, lat: null, lon: null, geoPrecision: null,
    workMode: 'remote',
    remoteScope: /france/i.test(j.jobGeo || '') ? 'france' : /europe|emea|eu\b/i.test(j.jobGeo || '') ? 'europe' : 'monde',
    rate: salary,
    duration: parseDuration(description),
    publishedAt: j.pubDate ? new Date(j.pubDate).toISOString() : null,
    expiresAt: j.expiryDate ? new Date(j.expiryDate).toISOString() : null,
    skills: extractSkills(description, asList(j.jobIndustry)),
    romeCode: null,
    sectorHint: asList(j.jobIndustry).join(' '),
    metaSignals: meta,
    rawMeta: { geo: j.jobGeo, level: j.jobLevel },
    _geo: j.jobGeo,
  };
}

export default {
  id: 'jobicy',
  name: 'Jobicy',
  homepage: 'https://jobicy.com',
  description: 'Missions et postes 100 % à distance ouverts aux résidents français ou européens.',
  terms: 'API publique — attribution et lien direct vers l’annonce d’origine exigés.',
  requiresKey: false,
  isConfigured: () => true,

  async fetchOffers({ log = () => {} } = {}) {
    const data = await fetchJson('https://jobicy.com/api/v2/remote-jobs?count=100&geo=france');
    const jobs = (data.jobs || []).map(mapJob).filter((j) => j.url && remoteOpenToFrance(j._geo));
    log(`  • ${jobs.length} annonces à distance ouvertes à la France`);
    return jobs;
  },
};
