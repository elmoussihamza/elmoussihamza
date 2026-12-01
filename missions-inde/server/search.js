/**
 * Moteur de recherche des missions.
 *
 * Étapes :
 *  1. SQL : filtres simples + recherche plein texte (FTS5) + pré-filtre géographique
 *     par rectangle englobant (utilise l'index lat/lon) → liste légère de candidats ;
 *  2. JavaScript : distance exacte (haversine), filtrage par rayon, tri, facettes ;
 *  3. SQL : chargement complet des seules annonces de la page demandée.
 * Ce découpage reste très rapide jusqu'à plusieurs centaines de milliers d'annonces.
 */
import { getDb } from './db.js';
import { haversineKm, boundingBox } from './geo/haversine.js';

export const RADII = [5, 10, 25, 50, 100];
const CATEGORIES = ['compatible', 'verify', 'excluded'];
const WORK_MODES = ['onsite', 'hybrid', 'remote', 'unknown'];

const csv = (v) => (Array.isArray(v) ? v : String(v ?? '').split(',')).map((s) => String(s).trim()).filter(Boolean);
const numOrNull = (v) => (v === undefined || v === null || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const boolParam = (v, def) => (v === undefined || v === '' ? def : ['1', 'true', 'oui', 'on'].includes(String(v).toLowerCase()));

/** Valide et normalise les paramètres reçus (query string ou alerte enregistrée). */
export function parseSearchParams(p = {}) {
  const lat = numOrNull(p.lat);
  const lon = numOrNull(p.lon);
  const hasGeo = lat !== null && lon !== null && Math.abs(lat) <= 90 && Math.abs(lon) <= 180;
  const radius = numOrNull(p.radius);
  return {
    q: String(p.q || '').slice(0, 200).trim(),
    categories: csv(p.category).filter((c) => CATEGORIES.includes(c)).length ? csv(p.category).filter((c) => CATEGORIES.includes(c)) : ['compatible', 'verify'],
    sectors: csv(p.sector),
    workModes: csv(p.workMode).filter((m) => WORK_MODES.includes(m)),
    sources: csv(p.source),
    region: String(p.region || '').trim() || null,
    department: String(p.department || '').trim() || null,
    lat: hasGeo ? lat : null,
    lon: hasGeo ? lon : null,
    locationLabel: String(p.locationLabel || '').slice(0, 120) || null,
    radius: hasGeo ? Math.min(Math.max(radius ?? 25, 1), 300) : null,
    includeRemote: boolParam(p.includeRemote, true),
    minDailyRate: numOrNull(p.minDailyRate),
    duration: csv(p.duration).filter((d) => ['court', 'moyen', 'long', 'inconnu'].includes(d)),
    publishedWithin: numOrNull(p.publishedWithin),
    skills: String(p.skills || '').slice(0, 120).trim(),
    firstSeenAfter: p.firstSeenAfter || null,
    sort: ['date', 'distance', 'pertinence', 'remuneration'].includes(p.sort) ? p.sort : hasGeo ? 'distance' : 'date',
    page: Math.max(1, Math.floor(numOrNull(p.page) ?? 1)),
    pageSize: Math.min(100, Math.max(1, Math.floor(numOrNull(p.pageSize) ?? 20))),
    ids: csv(p.ids).map(Number).filter(Number.isInteger),
  };
}

/** Transforme la saisie utilisateur en requête FTS5 sûre (chaque mot entre guillemets, préfixe). */
export function toFtsQuery(input) {
  const words = String(input || '')
    .normalize('NFC')
    .split(/[^\p{L}\p{N}+#.]+/u)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w.length >= 2)
    .slice(0, 10);
  return words.map((w) => `"${w.replace(/"/g, '')}"*`).join(' AND ');
}

function buildWhere(f, { skipCategory = false } = {}) {
  // Les annonces importées par un utilisateur sont privées : jamais dans la recherche publique.
  const where = ["o.status = 'active'", 'o.duplicate_of IS NULL', 'o.owner_user_id IS NULL'];
  const args = [];
  const push = (clause, ...values) => { where.push(clause); args.push(...values); };
  const inList = (col, values) => push(`${col} IN (${values.map(() => '?').join(',')})`, ...values);

  if (!skipCategory) inList('o.category', f.categories);
  if (f.sectors.length) inList('o.sector', f.sectors);
  if (f.sources.length) inList('o.source', f.sources);
  if (f.ids.length) inList('o.id', f.ids);
  if (f.region) push('(o.region = ? OR o.work_mode = \'remote\')', f.region);
  if (f.department) push('(o.department = ? OR o.work_mode = \'remote\')', f.department);
  if (f.minDailyRate !== null) push('o.daily_rate_max >= ? AND (o.rate_currency = \'EUR\' OR o.rate_currency IS NULL)', f.minDailyRate);
  if (f.publishedWithin) push("COALESCE(o.published_at, o.first_seen_at) >= ?", new Date(Date.now() - f.publishedWithin * 86400e3).toISOString());
  if (f.firstSeenAfter) push('o.first_seen_at > ?', f.firstSeenAfter);
  if (f.duration.length) {
    const parts = [];
    if (f.duration.includes('court')) parts.push('(o.duration_days IS NOT NULL AND o.duration_days <= 30)');
    if (f.duration.includes('moyen')) parts.push('(o.duration_days > 30 AND o.duration_days <= 180)');
    if (f.duration.includes('long')) parts.push('(o.duration_days > 180)');
    if (f.duration.includes('inconnu')) parts.push('(o.duration_days IS NULL)');
    where.push(`(${parts.join(' OR ')})`);
  }

  // Géographie : missions dans le rectangle englobant + (option) missions 100 % à distance, partout en France.
  const remoteAllowed = !f.workModes.length || f.workModes.includes('remote');
  if (f.lat !== null) {
    const b = boundingBox(f.lat, f.lon, f.radius);
    const geoClause = `(o.lat BETWEEN ? AND ? AND o.lon BETWEEN ? AND ? AND o.work_mode != 'remote')`;
    if (f.includeRemote && remoteAllowed) {
      push(`(${geoClause} OR o.work_mode = 'remote')`, b.minLat, b.maxLat, b.minLon, b.maxLon);
    } else {
      push(geoClause, b.minLat, b.maxLat, b.minLon, b.maxLon);
    }
  }
  if (f.workModes.length) inList('o.work_mode', f.workModes);

  let join = '';
  const fts = [f.q, f.skills].map(toFtsQuery).filter(Boolean).join(' AND ');
  if (fts) {
    join = 'JOIN offers_fts ON offers_fts.rowid = o.id';
    push('offers_fts MATCH ?', fts);
  }
  return { join, where: where.join(' AND '), args, hasFts: Boolean(fts) };
}

const LIST_COLUMNS = `o.id, o.source, o.url, o.title, o.company, substr(o.description, 1, 400) AS excerpt, o.sector, o.skills,
  o.contract_label, o.location_label, o.city, o.postal_code, o.department, o.region, o.lat, o.lon, o.geo_precision,
  o.work_mode, o.remote_scope, o.rate_label, o.rate_min, o.rate_max, o.rate_period, o.rate_currency, o.daily_rate_min, o.daily_rate_max,
  o.duration_label, o.duration_days, o.published_at, o.first_seen_at, o.last_checked_at, o.category, o.confidence, o.justification, o.classifier`;

export function rowToOffer(row) {
  if (!row) return null;
  const out = { ...row };
  for (const k of ['skills', 'evidence']) if (typeof out[k] === 'string') out[k] = JSON.parse(out[k] || '[]');
  if (typeof out.raw_meta === 'string') out.raw_meta = JSON.parse(out.raw_meta || 'null');
  return out;
}

/**
 * Recherche principale.
 * @returns {{total, page, pageSize, results, facets, mapPoints, filters}}
 */
export function searchOffers(params, { withMap = true, withFacets = true } = {}) {
  const db = getDb();
  const f = parseSearchParams(params);
  const { join, where, args, hasFts } = buildWhere(f);

  const rankCol = hasFts ? 'bm25(offers_fts, 10.0, 3.0, 1.0, 4.0, 2.0)' : '0';
  const candidates = db
    .prepare(`SELECT o.id, o.lat, o.lon, o.work_mode, o.category, o.sector, o.title, o.daily_rate_max,
                     COALESCE(o.published_at, o.first_seen_at) AS pub, ${rankCol} AS rank
              FROM offers o ${join} WHERE ${where} LIMIT 20000`)
    .all(...args);

  // Distance exacte + filtrage par rayon.
  const rows = [];
  for (const c of candidates) {
    let distance = null;
    if (f.lat !== null && c.lat !== null && c.work_mode !== 'remote') {
      distance = haversineKm(f.lat, f.lon, c.lat, c.lon);
      if (distance > f.radius) continue;
    }
    rows.push({ ...c, distance });
  }

  const byDate = (a, b) => (b.pub || '').localeCompare(a.pub || '');
  const sorters = {
    date: byDate,
    distance: (a, b) => (a.distance ?? Infinity) - (b.distance ?? Infinity) || byDate(a, b),
    pertinence: (a, b) => a.rank - b.rank || byDate(a, b),
    remuneration: (a, b) => (b.daily_rate_max ?? -1) - (a.daily_rate_max ?? -1) || byDate(a, b),
  };
  // En cas d'égalité stricte, les offres « auto-entrepreneur accepté » passent devant.
  rows.sort((a, b) => sorters[f.sort](a, b) || (a.category === 'compatible' ? -1 : 0) - (b.category === 'compatible' ? -1 : 0));

  const total = rows.length;
  const pageRows = rows.slice((f.page - 1) * f.pageSize, f.page * f.pageSize);
  let results = [];
  if (pageRows.length) {
    const ids = pageRows.map((r) => r.id);
    const full = db.prepare(`SELECT ${LIST_COLUMNS} FROM offers o WHERE o.id IN (${ids.map(() => '?').join(',')})`).all(...ids);
    const byId = new Map(full.map((r) => [r.id, rowToOffer(r)]));
    results = pageRows.map((r) => ({ ...byId.get(r.id), distance_km: r.distance === null ? null : Math.round(r.distance * 10) / 10 }));
  }

  let facets = null;
  if (withFacets) {
    // Les compteurs par catégorie ignorent le filtre de catégorie (pour afficher « 12 non compatibles »).
    const cat = buildWhere(f, { skipCategory: true });
    const catRows = db.prepare(`SELECT o.category, o.lat, o.lon, o.work_mode FROM offers o ${cat.join} WHERE ${cat.where} LIMIT 50000`).all(...cat.args);
    const categories = { compatible: 0, verify: 0, excluded: 0 };
    for (const r of catRows) {
      if (f.lat !== null && r.lat !== null && r.work_mode !== 'remote' && haversineKm(f.lat, f.lon, r.lat, r.lon) > f.radius) continue;
      categories[r.category]++;
    }
    const workModes = {};
    const sectors = {};
    for (const r of rows) {
      workModes[r.work_mode] = (workModes[r.work_mode] || 0) + 1;
      sectors[r.sector] = (sectors[r.sector] || 0) + 1;
    }
    facets = { categories, workModes, sectors };
  }

  const mapPoints = withMap
    ? rows.filter((r) => r.lat !== null && r.work_mode !== 'remote').slice(0, 1500)
        .map((r) => ({ id: r.id, lat: r.lat, lon: r.lon, title: r.title, category: r.category, distance_km: r.distance === null ? null : Math.round(r.distance * 10) / 10 }))
    : [];

  return { total, page: f.page, pageSize: f.pageSize, results, facets, mapPoints, remoteCount: rows.filter((r) => r.work_mode === 'remote').length, filters: f };
}

export function getOfferById(id) {
  const row = getDb().prepare('SELECT * FROM offers WHERE id = ?').get(id);
  return rowToOffer(row);
}
