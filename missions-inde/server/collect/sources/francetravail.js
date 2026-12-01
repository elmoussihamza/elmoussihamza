/**
 * Source : France Travail — API officielle « Offres d'emploi v2 ».
 * Tous secteurs, toute la France, coordonnées GPS fournies.
 *
 * Accès gratuit : https://francetravail.io → créer une application,
 * l'abonner à « API Offres d'emploi v2 », puis renseigner
 * FRANCE_TRAVAIL_CLIENT_ID / FRANCE_TRAVAIL_CLIENT_SECRET dans .env.
 *
 * Stratégie de collecte (aucun scraping) :
 *  1. toutes les offres de type « Profession libérale » (typeContrat=LIB) ;
 *  2. les offres contenant des mots-clés de statut indépendant
 *     (auto-entrepreneur, freelance, indépendant, prestataire, SIRET…),
 *     quel que soit le contrat — le classifieur tranche ensuite.
 */
import { config } from '../../config.js';
import { httpFetch, fetchJson, sleep } from '../../http/fetch.js';
import { detectWorkMode, parseRate, parseDuration, extractSkills } from '../normalize.js';
import { departmentFromPostalCode, departmentInfo } from '../../geo/departements.js';

const TOKEN_URL = 'https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire';
const API = 'https://api.francetravail.io/partenaire/offresdemploi/v2';
const PAGE = 150; // maximum autorisé par l'API
const SALARIED_CONTRACTS = new Set(['CDI', 'CDD', 'MIS', 'SAI', 'DIN', 'DDI', 'TTI', 'CCE', 'CDS']);

let token = null;
let tokenExpiresAt = 0;

async function getToken() {
  if (token && Date.now() < tokenExpiresAt - 60_000) return token;
  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.franceTravail.clientId,
    client_secret: config.franceTravail.clientSecret,
    scope: 'api_offresdemploiv2 o2dsoffre',
  });
  const data = await fetchJson(TOKEN_URL, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    retries: 1,
  });
  token = data.access_token;
  tokenExpiresAt = Date.now() + (data.expires_in || 1400) * 1000;
  return token;
}

async function search(params) {
  const url = `${API}/offres/search?${new URLSearchParams(params)}`;
  const res = await httpFetch(url, { headers: { Authorization: `Bearer ${await getToken()}` } });
  if (res.status === 204) return { resultats: [], total: 0 };
  if (!res.ok && res.status !== 206) {
    throw new Error(`France Travail HTTP ${res.status} : ${(await res.text()).slice(0, 200)}`);
  }
  const total = Number((res.headers.get('content-range') || '').split('/')[1]) || 0;
  const data = await res.json();
  return { resultats: data.resultats || [], total };
}

