/**
 * Source : Himalayas — API publique de missions à distance.
 * On ne récupère que le type « Contractor » (prestation) ouvert aux résidents en France.
 */
import { fetchJson, sleep } from '../../http/fetch.js';
import { htmlToText, parseDuration, extractSkills } from '../normalize.js';

const PERIODS = { hourly: 'hour', daily: 'day', weekly: 'week', monthly: 'month', yearly: 'year', annually: 'year' };
const asList = (v) => (Array.isArray(v) ? v : v ? [v] : []);

function mapJob(j) {
  const description = htmlToText(j.description || j.excerpt || '');
  const restrictions = asList(j.locationRestrictions);
  const type = j.employmentType || '';
  const meta = [];
  if (/contract|freelance|temporary/i.test(type)) meta.push({ label: 'Type d’emploi (Himalayas)', value: type, signal: 'weak' });
  else if (/full|part|intern/i.test(type)) meta.push({ label: 'Type d’emploi (Himalayas)', value: `${type} (emploi salarié)`, signal: 'contract' });
  const min = j.minSalary ? Number(j.minSalary) : null;
  const max = j.maxSalary ? Number(j.maxSalary) : min;
  const pub = Number(j.pubDate);
  const exp = Number(j.expiryDate);
  return {
    source: 'himalayas',
    externalId: j.guid || j.applicationLink,
    url: j.applicationLink || j.guid,
    title: j.title,
    company: j.companyName || null,
    description,
    contractLabel: type || null,
    locationLabel: restrictions.length ? `Télétravail — ${restrictions.length > 4 ? `${restrictions.length} pays dont la France` : restrictions.join(', ')}` : 'Télétravail — monde entier',
    city: null, postalCode: null, department: null, region: null, lat: null, lon: null, geoPrecision: null,
    workMode: 'remote',
    remoteScope: restrictions.length === 1 && restrictions[0] === 'France' ? 'france' : restrictions.length ? 'europe' : 'monde',
    rate: min ? { min, max, period: PERIODS[String(j.salaryPeriod || '').toLowerCase()] || 'year', currency: j.currency || 'USD', label: null } : { min: null, max: null, period: null, currency: null, label: null },
    duration: parseDuration(description),
    publishedAt: pub ? new Date(pub * 1000).toISOString() : null,
    expiresAt: exp ? new Date(exp * 1000).toISOString() : null,
    skills: extractSkills(description, asList(j.categories).map((c) => c.replace(/-/g, ' ')).slice(0, 6)),
    romeCode: null,
    sectorHint: [...asList(j.parentCategories), ...asList(j.categories)].join(' '),
    metaSignals: meta,
    rawMeta: { seniority: j.seniority, restrictions: restrictions.slice(0, 50) },
    _restrictions: restrictions,
  };
}

export default {
  id: 'himalayas',
  name: 'Himalayas',
  homepage: 'https://himalayas.app',
  description: 'Missions « contractor » à distance accessibles depuis la France.',
  terms: 'API publique gratuite — lien direct vers l’annonce d’origine.',
  requiresKey: false,
  isConfigured: () => true,

  async fetchOffers({ log = () => {}, pages = 5 } = {}) {
    const out = [];
    for (let page = 1; page <= pages; page++) {
      const data = await fetchJson(`https://himalayas.app/jobs/api/search?country=France&employment_type=Contractor&page=${page}`);
      const jobs = (data.jobs || []).map(mapJob).filter((j) => j.url && (!j._restrictions.length || j._restrictions.includes('France')));
      out.push(...jobs);
      if (!data.jobs?.length) break;
      await sleep(500);
    }
    log(`  • ${out.length} missions contractor ouvertes à la France`);
    return out;
  },
};
