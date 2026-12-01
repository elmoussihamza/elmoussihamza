/**
 * Registre des sources.
 * Pour ajouter une source : créer un fichier dans ce dossier qui exporte
 * { id, name, homepage, description, terms, requiresKey, isConfigured(), fetchOffers(), checkAlive?() }
 * puis l'ajouter à la liste ci-dessous. Voir docs/AJOUTER-UNE-SOURCE.md.
 */
import francetravail from './francetravail.js';
import boamp from './boamp.js';
import jobicy from './jobicy.js';
import himalayas from './himalayas.js';
import remotive from './remotive.js';
import rss from './rss.js';
import { config } from '../../config.js';

export const ALL_SOURCES = [francetravail, boamp, jobicy, himalayas, remotive, rss];

export const getSource = (id) => ALL_SOURCES.find((s) => s.id === id);

/** Sources activées dans la configuration ET correctement configurées. */
export function enabledSources() {
  return ALL_SOURCES.filter((s) => config.sources.includes(s.id));
}
