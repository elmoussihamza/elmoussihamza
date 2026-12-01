/**
 * Orchestrateur de collecte :
 *   sources → normalisation → secteur → classification → enregistrement
 *   → détection des doublons → expiration → (IA facultative) → alertes.
 */
import { getDb, nowIso, transaction } from '../db.js';
import { config } from '../config.js';
import { enabledSources, getSource } from './sources/index.js';
import { detectSector, toDailyRate, fingerprint, contentHash } from './normalize.js';
import { classify, refineWithLlm } from '../classifier/index.js';
import { geocodePlace } from '../geo/geocoder.js';
import { runAlerts } from '../alerts.js';

let running = false;
export const isCollecting = () => running;

/** Prépare la ligne SQL d'une annonce normalisée (classification incluse). */
export function prepareOffer(o) {
  const sector = detectSector({ title: o.title, description: o.description, romeCode: o.romeCode, hints: o.sectorHint });
  const c = classify(o);
  const rate = o.rate || {};
  return {
    source: o.source,
    external_id: String(o.externalId),
    url: o.url,
    title: String(o.title || '').slice(0, 300),
    company: o.company || null,
    description: String(o.description || '').slice(0, 30000),
    sector,
    skills: JSON.stringify(o.skills || []),
    contract_label: o.contractLabel || null,
    location_label: o.locationLabel || null,
    city: o.city || null,
    postal_code: o.postalCode || null,
    department: o.department || null,
    region: o.region || null,
    lat: o.lat ?? null,
    lon: o.lon ?? null,
    geo_precision: o.geoPrecision || null,
    work_mode: o.workMode || 'unknown',
    remote_scope: o.remoteScope || null,
    rate_min: rate.min ?? null,
    rate_max: rate.max ?? null,
    rate_period: rate.period || null,
    rate_currency: rate.currency || null,
    rate_label: rate.label || null,
    daily_rate_min: rate.currency === 'EUR' ? toDailyRate(rate.min, rate.period) : null,
    daily_rate_max: rate.currency === 'EUR' ? toDailyRate(rate.max ?? rate.min, rate.period) : null,
    duration_label: o.duration?.label || null,
    duration_days: o.duration?.days ?? null,
    published_at: o.publishedAt || null,
    expires_at: o.expiresAt || null,
    fingerprint: fingerprint({ title: o.title, company: o.company, city: o.city || o.department }),
    category: c.category,
    confidence: c.confidence,
    justification: c.justification,
    evidence: JSON.stringify(c.evidence),
    classifier: c.classifier,
    content_hash: contentHash(o.title, o.description, JSON.stringify(o.metaSignals || [])),
    raw_meta: JSON.stringify({ ...(o.rawMeta || {}), metaSignals: o.metaSignals || [] }),
  };
}

const UPDATABLE = ['url', 'title', 'company', 'description', 'sector', 'skills', 'contract_label', 'location_label', 'city', 'postal_code', 'department', 'region', 'lat', 'lon', 'geo_precision', 'work_mode', 'remote_scope', 'rate_min', 'rate_max', 'rate_period', 'rate_currency', 'rate_label', 'daily_rate_min', 'daily_rate_max', 'duration_label', 'duration_days', 'published_at', 'expires_at', 'fingerprint', 'category', 'confidence', 'justification', 'evidence', 'classifier', 'content_hash', 'raw_meta'];

/** Insère ou met à jour les annonces d'une source. */
export function saveOffers(rows, now = nowIso()) {
  const db = getDb();
  const find = db.prepare('SELECT id, content_hash FROM offers WHERE source = ? AND external_id = ?');
  const cols = ['source', 'external_id', ...UPDATABLE, 'first_seen_at', 'last_seen_at', 'status'];
  const insert = db.prepare(`INSERT INTO offers (${cols.join(',')}) VALUES (${cols.map(() => '?').join(',')})`);
  const update = db.prepare(`UPDATE offers SET ${UPDATABLE.map((c) => `${c} = ?`).join(', ')}, last_seen_at = ?, status = 'active' WHERE id = ?`);
  const seen = db.prepare("UPDATE offers SET last_seen_at = ?, status = 'active' WHERE id = ?");
  const stats = { inserted: 0, updated: 0, unchanged: 0, newIds: [] };
  transaction(() => {
    for (const r of rows) {
      const existing = find.get(r.source, r.external_id);
      if (!existing) {
        const info = insert.run(...cols.map((c) => (c === 'first_seen_at' || c === 'last_seen_at' ? now : c === 'status' ? 'active' : r[c])));
        stats.inserted++;
        stats.newIds.push(Number(info.lastInsertRowid));
      } else if (existing.content_hash !== r.content_hash) {
        update.run(...UPDATABLE.map((c) => r[c]), now, existing.id);
        stats.updated++;
      } else {
        seen.run(now, existing.id);
        stats.unchanged++;
      }
    }
  });
  return stats;
}

/** Même annonce publiée sur plusieurs sources : on garde la plus ancienne, les autres sont masquées. */
export function markDuplicates(ids) {
  const db = getDb();
  const get = db.prepare('SELECT id, fingerprint, source FROM offers WHERE id = ?');
  const original = db.prepare("SELECT id FROM offers WHERE fingerprint = ? AND id != ? AND source != ? AND status = 'active' AND duplicate_of IS NULL ORDER BY id LIMIT 1");
  const mark = db.prepare('UPDATE offers SET duplicate_of = ? WHERE id = ?');
  let count = 0;
  for (const id of ids) {
    const o = get.get(id);
    if (!o?.fingerprint) continue;
    const orig = original.get(o.fingerprint, o.id, o.source);
    if (orig && orig.id < o.id) {
      mark.run(orig.id, o.id);
      count++;
    }
  }
  return count;
}

