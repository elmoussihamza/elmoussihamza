#!/usr/bin/env node
/**
 * Recalcule le secteur et la classification de toutes les annonces déjà en base
 * (à lancer après une amélioration des règles) : npm run reclassify
 * Les résultats issus de l'IA sont remplacés par ceux des règles, puis l'IA
 * les relira à la prochaine collecte si elle est activée.
 */
import { getDb, transaction } from '../server/db.js';
import { classify } from '../server/classifier/index.js';
import { detectSector } from '../server/collect/normalize.js';

const db = getDb();
const rows = db.prepare('SELECT id, title, description, category, raw_meta FROM offers').all();
const update = db.prepare('UPDATE offers SET category = ?, confidence = ?, justification = ?, evidence = ?, classifier = ?, sector = ? WHERE id = ?');
let changed = 0;
transaction(() => {
  for (const r of rows) {
    const meta = JSON.parse(r.raw_meta || '{}');
    const c = classify({ title: r.title, description: r.description, metaSignals: meta.metaSignals || [] });
    const sector = detectSector({ title: r.title, description: r.description, romeCode: meta.romeCode || '', hints: [meta.rome, meta.secteur, ...(meta.types || [])].filter(Boolean).join(' ') });
    if (c.category !== r.category) changed++;
    update.run(c.category, c.confidence, c.justification, JSON.stringify(c.evidence), c.classifier, sector, r.id);
  }
});
console.log(`${rows.length} annonces reclassées (${changed} changement(s) de catégorie).`);
