# Ajouter une nouvelle source

> Règle d'or : n'ajoutez que des sources qui proposent une **API officielle**, des **données ouvertes**
> ou un **flux RSS** dont les conditions d'utilisation autorisent la réutilisation. Pas de scraping interdit.

## 1. Le plus simple : un flux RSS

Si la plateforme publie un flux RSS/Atom autorisé, aucun code n'est nécessaire :

```
SOURCES=francetravail,boamp,jobicy,himalayas,rss
RSS_FEEDS=https://exemple.fr/missions.rss,https://autre-site.fr/feed.xml
```

## 2. Une source avec API : créer un fichier

Créez `server/collect/sources/ma-source.js` :

```js
import { fetchJson } from '../../http/fetch.js';
import { htmlToText, detectWorkMode, parseRate, parseDuration, extractSkills } from '../normalize.js';

export default {
  id: 'masource',                     // identifiant court, utilisé dans SOURCES
  name: 'Ma Source',                  // nom affiché
  homepage: 'https://masource.fr',
  description: 'Ce que propose la source.',
  terms: 'Conditions de réutilisation (ex. : API publique, attribution requise).',
  requiresKey: false,
  isConfigured: () => true,           // false si une clé manque dans .env

  async fetchOffers({ log }) {
    const data = await fetchJson('https://api.masource.fr/missions');
    log(`  • ${data.items.length} annonces`);
    return data.items.map((it) => {
      const description = htmlToText(it.description);
      return {
        source: 'masource',
        externalId: String(it.id),          // identifiant unique dans la source (obligatoire)
        url: it.url,                        // lien vers l'annonce d'origine (obligatoire)
        title: it.title,                    // (obligatoire)
        company: it.company || null,
        description,                        // texte brut, utilisé par la classification
        contractLabel: it.contract || null,
        locationLabel: it.city || null,
        city: it.city || null, postalCode: null, department: null, region: null,
        lat: it.lat ?? null, lon: it.lng ?? null,
        geoPrecision: it.lat ? 'commune' : null,
        needsGeocoding: !it.lat && Boolean(it.city), // géocodage automatique via l'API Adresse
        workMode: detectWorkMode(description),        // 'onsite' | 'hybrid' | 'remote' | 'unknown'
        remoteScope: null,
        rate: parseRate(description),                 // { min, max, period, currency, label }
        duration: parseDuration(description),         // { label, days }
        publishedAt: it.date ? new Date(it.date).toISOString() : null,
        expiresAt: null,
        skills: extractSkills(description, it.tags || []),
        romeCode: null,
        sectorHint: it.category || '',
        // Champs structurés utiles à la classification (facultatif) :
        // signal 'explicit' (statut indépendant), 'weak' (prestation) ou 'contract' (salarié)
        metaSignals: it.contract === 'freelance' ? [{ label: 'Type de contrat (Ma Source)', value: 'Freelance', signal: 'weak' }] : [],
        rawMeta: {},
      };
    });
  },

  // Facultatif : vérifier qu'une annonce est toujours en ligne (true / false / null si inconnu)
  // async checkAlive(offer) { ... }
};
```

## 3. L'enregistrer

Dans `server/collect/sources/index.js`, importez-la et ajoutez-la à `ALL_SOURCES`, puis activez-la dans `.env` :

```
SOURCES=francetravail,boamp,jobicy,himalayas,masource
```

Testez :

```bash
npm run collect -- masource
```

## Bonnes pratiques

- Respectez les limites de fréquence de la source (`sleep()` entre les pages, collecte quelques fois par jour).
- Affichez toujours le nom de la source et un lien direct (c'est automatique dans l'interface).
- Ne stockez que les champs utiles ; jamais de données personnelles des recruteurs au-delà de ce qui est publié.
