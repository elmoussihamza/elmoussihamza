/**
 * Base de données SQLite (module natif `node:sqlite`, aucune installation).
 *
 * Tables principales :
 *  - offers         : annonces normalisées + résultat de classification
 *  - offers_fts     : index plein texte (recherche rapide)
 *  - users/sessions : comptes et sessions (mots de passe hachés scrypt)
 *  - favorites      : annonces sauvegardées
 *  - alerts         : recherches enregistrées
 *  - notifications  : nouvelles annonces trouvées par les alertes
 *  - geocache       : cache du géocodage (évite de surcharger les API publiques)
 *  - collect_runs   : historique des collectes (tableau de bord des sources)
 */
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS offers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  source           TEXT NOT NULL,
  external_id      TEXT NOT NULL,
  url              TEXT NOT NULL,
  title            TEXT NOT NULL,
  company          TEXT,
  description      TEXT NOT NULL DEFAULT '',
  sector           TEXT,
  skills           TEXT NOT NULL DEFAULT '[]',
  contract_label   TEXT,
  location_label   TEXT,
  city             TEXT,
  postal_code      TEXT,
  department       TEXT,
  region           TEXT,
  lat              REAL,
  lon              REAL,
  geo_precision    TEXT,
  work_mode        TEXT NOT NULL DEFAULT 'unknown',
  remote_scope     TEXT,
  rate_min         REAL,
  rate_max         REAL,
  rate_period      TEXT,
  rate_currency    TEXT,
  rate_label       TEXT,
  daily_rate_min   REAL,
  daily_rate_max   REAL,
  duration_label   TEXT,
  duration_days    INTEGER,
  published_at     TEXT,
  expires_at       TEXT,
  first_seen_at    TEXT NOT NULL,
  last_seen_at     TEXT NOT NULL,
  last_checked_at  TEXT,
  status           TEXT NOT NULL DEFAULT 'active',
  fingerprint      TEXT,
  duplicate_of     INTEGER,
  category         TEXT NOT NULL DEFAULT 'verify',
  confidence       INTEGER NOT NULL DEFAULT 0,
  justification    TEXT,
  evidence         TEXT NOT NULL DEFAULT '[]',
  classifier       TEXT NOT NULL DEFAULT 'rules',
  content_hash     TEXT,
  raw_meta         TEXT,
  UNIQUE (source, external_id)
);
CREATE INDEX IF NOT EXISTS idx_offers_status_cat ON offers (status, category, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_offers_geo ON offers (lat, lon);
CREATE INDEX IF NOT EXISTS idx_offers_fingerprint ON offers (fingerprint);
CREATE INDEX IF NOT EXISTS idx_offers_sector ON offers (sector);

CREATE VIRTUAL TABLE IF NOT EXISTS offers_fts USING fts5 (
  title, company, description, skills, location_label,
  content='offers', content_rowid='id', tokenize='unicode61 remove_diacritics 2'
);
CREATE TRIGGER IF NOT EXISTS offers_ai AFTER INSERT ON offers BEGIN
  INSERT INTO offers_fts(rowid, title, company, description, skills, location_label)
  VALUES (new.id, new.title, new.company, new.description, new.skills, new.location_label);
END;
CREATE TRIGGER IF NOT EXISTS offers_ad AFTER DELETE ON offers BEGIN
  INSERT INTO offers_fts(offers_fts, rowid, title, company, description, skills, location_label)
  VALUES ('delete', old.id, old.title, old.company, old.description, old.skills, old.location_label);
END;
CREATE TRIGGER IF NOT EXISTS offers_au AFTER UPDATE OF title, company, description, skills, location_label ON offers BEGIN
  INSERT INTO offers_fts(offers_fts, rowid, title, company, description, skills, location_label)
  VALUES ('delete', old.id, old.title, old.company, old.description, old.skills, old.location_label);
  INSERT INTO offers_fts(rowid, title, company, description, skills, location_label)
  VALUES (new.id, new.title, new.company, new.description, new.skills, new.location_label);
END;

CREATE TABLE IF NOT EXISTS users (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  email          TEXT NOT NULL UNIQUE,
  password_hash  TEXT NOT NULL,
  display_name   TEXT,
  home_label     TEXT,
  home_lat       REAL,
  home_lon       REAL,
  created_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash  TEXT PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  expires_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS favorites (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  offer_id    INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'saved',
  created_at  TEXT NOT NULL,
  PRIMARY KEY (user_id, offer_id)
);

CREATE TABLE IF NOT EXISTS alerts (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  params          TEXT NOT NULL,
  active          INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL,
  last_run_at     TEXT
);

CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  alert_id    INTEGER REFERENCES alerts(id) ON DELETE CASCADE,
  offer_id    INTEGER NOT NULL REFERENCES offers(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,
  read_at     TEXT,
  UNIQUE (user_id, offer_id)
);

CREATE TABLE IF NOT EXISTS geocache (
  query       TEXT PRIMARY KEY,
  result      TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collect_runs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  source      TEXT NOT NULL,
  started_at  TEXT NOT NULL,
  finished_at TEXT,
  fetched     INTEGER DEFAULT 0,
  inserted    INTEGER DEFAULT 0,
  updated     INTEGER DEFAULT 0,
  error       TEXT
);
`;

let db;

/** Retourne la connexion (créée et migrée au premier appel). */
export function getDb() {
  if (db) return db;
  if (config.databasePath !== ':memory:') {
    fs.mkdirSync(path.dirname(config.databasePath), { recursive: true });
  }
  db = new DatabaseSync(config.databasePath);
  db.exec(SCHEMA);
  migrate(db);
  return db;
}

/**
 * Migrations : ajoute les colonnes apparues après la première version,
 * sans perdre les données des bases déjà créées.
 */
function migrate(d) {
  const cols = d.prepare('PRAGMA table_info(offers)').all().map((c) => c.name);
  if (!cols.includes('owner_user_id')) {
    // Annonces importées par un utilisateur (« Analyser une annonce ») : privées, supprimées avec le compte.
    d.exec('ALTER TABLE offers ADD COLUMN owner_user_id INTEGER REFERENCES users(id) ON DELETE CASCADE');
  }
  d.exec('CREATE INDEX IF NOT EXISTS idx_offers_owner ON offers (owner_user_id)');
}

/** Exécute `fn` dans une transaction (tout ou rien). */
export function transaction(fn) {
  const d = getDb();
  d.exec('BEGIN');
  try {
    const result = fn(d);
    d.exec('COMMIT');
    return result;
  } catch (err) {
    d.exec('ROLLBACK');
    throw err;
  }
}

export const nowIso = () => new Date().toISOString();