/** Expire les annonces disparues de leur source ou dont la date limite est passée. */
export function expireStale(sourceId) {
  const db = getDb();
  const now = nowIso();
  const notSeenSince = new Date(Date.now() - 3 * 86400e3).toISOString();
  const a = db.prepare("UPDATE offers SET status = 'expired' WHERE source = ? AND status = 'active' AND last_seen_at < ?").run(sourceId, notSeenSince).changes;
  const b = db.prepare("UPDATE offers SET status = 'expired' WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at < ?").run(now).changes;
  return Number(a) + Number(b);
}

/** RGPD / fraîcheur : suppression des annonces expirées depuis longtemps (sauf favoris). */
export function purgeOld() {
  const limit = new Date(Date.now() - config.purgeExpiredAfterDays * 86400e3).toISOString();
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(nowIso());
  return Number(db.prepare("DELETE FROM offers WHERE status != 'active' AND last_seen_at < ? AND id NOT IN (SELECT offer_id FROM favorites)").run(limit).changes);
}

async function geocodeMissing(offers, log) {
  let n = 0;
  for (const o of offers) {
    if (!o.needsGeocoding || o.lat !== null) continue;
    const g = await geocodePlace(o.locationLabel).catch(() => null);
    if (g) Object.assign(o, { lat: g.lat, lon: g.lon, city: g.city, postalCode: g.postalCode, department: g.department, region: g.region, geoPrecision: 'commune' });
    n++;
  }
  if (n) log(`  • ${n} lieux géocodés`);
}

async function llmPass(log) {
  if (!config.llm.apiKey) return 0;
  const db = getDb();
  const rows = db.prepare("SELECT * FROM offers WHERE status = 'active' AND category = 'verify' AND classifier = 'rules' ORDER BY first_seen_at DESC LIMIT ?").all(config.llm.maxPerRun);
  const update = db.prepare('UPDATE offers SET category = ?, confidence = ?, justification = ?, evidence = ?, classifier = ? WHERE id = ?');
  const markTried = db.prepare("UPDATE offers SET classifier = 'rules+ia' WHERE id = ?");
  let changed = 0;
  for (const r of rows) {
    const meta = JSON.parse(r.raw_meta || '{}').metaSignals || [];
    const offer = { title: r.title, description: r.description, metaSignals: meta };
    const result = await refineWithLlm(offer, { category: r.category, evidence: JSON.parse(r.evidence) });
    if (!result) break; // IA indisponible : on arrête la passe
    update.run(result.category, result.confidence, result.justification, JSON.stringify(result.evidence), result.classifier, r.id);
    if (result.category !== 'verify') changed++;
    else markTried.run(r.id);
  }
  if (rows.length) log(`IA : ${rows.length} annonces relues, ${changed} reclassées.`);
  return changed;
}

/**
 * Lance une collecte complète (ou limitée à certaines sources).
 * @param {{sourceIds?: string[], log?: (msg:string)=>void}} opts
 */
export async function runCollection({ sourceIds, log = console.log } = {}) {
  if (running) {
    log('Une collecte est déjà en cours.');
    return { skipped: true };
  }
  running = true;
  const db = getDb();
  const summary = [];
  try {
    const sources = sourceIds ? sourceIds.map(getSource).filter(Boolean) : enabledSources();
    for (const source of sources) {
      if (!source.isConfigured()) {
        log(`○ ${source.name} : non configurée (${source.requiresKey ? 'clé API manquante dans .env' : 'aucun flux défini'}) — ignorée.`);
        summary.push({ source: source.id, skipped: true });
        continue;
      }
      const startedAt = nowIso();
      const run = db.prepare('INSERT INTO collect_runs (source, started_at) VALUES (?, ?)').run(source.id, startedAt);
      log(`● ${source.name} : collecte…`);
      try {
        const offers = await source.fetchOffers({ log });
        if (offers === null) {
          db.prepare('UPDATE collect_runs SET finished_at = ?, error = ? WHERE id = ?').run(nowIso(), 'ignorée (limite de fréquence)', run.lastInsertRowid);
          continue;
        }
        await geocodeMissing(offers, log);
        const rows = offers.filter((o) => o.externalId && o.url && o.title).map(prepareOffer);
        const stats = saveOffers(rows);
        const dups = markDuplicates(stats.newIds);
        const expired = expireStale(source.id);
        const cats = rows.reduce((acc, r) => ((acc[r.category] = (acc[r.category] || 0) + 1), acc), {});
        log(`  ✓ ${rows.length} reçues · ${stats.inserted} nouvelles · ${stats.updated} modifiées · ${dups} doublons · ${expired} expirées`);
        log(`    vert ${cats.compatible || 0} · orange ${cats.verify || 0} · rouge ${cats.excluded || 0}`);
        db.prepare('UPDATE collect_runs SET finished_at = ?, fetched = ?, inserted = ?, updated = ? WHERE id = ?').run(nowIso(), rows.length, stats.inserted, stats.updated, run.lastInsertRowid);
        summary.push({ source: source.id, fetched: rows.length, ...stats, newIds: undefined, duplicates: dups, expired });
      } catch (err) {
        log(`  ✗ ${source.name} : ${err.message}`);
        db.prepare('UPDATE collect_runs SET finished_at = ?, error = ? WHERE id = ?').run(nowIso(), err.message.slice(0, 500), run.lastInsertRowid);
        summary.push({ source: source.id, error: err.message });
      }
    }
    await llmPass(log);
    const notifications = runAlerts();
    const purged = purgeOld();
    log(`Alertes : ${notifications} nouvelle(s) notification(s). Purge : ${purged} annonce(s) ancienne(s) supprimée(s).`);
    return { summary, notifications, purged };
  } finally {
    running = false;
  }
}
