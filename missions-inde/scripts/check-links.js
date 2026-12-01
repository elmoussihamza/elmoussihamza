#!/usr/bin/env node
/** Vérification manuelle des liens : npm run check-links */
import { checkLinks } from '../server/collect/linkcheck.js';

await checkLinks({ batch: Number(process.argv[2]) || undefined });
