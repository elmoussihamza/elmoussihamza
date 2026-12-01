/**
 * Géocodage des villes et codes postaux via les API publiques de l'État :
 *  - api-adresse.data.gouv.fr (Base Adresse Nationale)
 *  - geo.api.gouv.fr (découpage administratif) en secours
 * Résultats mis en cache dans SQLite pour ne pas solliciter inutilement ces services.
 */
import { getDb, nowIso } from '../db.js';
import { fetchJson } from '../http/fetch.js';
import { departmentFromPostalCode, departmentInfo } from './departements.js';

const CACHE_DAYS = 30;

function cacheGet(key) {
  const row = getDb().prepare('SELECT result, created_at FROM geocache WHERE query = ?').get(key);
  if (!row) return undefined;
  if (Date.now() - Date.parse(row.created_at) > CACHE_DAYS * 86400e3) return undefined;
  return JSON.parse(row.result);
}

function cacheSet(key, value) {
  getDb().prepare('INSERT OR REPLACE INTO geocache (query, result, created_at) VALUES (?, ?, ?)').run(key, JSON.stringify(value), nowIso());
}

function fromBanFeature(f) {
  const p = f.properties || {};
  const [lon, lat] = f.geometry?.coordinates || [];
  const ctx = String(p.context || '').split(',').map((s) => s.trim());
  const dep = ctx[0] || departmentFromPostalCode(p.postcode);
  return {
    label: p.postcode ? `${p.city || p.name} (${p.postcode})` : p.label,
    city: p.city || p.name,
    postalCode: p.postcode || null,
    department: dep || null,
    region: ctx[2] || departmentInfo(dep)?.region || null,
    lat,
    lon,
  };
}

/**
 * Recherche de communes pour l'autocomplétion (« Lyon », « 69003 », « Saint-Étienne »).
 * @returns {Promise<Array<{label,city,postalCode,department,region,lat,lon}>>}
 */
export async function searchCommunes(query, limit = 8) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  const key = `communes:${q.toLowerCase()}:${limit}`;
  const cached = cacheGet(key);
  if (cached) return cached;

  let results = [];
  try {
    const url = `https://api-adresse.data.gouv.fr/search/?q=${encodeURIComponent(q)}&type=municipality&autocomplete=1&limit=${limit}`;
    const data = await fetchJson(url, { timeoutMs: 8000, retries: 1 });
    results = (data.features || []).map(fromBanFeature);
  } catch {
    // Secours : geo.api.gouv.fr
    try {
      const isCp = /^\d{5}$/.test(q);
      const url = isCp
        ? `https://geo.api.gouv.fr/communes?codePostal=${q}&fields=nom,centre,codesPostaux,codeDepartement,region&limit=${limit}`
        : `https://geo.api.gouv.fr/communes?nom=${encodeURIComponent(q)}&fields=nom,centre,codesPostaux,codeDepartement,region&boost=population&limit=${limit}`;
      const data = await fetchJson(url, { timeoutMs: 8000, retries: 1 });
      results = data.map((c) => ({
        label: `${c.nom} (${isCp ? q : c.codesPostaux?.[0] || c.codeDepartement})`,
        city: c.nom,
        postalCode: isCp ? q : c.codesPostaux?.[0] || null,
        department: c.codeDepartement,
        region: c.region?.nom || departmentInfo(c.codeDepartement)?.region || null,
        lat: c.centre?.coordinates?.[1],
        lon: c.centre?.coordinates?.[0],
      }));
    } catch {
      results = [];
    }
  }
  results = results.filter((r) => Number.isFinite(r.lat) && Number.isFinite(r.lon));
  if (results.length) cacheSet(key, results);
  return results;
}

/** Géocode un libellé de lieu d'annonce (« Lyon 3e », « 33 - Bordeaux »). Retourne null si inconnu. */
export async function geocodePlace(label) {
  const q = String(label || '').replace(/^\s*\d{2,3}\s*[-–]\s*/, '').trim();
  if (q.length < 2) return null;
  const key = `place:${q.toLowerCase()}`;
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;
  const [first] = await searchCommunes(q, 1);
  const value = first || null;
  cacheSet(key, value);
  return value;
}

/** Coordonnées inverses (géolocalisation du navigateur → nom de commune). */
export async function reverseGeocode(lat, lon) {
  const key = `reverse:${lat.toFixed(3)},${lon.toFixed(3)}`;
  const cached = cacheGet(key);
  if (cached !== undefined) return cached;
  let value = null;
  try {
    const data = await fetchJson(`https://api-adresse.data.gouv.fr/reverse/?lon=${lon}&lat=${lat}&type=municipality`, { timeoutMs: 8000, retries: 1 });
    if (data.features?.[0]) value = fromBanFeature(data.features[0]);
  } catch {
    value = null;
  }
  if (value) cacheSet(key, value);
  return value;
}
