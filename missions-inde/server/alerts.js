/**
 * Alertes : recherches enregistrées par l'utilisateur.
 * Après chaque collecte, chaque alerte active est rejouée sur les annonces
 * apparues depuis son dernier passage ; les résultats deviennent des notifications
 * visibles dans le tableau de bord (et en notification du navigateur si autorisé).
 */
import { getDb, nowIso } from './db.js';
import { searchOffers } from './search.js';

export function runAlerts() {
  const db = getDb();
  const alerts = db.prepare('SELECT * FROM alerts WHERE active = 1').all();
  const insert = db.prepare('INSERT OR IGNORE INTO notifications (user_id, alert_id, offer_id, created_at) VALUES (?, ?, ?, ?)');
  const touch = db.prepare('UPDATE alerts SET last_run_at = ? WHERE id = ?');
  let created = 0;
  for (const alert of alerts) {
    const runAt = nowIso();
    const params = { ...JSON.parse(alert.params), firstSeenAfter: alert.last_run_at || alert.created_at, page: 1, pageSize: 100 };
    const { results } = searchOffers(params, { withMap: false, withFacets: false });
    for (const offer of results) created += Number(insert.run(alert.user_id, alert.id, offer.id, runAt).changes);
    touch.run(runAt, alert.id);
  }
  return created;
}