function mapOffer(o) {
  const lieu = o.lieuTravail || {};
  const descriptionParts = [o.description];
  if (o.salaire?.commentaire) descriptionParts.push(`Rémunération : ${o.salaire.commentaire}`);
  if (o.salaire?.complement1) descriptionParts.push(o.salaire.complement1);
  const description = descriptionParts.filter(Boolean).join('\n\n');
  const cp = lieu.codePostal || null;
  // Libellé type « 69 - LYON 03 » → on retire le préfixe département.
  const dep = departmentFromPostalCode(cp) || (lieu.libelle || '').match(/^(\d{2,3}|2A|2B)\s*-/)?.[1] || null;
  const city = (lieu.libelle || '').replace(/^\s*(\d{2,3}|2A|2B)\s*-\s*/, '').trim() || null;
  const rate = parseRate(o.salaire?.libelle) || {};
  const rateFromText = rate.min ? rate : parseRate(description);
  const meta = [];
  if (o.typeContrat === 'LIB') meta.push({ label: 'Type de contrat (France Travail)', value: o.typeContratLibelle || 'Profession libérale', signal: 'explicit' });
  else if (SALARIED_CONTRACTS.has(o.typeContrat)) meta.push({ label: 'Type de contrat (France Travail)', value: o.typeContratLibelle || o.typeContrat, signal: 'contract' });
  else if (o.typeContrat) meta.push({ label: 'Type de contrat (France Travail)', value: o.typeContratLibelle || o.typeContrat, signal: 'weak' });

  const hasCoords = Number.isFinite(lieu.latitude) && Number.isFinite(lieu.longitude);
  const depInfo = departmentInfo(dep);
  return {
    source: 'francetravail',
    externalId: String(o.id),
    url: o.origineOffre?.urlOrigine || `https://candidat.francetravail.fr/offres/recherche/detail/${o.id}`,
    title: o.intitule,
    company: o.entreprise?.nom || null,
    description,
    contractLabel: [o.typeContratLibelle, o.dureeTravailLibelle].filter(Boolean).join(' · ') || null,
    locationLabel: lieu.libelle || null,
    city,
    postalCode: cp,
    department: dep,
    region: depInfo?.region || null,
    lat: hasCoords ? lieu.latitude : null,
    lon: hasCoords ? lieu.longitude : null,
    geoPrecision: hasCoords ? 'commune' : null,
    workMode: detectWorkMode(`${o.intitule}\n${description}`, { defaultMode: 'onsite' }),
    remoteScope: null,
    rate: rateFromText,
    duration: parseDuration(`${o.typeContratLibelle || ''} ${description}`),
    publishedAt: o.dateCreation || o.dateActualisation || null,
    expiresAt: null,
    skills: extractSkills(description, (o.competences || []).map((c) => c.libelle)),
    romeCode: o.romeCode || null,
    sectorHint: [o.appellationlibelle, o.romeLibelle, o.secteurActiviteLibelle].filter(Boolean).join(' '),
    metaSignals: meta,
    rawMeta: { romeCode: o.romeCode, typeContrat: o.typeContrat, natureContrat: o.natureContrat, experience: o.experienceLibelle, secteur: o.secteurActiviteLibelle, rome: o.romeLibelle, partenaires: (o.origineOffre?.partenaires || []).map((p) => p.nom) },
  };
}

export default {
  id: 'francetravail',
  name: 'France Travail',
  homepage: 'https://candidat.francetravail.fr',
  description: 'API officielle des offres France Travail (ex-Pôle emploi) : tous métiers, toute la France.',
  terms: 'API publique officielle (francetravail.io) — clé gratuite requise.',
  requiresKey: true,
  isConfigured: () => Boolean(config.franceTravail.clientId && config.franceTravail.clientSecret),

  async fetchOffers({ log = () => {}, maxPerQuery = 1050 } = {}) {
    const queries = [
      { label: 'Profession libérale', params: { typeContrat: 'LIB', publieeDepuis: 31 } },
      ...['auto-entrepreneur', 'micro-entrepreneur', 'auto entrepreneur', 'freelance', 'indépendant', 'prestataire', 'siret', 'sous-traitant'].map((k) => ({
        label: `mot-clé « ${k} »`,
        params: { motsCles: k, publieeDepuis: 31 },
      })),
    ];
    const byId = new Map();
    for (const q of queries) {
      let start = 0;
      let total = Infinity;
      while (start < Math.min(total, maxPerQuery)) {
        const end = Math.min(start + PAGE - 1, 3149);
        try {
          const { resultats, total: t } = await search({ ...q.params, sort: 1, range: `${start}-${end}` });
          total = t || resultats.length;
          for (const o of resultats) if (!byId.has(o.id)) byId.set(o.id, mapOffer(o));
          if (resultats.length < PAGE) break;
        } catch (err) {
          log(`  ⚠ ${q.label} : ${err.message}`);
          break;
        }
        start += PAGE;
        await sleep(350); // ~3 requêtes / seconde maximum
      }
      log(`  • ${q.label} : ${Number.isFinite(total) ? total : 0} offres (cumul unique : ${byId.size})`);
      await sleep(350);
    }
    return [...byId.values()];
  },

  /** Vérifie qu'une offre est toujours en ligne via l'API (204/404 = retirée). */
  async checkAlive(offer) {
    const res = await httpFetch(`${API}/offres/${encodeURIComponent(offer.external_id)}`, {
      headers: { Authorization: `Bearer ${await getToken()}` },
      retries: 1,
    });
    if (res.status === 200 || res.status === 206) return true;
    if (res.status === 204 || res.status === 404 || res.status === 410) return false;
    return null; // indéterminé (erreur temporaire)
  },
};
