/**
 * Vérification que les annonces sont toujours accessibles.
 * - Sources avec API de détail (France Travail) : interrogation de l'API.
 * - Autres sources : requête HTTP vers l'URL d'origine (404 / 410 = retirée).
 * Les annonces les moins récemment vérifiées passent en premier, par petits lots,
 * avec une pause entre chaque requête pour ne pas surcharger les sites.
 */
import { getDb, nowIso } from '../db.js';
import { config } from '../config.js';
import { getSource } from './sources/index.js';
import { httpFetch, sleep } from '../http/fetch.js';

async function urlAlive(url) {
  try {
    let res = await httpFetch(url, { method: 'HEAD', retries: 0, timeoutMs: 12000, accept: 'text/html' });
    if (res.status === 405 || res.status === 403) res = await httpFetch(url, { method: 'GET', retries: 0, timeoutMs: 12000, accept: 'text/html' });
    if (res.status === 404 || res.status === 410) return false;
    if (res.ok) return true;
    return null;
  } catch {
    return null;
  }
}

export async function checkLinks({ batch = config.linkcheckBatch, log = console.log } = {}) {
  const db = getDb();
  const rows = db.prepare("SELECT id, source, external_id, url FROM offers WHERE status = 'active' AND duplicate_of IS NULL AND owner_user_id IS NULL ORDER BY COALESCE(last_checked_at, '') ASC LIMIT ?").all(batch);
  const ok = db.prepare('UPDATE offers SET last_checked_at = ? WHERE id = ?');
  const dead = db.prepare("UPDATE offers SET last_checked_at = ?, status = 'removed' WHERE id = ?");
  let alive = 0;
  let removed = 0;
  for (const r of rows) {
    const source = getSource(r.source);
    let status = null;
    if (source?.checkAlive && source.isConfigured()) status = await source.checkAlive(r).catch(() => null);
    else status = await urlAlive(r.url);
    if (status === false) { dead.run(nowIso(), r.id); removed++; }
    else if (status === true) { ok.run(nowIso(), r.id); alive++; }
    await sleep(300);
  }
  log(`Liens vérifiés : ${alive} en ligne, ${removed} retirées, ${rows.length - alive - removed} indéterminées.`);
  return { checked: rows.length, alive, removed };
}
