#!/usr/bin/env node
/**
 * Collecte manuelle : npm run collect            (toutes les sources actives)
 *                     npm run collect -- boamp   (une ou plusieurs sources)
 */
import { runCollection } from '../server/collect/runner.js';

const sourceIds = process.argv.slice(2).filter(Boolean);
const start = Date.now();
await runCollection({ sourceIds: sourceIds.length ? sourceIds : undefined });
console.log(`Terminé en ${Math.round((Date.now() - start) / 1000)} s.`);
