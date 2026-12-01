/**
 * « Analyser une annonce » : l'utilisateur colle le texte d'une annonce trouvée
 * ailleurs (LinkedIn, Indeed, Leboncoin…). Aucun site n'est interrogé par le serveur :
 * c'est l'utilisateur qui apporte le contenu, ce qui respecte les conditions de ces sites.
 *
 * - analyzeAnnouncement() : classification immédiate, rien n'est enregistré.
 * - saveImport() : enregistre l'annonce comme annonce PRIVÉE de l'utilisateur
 *   (jamais visible dans la recherche publique) et l'ajoute à ses favoris.
 */
import crypto from 'node:crypto';
import { getDb, nowIso, transaction } from './db.js';
import { HttpError } from './http/util.js';
import { prepareOffer } from './collect/runner.js';
import { detectWorkMode, parseRate, parseDuration, extractSkills, htmlToText } from './collect/normalize.js';
import { geocodePlace } from './geo/geocoder.js';
import { haversineKm } from './geo/haversine.js';

export const PLATFORMS = {
  linkedin: 'LinkedIn',
  indeed: 'Indeed',
  leboncoin: 'Leboncoin',
  malt: 'Malt',
  welcometothejungle: 'Welcome to the Jungle',
  hellowork: 'HelloWork',
  autre: 'Autre site',
};

/** Devine la plateforme à partir du lien. */
export function platformFromUrl(url) {
  const host = (() => { try { return new URL(url).hostname; } catch { return ''; } })();
  if (/linkedin\./.test(host)) return 'linkedin';
  if (/indeed\./.test(host)) return 'indeed';
  if (/leboncoin\./.test(host)) return 'leboncoin';
  if (/malt\./.test(host)) return 'malt';
  if (/welcometothejungle\./.test(host)) return 'welcometothejungle';
  if (/hellowork\./.test(host)) return 'hellowork';
  return null;
}

/** Valide et nettoie les champs saisis. */
export function cleanInput(body = {}) {
  // Si l'utilisateur colle du HTML, on le convertit en texte (aucun HTML n'est jamais stocké).
  const text = htmlToText(String(body.text || '')).slice(0, 30000).trim();
  if (text.length < 30) throw new HttpError(400, 'Collez le texte complet de l’annonce (au moins quelques phrases).');
  const url = String(body.url || '').trim();
  if (url && (!/^https?:\/\//i.test(url) || url.length > 2000)) throw new HttpError(400, 'Le lien doit commencer par http:// ou https://');
  const platform = PLATFORMS[body.platform] ? body.platform : platformFromUrl(url) || 'autre';
  const firstLine = text.split('\n').find((l) => l.trim().length > 3) || 'Annonce importée';
  return {
    title: (String(body.title || '').trim() || firstLine).slice(0, 200),
    company: String(body.company || '').trim().slice(0, 120) || null,
    location: String(body.location || '').trim().slice(0, 120) || null,
    url,
    platform,
    text,
  };
}

/** Transforme la saisie en annonce normalisée (même format que les sources). */
async function toOffer(input, { geocode = true } = {}) {
  const full = `${input.title}\n${input.text}`;
  let geo = null;
  if (geocode && input.location && !/t[ée]l[ée]travail|remote|à distance/i.test(input.location)) {
    geo = await geocodePlace(input.location).catch(() => null);
  }
  return {
    source: 'import',
    externalId: crypto.randomUUID(),
    url: input.url || '',
    title: input.title,
    company: input.company,
    description: input.text,
    contractLabel: null,
    locationLabel: input.location,
    city: geo?.city || null,
    postalCode: geo?.postalCode || null,
    department: geo?.department || null,
    region: geo?.region || null,
    lat: geo?.lat ?? null,
    lon: geo?.lon ?? null,
    geoPrecision: geo ? 'commune' : null,
    workMode: detectWorkMode(full, { defaultMode: input.location ? 'onsite' : 'unknown' }),
    remoteScope: null,
    rate: parseRate(full),
    duration: parseDuration(full),
    publishedAt: null,
    expiresAt: null,
    skills: extractSkills(full),
    romeCode: null,
    sectorHint: '',
    metaSignals: [],
    rawMeta: { platform: input.platform, platformName: PLATFORMS[input.platform] },
  };
}

/** Classification immédiate, sans rien enregistrer. */
export async function analyzeAnnouncement(body, { lat, lon } = {}) {
  const input = cleanInput(body);
  const row = prepareOffer(await toOffer(input));
  const distance = row.lat !== null && Number.isFinite(lat) && Number.isFinite(lon) && row.work_mode !== 'remote'
    ? Math.round(haversineKm(lat, lon, row.lat, row.lon) * 10) / 10 : null;
  return {
    title: row.title,
    company: row.company,
    url: row.url,
    platform: input.platform,
    platformName: PLATFORMS[input.platform],
    description: row.description,
    category: row.category,
    confidence: row.confidence,
    justification: row.justification,
    evidence: JSON.parse(row.evidence),
    sector: row.sector,
    work_mode: row.work_mode,
    location_label: row.location_label,
    geo_precision: row.geo_precision,
    distance_km: distance,
    rate_min: row.rate_min, rate_max: row.rate_max, rate_period: row.rate_period, rate_currency: row.rate_currency,
    rate_label: row.rate_label, daily_rate_min: row.daily_rate_min,
    duration_label: row.duration_label,
    skills: JSON.parse(row.skills),
  };
}

/** Enregistre l'annonce comme annonce privée de l'utilisateur + favori. */
export async function saveImport(user, body) {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) n FROM offers WHERE owner_user_id = ?').get(user.id).n;
  if (count >= 500) throw new HttpError(400, 'Limite de 500 annonces importées atteinte.');
  const input = cleanInput(body);
  const row = prepareOffer(await toOffer(input));
  const now = nowIso();
  const cols = Object.keys(row);
  return transaction(() => {
    const info = db
      .prepare(`INSERT INTO offers (${cols.join(',')}, first_seen_at, last_seen_at, status, owner_user_id) VALUES (${cols.map(() => '?').join(',')}, ?, ?, 'active', ?)`)
      .run(...cols.map((c) => row[c]), now, now, user.id);
    const id = Number(info.lastInsertRowid);
    db.prepare("INSERT INTO favorites (user_id, offer_id, note, status, created_at) VALUES (?, ?, NULL, 'saved', ?)").run(user.id, id, now);
    return { id, category: row.category };
  });
}
