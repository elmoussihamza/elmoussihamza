/**
 * Routes de l'API REST (préfixe /api).
 * Toutes les réponses sont en JSON ; les erreurs ont la forme { error: "message" }.
 */
import { Router } from './http/router.js';
import { HttpError, readJsonBody, rateLimit, clientIp } from './http/util.js';
import { getDb, nowIso } from './db.js';
import { config } from './config.js';
import { searchOffers, getOfferById, parseSearchParams, RADII } from './search.js';
import { SECTORS } from './collect/normalize.js';
import { CATEGORY_LABELS } from './classifier/rules.js';
import { ALL_SOURCES } from './collect/sources/index.js';
import { REGIONS, DEPARTEMENTS } from './geo/departements.js';
import { searchCommunes, reverseGeocode } from './geo/geocoder.js';
import { haversineKm } from './geo/haversine.js';
import { runCollection, isCollecting } from './collect/runner.js';
import { checkLinks } from './collect/linkcheck.js';
import { analyzeAnnouncement, saveImport, PLATFORMS } from './imports.js';
import { currentUser, requireUser, hashPassword, verifyPassword, createSession, endSession, validateCredentials } from './auth.js';

export const api = new Router();
const db = () => getDb();

const sourceInfo = (id, rawMeta) => {
  if (id === 'import') {
    const meta = typeof rawMeta === 'string' ? JSON.parse(rawMeta || '{}') : rawMeta || {};
    return { id, name: `${meta.platformName || 'Autre site'} (ajoutée par vous)`, homepage: null, terms: 'Annonce importée par l’utilisateur, visible uniquement par lui.' };
  }
  const s = ALL_SOURCES.find((x) => x.id === id);
  return s ? { id: s.id, name: s.name, homepage: s.homepage, terms: s.terms } : { id, name: id };
};

function favoriteIds(user, ids) {
  if (!user || !ids.length) return new Set();
  const rows = db().prepare(`SELECT offer_id FROM favorites WHERE user_id = ? AND offer_id IN (${ids.map(() => '?').join(',')})`).all(user.id, ...ids);
  return new Set(rows.map((r) => r.offer_id));
}

// ───────────────────────────── Métadonnées ─────────────────────────────

api.get('/api/meta', () => {
  const d = db();
  const counts = Object.fromEntries(d.prepare("SELECT category, COUNT(*) n FROM offers WHERE status = 'active' AND duplicate_of IS NULL AND owner_user_id IS NULL GROUP BY category").all().map((r) => [r.category, r.n]));
  const lastRun = d.prepare('SELECT MAX(finished_at) AS t FROM collect_runs WHERE error IS NULL').get()?.t || null;
  return {
    appName: 'MissionsIndé',
    categories: CATEGORY_LABELS,
    sectors: SECTORS,
    radii: RADII,
    regions: REGIONS,
    departments: Object.entries(DEPARTEMENTS).map(([code, d2]) => ({ code, name: d2[0], region: d2[1] })),
    counts: { compatible: counts.compatible || 0, verify: counts.verify || 0, excluded: counts.excluded || 0 },
    lastCollectAt: lastRun,
    collecting: isCollecting(),
    llmEnabled: Boolean(config.llm.apiKey),
  };
});

api.get('/api/sources', () => {
  const d = db();
  return ALL_SOURCES.map((s) => {
    const last = d.prepare('SELECT * FROM collect_runs WHERE source = ? ORDER BY id DESC LIMIT 1').get(s.id);
    const lastOk = d.prepare('SELECT finished_at FROM collect_runs WHERE source = ? AND error IS NULL AND finished_at IS NOT NULL ORDER BY id DESC LIMIT 1').get(s.id);
    const stats = Object.fromEntries(d.prepare("SELECT category, COUNT(*) n FROM offers WHERE source = ? AND status = 'active' AND duplicate_of IS NULL GROUP BY category").all(s.id).map((r) => [r.category, r.n]));
    return {
      id: s.id,
      name: s.name,
      homepage: s.homepage,
      description: s.description,
      terms: s.terms,
      requiresKey: s.requiresKey,
      enabled: config.sources.includes(s.id),
      configured: s.isConfigured(),
      lastRun: last ? { startedAt: last.started_at, finishedAt: last.finished_at, fetched: last.fetched, inserted: last.inserted, error: last.error } : null,
      lastSuccessAt: lastOk?.finished_at || null,
      active: { compatible: stats.compatible || 0, verify: stats.verify || 0, excluded: stats.excluded || 0 },
    };
  });
});

