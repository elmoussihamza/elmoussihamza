/**
 * Chargement de la configuration.
 * Lit le fichier .env (s'il existe) sans dépendance externe, puis expose
 * un objet `config` typé avec des valeurs par défaut sûres.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    // Les variables déjà définies dans l'environnement sont prioritaires.
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadDotEnv(path.join(ROOT_DIR, '.env'));

const env = process.env;
const list = (v, def = '') => (v ?? def).split(',').map((s) => s.trim()).filter(Boolean);
const int = (v, def) => (v === undefined || v === '' || Number.isNaN(Number(v)) ? def : Number(v));
const bool = (v, def) => (v === undefined || v === '' ? def : ['1', 'true', 'yes', 'oui'].includes(String(v).toLowerCase()));

export const config = {
  port: int(env.PORT, 3000),
  isProduction: env.NODE_ENV === 'production',
  databasePath: env.DATABASE_PATH === ':memory:' ? ':memory:' : path.resolve(ROOT_DIR, env.DATABASE_PATH || './data/missions.db'),
  franceTravail: {
    clientId: env.FRANCE_TRAVAIL_CLIENT_ID || '',
    clientSecret: env.FRANCE_TRAVAIL_CLIENT_SECRET || '',
  },
  llm: {
    apiKey: env.ANTHROPIC_API_KEY || '',
    model: env.LLM_CLASSIFIER_MODEL || 'claude-opus-5-5',
    maxPerRun: int(env.LLM_MAX_OFFERS_PER_RUN, 40),
  },
  sources: list(env.SOURCES, 'francetravail,boamp,jobicy,himalayas'),
  rssFeeds: list(env.RSS_FEEDS),
  collectIntervalHours: int(env.COLLECT_INTERVAL_HOURS, 6),
  collectOnStart: bool(env.COLLECT_ON_START, true),
  linkcheckBatch: int(env.LINKCHECK_BATCH, 60),
  purgeExpiredAfterDays: int(env.PURGE_EXPIRED_AFTER_DAYS, 60),
  userAgent: 'MissionsInde/1.0 (+agregateur de missions pour independants)',
};
