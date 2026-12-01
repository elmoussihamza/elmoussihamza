/**
 * Source : BOAMP — Bulletin officiel des annonces des marchés publics (DILA).
 * Données ouvertes (Licence Ouverte Etalab), API Opendatasoft sans clé.
 *
 * On collecte les avis de marché en « procédure adaptée » (MAPA : petits marchés,
 * accessibles aux micro-entreprises) de services et de travaux, encore ouverts.
 * Un marché public est par nature une prestation confiée à une entreprise, mais
 * les capacités exigées (assurances, chiffre d'affaires…) doivent être vérifiées
 * dans le dossier de consultation : ces avis sont donc classés « à vérifier »
 * sauf mention explicite des micro-entreprises.
 */
import { fetchJson, sleep } from '../../http/fetch.js';
import { departmentInfo } from '../../geo/departements.js';
import { detectWorkMode, parseDuration } from '../normalize.js';

const API = 'https://boamp-datadila.opendatasoft.com/api/explore/v2.1/catalog/datasets/boamp/records';
const FIELDS = 'idweb,objet,dateparution,datelimitereponse,nomacheteur,type_marche,descripteur_libelle,code_departement,code_departement_prestation,nature_libelle,url_avis,marche_public_simplifie,procedure_libelle,famille_libelle';

const arr = (v) => (Array.isArray(v) ? v : v ? [v] : []);

function mapRecord(r) {
  const types = arr(r.type_marche);
  const descripteurs = arr(r.descripteur_libelle);
  const dep = arr(r.code_departement_prestation)[0] || arr(r.code_departement)[0] || null;
  const info = departmentInfo(dep);
  const limite = r.datelimitereponse ? new Date(r.datelimitereponse).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Paris' }) : null;
  const description = [
    `${r.nature_libelle || 'Avis de marché'} public — ${r.procedure_libelle || 'Procédure adaptée'} (MAPA).`,
    `Objet : ${r.objet}`,
    `Acheteur public : ${r.nomacheteur || 'non précisé'}.`,
    types.length ? `Type de marché : ${types.map((t) => t.toLowerCase()).join(', ')}.` : '',
    descripteurs.length ? `Catégories : ${descripteurs.join(', ')}.` : '',
    r.marche_public_simplifie ? `Marché public simplifié (MPS) : ${/^(1|oui|true)$/i.test(String(r.marche_public_simplifie)) ? 'oui' : r.marche_public_simplifie}.` : '',
    limite ? `Date limite de réponse : ${limite}.` : '',
    'Consultez l’avis complet et le dossier de consultation (DCE) sur le BOAMP pour connaître les capacités exigées.',
  ].filter(Boolean).join('\n');
  return {
    source: 'boamp',
    externalId: r.idweb,
    url: r.url_avis || `https://www.boamp.fr/pages/avis/?q=idweb:${r.idweb}`,
    title: r.objet?.length > 160 ? `${r.objet.slice(0, 157)}…` : r.objet,
    company: r.nomacheteur || null,
    description,
    contractLabel: `Marché public · ${types.map((t) => t.charAt(0) + t.slice(1).toLowerCase()).join(', ') || 'MAPA'}`,
    locationLabel: info ? `${dep} - ${info.name}` : dep,
    city: null,
    postalCode: null,
    department: dep,
    region: info?.region || null,
    lat: info?.lat ?? null,
    lon: info?.lon ?? null,
    geoPrecision: info ? 'departement' : null,
    workMode: types.includes('TRAVAUX') ? 'onsite' : detectWorkMode(r.objet, { defaultMode: 'unknown' }),
    remoteScope: null,
    rate: { min: null, max: null, period: null, currency: null, label: 'Prix proposé par le candidat (marché public)' },
    duration: parseDuration(r.objet),
    publishedAt: r.dateparution ? new Date(r.dateparution).toISOString() : null,
    expiresAt: r.datelimitereponse || null,
    skills: descripteurs.slice(0, 8),
    romeCode: null,
    sectorHint: descripteurs.join(' '),
    metaSignals: [{ label: 'Nature de l’annonce (BOAMP)', value: 'Avis de marché public — prestation confiée à une entreprise', signal: 'weak' }],
    rawMeta: { types, famille: r.famille_libelle },
  };
}

export default {
  id: 'boamp',
  name: 'BOAMP (marchés publics)',
  homepage: 'https://www.boamp.fr',
  description: 'Petits marchés publics (procédure adaptée) de services et de travaux, ouverts aux entreprises dont les micro-entreprises.',
  terms: 'Données ouvertes de la DILA — Licence Ouverte / Open Licence Etalab.',
  requiresKey: false,
  isConfigured: () => true,

  async fetchOffers({ log = () => {}, max = 800 } = {}) {
    const where = "procedure_libelle='Procédure Adaptée' AND datelimitereponse>now() AND (type_marche='SERVICES' OR type_marche='TRAVAUX')";
    const out = [];
    for (let offset = 0; offset < max; offset += 100) {
      const params = new URLSearchParams({ select: FIELDS, where, order_by: 'dateparution desc', limit: '100', offset: String(offset) });
      const data = await fetchJson(`${API}?${params}`, { timeoutMs: 40000, retries: 3 });
      for (const r of data.results || []) if (r.idweb && r.objet) out.push(mapRecord(r));
      if (!data.results || data.results.length < 100 || offset + 100 >= data.total_count) break;
      await sleep(400);
    }
    log(`  • ${out.length} avis de marchés ouverts`);
    return out;
  },
};