// ───────────────────────────── Annonces ─────────────────────────────

api.get('/api/offers', ({ req, query }) => {
  const result = searchOffers(query);
  const favs = favoriteIds(currentUser(req), result.results.map((r) => r.id));
  result.results = result.results.map((r) => ({ ...r, source_info: sourceInfo(r.source), is_favorite: favs.has(r.id) }));
  return result;
});

api.get('/api/offers/:id', ({ req, params, query }) => {
  const offer = getOfferById(Number(params.id));
  const user = currentUser(req);
  // Une annonce importée n'est visible que par la personne qui l'a ajoutée.
  if (!offer || (offer.owner_user_id && offer.owner_user_id !== user?.id)) throw new HttpError(404, 'Annonce introuvable.');
  const lat = Number(query.lat);
  const lon = Number(query.lon);
  const distance = Number.isFinite(lat) && Number.isFinite(lon) && offer.lat !== null && offer.work_mode !== 'remote' ? Math.round(haversineKm(lat, lon, offer.lat, offer.lon) * 10) / 10 : null;
  // Autres publications de la même annonce (doublons détectés sur d'autres sources)
  const twins = db().prepare('SELECT id, source, url FROM offers WHERE (duplicate_of = ? OR id = ?) AND id != ?').all(offer.id, offer.duplicate_of ?? -1, offer.id).map((t) => ({ ...t, source_info: sourceInfo(t.source) }));
  const fav = user ? db().prepare('SELECT note, status FROM favorites WHERE user_id = ? AND offer_id = ?').get(user.id, offer.id) : null;
  return { ...offer, distance_km: distance, is_import: Boolean(offer.owner_user_id), source_info: sourceInfo(offer.source, offer.raw_meta), duplicates: twins, is_favorite: Boolean(fav), favorite: fav || null };
});

// ───────────────────────────── Géographie ─────────────────────────────

api.get('/api/geo/communes', async ({ req, query }) => {
  rateLimit(`geo:${clientIp(req)}`, { max: 120, windowMs: 60_000 });
  return searchCommunes(String(query.q || '').slice(0, 80));
});

api.get('/api/geo/reverse', async ({ req, query }) => {
  rateLimit(`geo:${clientIp(req)}`, { max: 120, windowMs: 60_000 });
  const lat = Number(query.lat);
  const lon = Number(query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new HttpError(400, 'Coordonnées invalides.');
  // Les coordonnées ne sont ni journalisées ni enregistrées (RGPD).
  return (await reverseGeocode(lat, lon)) || { label: 'Ma position', lat, lon };
});

// ───────────────────────────── Comptes ─────────────────────────────

api.post('/api/auth/register', async ({ req, res, body }) => {
  rateLimit(`register:${clientIp(req)}`, { max: 10, windowMs: 3600_000 });
  if (body.consent !== true) throw new HttpError(400, 'Vous devez accepter la politique de confidentialité.');
  const email = validateCredentials(body.email, body.password);
  if (db().prepare('SELECT 1 FROM users WHERE email = ?').get(email)) throw new HttpError(409, 'Un compte existe déjà avec cette adresse.');
  const hash = await hashPassword(body.password);
  const info = db().prepare('INSERT INTO users (email, password_hash, display_name, created_at) VALUES (?, ?, ?, ?)').run(email, hash, String(body.displayName || '').slice(0, 60) || null, nowIso());
  createSession(res, Number(info.lastInsertRowid));
  return { ok: true };
});

api.post('/api/auth/login', async ({ req, res, body }) => {
  rateLimit(`login:${clientIp(req)}`, { max: 10, windowMs: 15 * 60_000 });
  const email = String(body.email || '').trim().toLowerCase();
  const user = db().prepare('SELECT id, password_hash FROM users WHERE email = ?').get(email);
  // Message identique dans les deux cas pour ne pas révéler l'existence d'un compte.
  if (!user || !(await verifyPassword(String(body.password || ''), user.password_hash))) throw new HttpError(401, 'E-mail ou mot de passe incorrect.');
  createSession(res, user.id);
  return { ok: true };
});

api.post('/api/auth/logout', ({ req, res }) => {
  endSession(req, res);
  return { ok: true };
});

api.get('/api/me', ({ req }) => ({ user: currentUser(req) }));

api.patch('/api/me', ({ req, body }) => {
  const user = requireUser(req);
  const fields = {};
  if ('displayName' in body) fields.display_name = String(body.displayName || '').slice(0, 60) || null;
  if ('home' in body) {
    const h = body.home;
    if (h === null) Object.assign(fields, { home_label: null, home_lat: null, home_lon: null });
    else if (Number.isFinite(h?.lat) && Number.isFinite(h?.lon)) Object.assign(fields, { home_label: String(h.label || '').slice(0, 120), home_lat: h.lat, home_lon: h.lon });
    else throw new HttpError(400, 'Lieu invalide.');
  }
  const keys = Object.keys(fields);
  if (keys.length) db().prepare(`UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(...keys.map((k) => fields[k]), user.id);
  return { user: currentUser(req) };
});

/** RGPD — droit d'accès / portabilité : export de toutes les données du compte. */
api.get('/api/me/export', ({ req, res }) => {
  const user = requireUser(req);
  const d = db();
  const data = {
    exportedAt: nowIso(),
    account: user,
    favorites: d.prepare('SELECT f.*, o.title, o.url FROM favorites f JOIN offers o ON o.id = f.offer_id WHERE f.user_id = ?').all(user.id),
    alerts: d.prepare('SELECT * FROM alerts WHERE user_id = ?').all(user.id).map((a) => ({ ...a, params: JSON.parse(a.params) })),
    notifications: d.prepare('SELECT * FROM notifications WHERE user_id = ?').all(user.id),
    importedAnnouncements: d.prepare('SELECT id, title, company, url, location_label, description, category, first_seen_at FROM offers WHERE owner_user_id = ?').all(user.id),
  };
  res.setHeader('Content-Disposition', 'attachment; filename="missionsinde-mes-donnees.json"');
  return data;
});

/** RGPD — droit à l'effacement : suppression définitive du compte et de toutes ses données. */
api.del('/api/me', async ({ req, res, body }) => {
  const user = requireUser(req);
  const row = db().prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id);
  if (!(await verifyPassword(String(body.password || ''), row.password_hash))) throw new HttpError(401, 'Mot de passe incorrect.');
  endSession(req, res);
  db().prepare('DELETE FROM users WHERE id = ?').run(user.id); // cascade : sessions, favoris, alertes, notifications
  return { ok: true };
});

// ───────────────────────────── Favoris ─────────────────────────────

const FAV_STATUSES = ['saved', 'applied', 'interview', 'won', 'lost'];

api.get('/api/favorites', ({ req }) => {
  const user = requireUser(req);
  const rows = db().prepare(`SELECT f.note, f.status AS fav_status, f.created_at AS saved_at, o.id, o.title, o.company, o.url, o.source, o.category,
                                    o.location_label, o.work_mode, o.rate_label, o.daily_rate_min, o.daily_rate_max, o.published_at, o.status, o.lat, o.lon, o.raw_meta, o.owner_user_id
                             FROM favorites f JOIN offers o ON o.id = f.offer_id WHERE f.user_id = ? ORDER BY f.created_at DESC`).all(user.id);
  return rows.map(({ raw_meta: rawMeta, ...r }) => ({ ...r, is_import: Boolean(r.owner_user_id), source_info: sourceInfo(r.source, rawMeta) }));
});

api.put('/api/favorites/:id', ({ req, params, body }) => {
  const user = requireUser(req);
  const offerId = Number(params.id);
  const target = db().prepare('SELECT owner_user_id FROM offers WHERE id = ?').get(offerId);
  if (!target || (target.owner_user_id && target.owner_user_id !== user.id)) throw new HttpError(404, 'Annonce introuvable.');
  const status = FAV_STATUSES.includes(body.status) ? body.status : 'saved';
  const note = body.note === undefined ? null : String(body.note).slice(0, 2000);
  db().prepare(`INSERT INTO favorites (user_id, offer_id, note, status, created_at) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (user_id, offer_id) DO UPDATE SET status = excluded.status, note = COALESCE(excluded.note, favorites.note)`).run(user.id, offerId, note, status, nowIso());
  return { ok: true };
});

api.del('/api/favorites/:id', ({ req, params }) => {
  const user = requireUser(req);
  db().prepare('DELETE FROM favorites WHERE user_id = ? AND offer_id = ?').run(user.id, Number(params.id));
  // Retirer une annonce importée de ses favoris la supprime (elle n'existe que pour cet utilisateur).
  db().prepare('DELETE FROM offers WHERE id = ? AND owner_user_id = ?').run(Number(params.id), user.id);
  return { ok: true };
});

// ───────────────────────────── Alertes ─────────────────────────────

/** Ne conserve que les filtres utiles d'une recherche (pas la pagination). */
function cleanAlertParams(raw) {
  const f = parseSearchParams(raw || {});
  const out = { category: f.categories.join(',') };
  if (f.q) out.q = f.q;
  if (f.sectors.length) out.sector = f.sectors.join(',');
  if (f.workModes.length) out.workMode = f.workModes.join(',');
  if (f.sources.length) out.source = f.sources.join(',');
  if (f.region) out.region = f.region;
  if (f.department) out.department = f.department;
  if (f.lat !== null) Object.assign(out, { lat: f.lat, lon: f.lon, radius: f.radius, includeRemote: f.includeRemote, locationLabel: f.locationLabel });
  if (f.minDailyRate !== null) out.minDailyRate = f.minDailyRate;
  if (f.duration.length) out.duration = f.duration.join(',');
  if (f.skills) out.skills = f.skills;
  return out;
}

api.get('/api/alerts', ({ req }) => {
  const user = requireUser(req);
  return db().prepare(`SELECT a.*, (SELECT COUNT(*) FROM notifications n WHERE n.alert_id = a.id) AS total_found,
                              (SELECT COUNT(*) FROM notifications n WHERE n.alert_id = a.id AND n.read_at IS NULL) AS unread
                       FROM alerts a WHERE a.user_id = ? ORDER BY a.created_at DESC`).all(user.id).map((a) => ({ ...a, params: JSON.parse(a.params), active: Boolean(a.active) }));
});

api.post('/api/alerts', ({ req, body }) => {
  const user = requireUser(req);
  const count = db().prepare('SELECT COUNT(*) n FROM alerts WHERE user_id = ?').get(user.id).n;
  if (count >= 20) throw new HttpError(400, 'Limite de 20 alertes atteinte.');
  const name = String(body.name || '').trim().slice(0, 80) || 'Ma recherche';
  const now = nowIso();
  const info = db().prepare('INSERT INTO alerts (user_id, name, params, active, created_at, last_run_at) VALUES (?, ?, ?, 1, ?, ?)').run(user.id, name, JSON.stringify(cleanAlertParams(body.params)), now, now);
  return { id: Number(info.lastInsertRowid) };
});

api.patch('/api/alerts/:id', ({ req, params, body }) => {
  const user = requireUser(req);
  const alert = db().prepare('SELECT id FROM alerts WHERE id = ? AND user_id = ?').get(Number(params.id), user.id);
  if (!alert) throw new HttpError(404, 'Alerte introuvable.');
  if ('active' in body) db().prepare('UPDATE alerts SET active = ? WHERE id = ?').run(body.active ? 1 : 0, alert.id);
  if ('name' in body) db().prepare('UPDATE alerts SET name = ? WHERE id = ?').run(String(body.name).slice(0, 80), alert.id);
  return { ok: true };
});

api.del('/api/alerts/:id', ({ req, params }) => {
  const user = requireUser(req);
  db().prepare('DELETE FROM alerts WHERE id = ? AND user_id = ?').run(Number(params.id), user.id);
  return { ok: true };
});

// ───────────────────────────── Notifications ─────────────────────────────

api.get('/api/notifications', ({ req, query }) => {
  const user = requireUser(req);
  const onlyUnread = query.unread === '1';
  return db().prepare(`SELECT n.id, n.created_at, n.read_at, n.alert_id, a.name AS alert_name, o.id AS offer_id, o.title, o.company, o.category, o.location_label, o.work_mode, o.source
                       FROM notifications n JOIN offers o ON o.id = n.offer_id LEFT JOIN alerts a ON a.id = n.alert_id
                       WHERE n.user_id = ? ${onlyUnread ? 'AND n.read_at IS NULL' : ''} ORDER BY n.created_at DESC, n.id DESC LIMIT 200`).all(user.id);
});

api.post('/api/notifications/read', ({ req, body }) => {
  const user = requireUser(req);
  const ids = Array.isArray(body.ids) ? body.ids.map(Number).filter(Number.isInteger) : [];
  if (body.all) db().prepare('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL').run(nowIso(), user.id);
  else if (ids.length) db().prepare(`UPDATE notifications SET read_at = ? WHERE user_id = ? AND id IN (${ids.map(() => '?').join(',')})`).run(nowIso(), user.id, ...ids);
  return { ok: true };
});

// ───────────────────────────── Analyser une annonce ─────────────────────────────

api.get('/api/analyze/platforms', () => PLATFORMS);

/** Classe un texte d'annonce collé par l'utilisateur (rien n'est enregistré). */
api.post('/api/analyze', async ({ req, body }) => {
  rateLimit(`analyze:${clientIp(req)}`, { max: 60, windowMs: 60_000 });
  return analyzeAnnouncement(body, { lat: Number(body.lat), lon: Number(body.lon) });
});

/** Enregistre l'annonce analysée dans les favoris de l'utilisateur (annonce privée). */
api.post('/api/imports', async ({ req, body }) => {
  const user = requireUser(req);
  rateLimit(`import:${user.id}`, { max: 60, windowMs: 3600_000 });
  return saveImport(user, body);
});

// ───────────────────────────── Tableau de bord ─────────────────────────────

api.get('/api/dashboard', ({ req }) => {
  const user = requireUser(req);
  const d = db();
  const favStats = Object.fromEntries(d.prepare('SELECT status, COUNT(*) n FROM favorites WHERE user_id = ? GROUP BY status').all(user.id).map((r) => [r.status, r.n]));
  const unread = d.prepare('SELECT COUNT(*) n FROM notifications WHERE user_id = ? AND read_at IS NULL').get(user.id).n;
  const alerts = d.prepare('SELECT COUNT(*) n, SUM(active) a FROM alerts WHERE user_id = ?').get(user.id);
  const expiredFavs = d.prepare("SELECT COUNT(*) n FROM favorites f JOIN offers o ON o.id = f.offer_id WHERE f.user_id = ? AND o.status != 'active'").get(user.id).n;
  let nearby = null;
  if (user.home_lat !== null && user.home_lat !== undefined) {
    const r = searchOffers({ lat: user.home_lat, lon: user.home_lon, radius: 25, includeRemote: 'false', category: 'compatible,verify', pageSize: 1 }, { withMap: false });
    const remote = searchOffers({ workMode: 'remote', category: 'compatible', pageSize: 1 }, { withMap: false, withFacets: false });
    nearby = { label: user.home_label, radius: 25, compatible: r.facets.categories.compatible, verify: r.facets.categories.verify, remoteCompatible: remote.total };
  }
  const newThisWeek = d.prepare("SELECT COUNT(*) n FROM offers WHERE status = 'active' AND duplicate_of IS NULL AND owner_user_id IS NULL AND category = 'compatible' AND first_seen_at > ?").get(new Date(Date.now() - 7 * 86400e3).toISOString()).n;
  return { favorites: favStats, unread, alerts: { total: alerts.n, active: alerts.a || 0 }, expiredFavorites: expiredFavs, nearby, newCompatibleThisWeek: newThisWeek };
});

// ───────────────────────────── Administration ─────────────────────────────

/** Collecte manuelle : uniquement depuis la machine locale ou avec ADMIN_TOKEN. */
function requireAdmin(req) {
  const ip = clientIp(req);
  const local = ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  const token = process.env.ADMIN_TOKEN;
  if (local && !config.isProduction) return;
  if (token && req.headers['x-admin-token'] === token) return;
  throw new HttpError(403, 'Action réservée à l’administrateur.');
}

api.post('/api/admin/collect', ({ req }) => {
  requireAdmin(req);
  if (isCollecting()) return { started: false, message: 'Une collecte est déjà en cours.' };
  runCollection({ log: (m) => console.log(`[collecte] ${m}`) }).catch((e) => console.error(e));
  return { started: true };
});

api.post('/api/admin/check-links', ({ req }) => {
  requireAdmin(req);
  checkLinks({ log: (m) => console.log(`[liens] ${m}`) }).catch((e) => console.error(e));
  return { started: true };
});
