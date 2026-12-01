# Architecture technique

## Choix technologiques

| Besoin | Choix | Pourquoi |
|---|---|---|
| Serveur | **Node.js 22+**, module `http` natif | Aucune dépendance à installer, démarrage en une commande, code lisible pour un débutant. |
| Base de données | **SQLite** (`node:sqlite`, intégré à Node) | Un seul fichier, zéro installation, très rapide jusqu'à plusieurs centaines de milliers d'annonces. Migration possible vers PostgreSQL plus tard (même SQL ou presque). |
| Recherche | **FTS5** (plein texte SQLite) + pré-filtre géographique par rectangle + distance haversine | Recherche instantanée sans moteur externe (Elasticsearch inutile à cette échelle). |
| Interface | HTML + CSS + JavaScript modules, sans framework | Pas de compilation, fonctionne directement ; facile à lire et à modifier. |
| Carte | **Leaflet** + fonds **OpenStreetMap** | Libre, gratuit, sans clé. |
| Géocodage | **API Adresse** (api-adresse.data.gouv.fr) + geo.api.gouv.fr en secours | Services publics gratuits, données officielles françaises. |
| IA (facultatif) | **Claude** via `@anthropic-ai/sdk` | Relecture des cas ambigus, avec vérification des citations. |

## Flux de données

1. **Collecte** (`server/collect/runner.js`) — appelée au démarrage puis toutes les `COLLECT_INTERVAL_HOURS` heures.
   Chaque source (`server/collect/sources/*.js`) renvoie des annonces au **format normalisé** (voir `docs/AJOUTER-UNE-SOURCE.md`).
2. **Normalisation** (`normalize.js`) : HTML → texte, mode de travail, rémunération (convertie en équivalent TJM),
   durée, secteur (titre → code ROME → description), compétences, empreinte anti-doublons.
3. **Classification** (`classifier/rules.js`) : détection de 4 familles de signaux dans le titre + la description
   + les champs structurés de la source :
   - *explicites* (auto/micro-entrepreneur, statut indépendant, libéral, SIRET demandé, sur facture, independent contractor…)
   - *faibles* (freelance, consultant externe, prestataire, TJM, sous-traitance, marché public…)
   - *contrat salarié* (CDI, CDD, intérim, alternance, stage, salarié…) — sauf s'ils sont présentés comme une
     évolution possible (« possibilité de CDI à terme »)
   - *exclusion* (« freelances s'abstenir », « pas de sous-traitants »…)

   Table de décision :

   | Signaux | Résultat |
   |---|---|
   | exclusion | 🔴 |
   | explicite, sans contrat salarié | 🟢 |
   | explicite + contrat salarié présenté en alternative (« CDI ou auto-entrepreneur ») | 🟢 |
   | explicite + contrat salarié (contradiction) | 🟠 |
   | faible seul | 🟠 |
   | faible + contrat salarié (sans alternative) | 🔴 |
   | contrat salarié seul | 🔴 |
   | rien | 🟠 (prudence) |

   Pour chaque signal, la phrase qui le contient est extraite et enregistrée comme **preuve**.
4. **Enregistrement** : insertion ou mise à jour (empreinte du contenu), détection des doublons inter-sources,
   expiration des annonces disparues depuis 3 jours ou dont la date limite est passée.
5. **IA facultative** : relit les annonces 🟠 ; ses citations sont vérifiées mot pour mot (`verifyLlmAnswer`).
6. **Alertes** : chaque recherche enregistrée est rejouée sur les annonces apparues depuis son dernier passage.
7. **Vérification des liens** : toutes les heures, un lot d'annonces est revérifié (API de détail ou requête HTTP).

## Base de données

Voir `server/db.js` (schéma commenté). Tables : `offers` (+ index plein texte `offers_fts` maintenu par triggers),
`users`, `sessions`, `favorites`, `alerts`, `notifications`, `geocache`, `collect_runs`.

## API REST

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/meta` | Secteurs, rayons, régions, compteurs |
| GET | `/api/sources` | État de chaque source |
| GET | `/api/offers` | Recherche. Paramètres : `q, category, sector, workMode, source, region, department, lat, lon, radius, includeRemote, minDailyRate, duration, publishedWithin, skills, sort, page, pageSize` |
| GET | `/api/offers/:id` | Détail + preuves (+ `lat`,`lon` pour la distance) |
| GET | `/api/geo/communes?q=` | Autocomplétion ville / code postal |
| GET | `/api/geo/reverse?lat=&lon=` | Commune à partir d'une position |
| POST | `/api/auth/register` · `/login` · `/logout` | Comptes |
| GET/PATCH/DELETE | `/api/me` | Profil, ville de référence, suppression (RGPD) |
| GET | `/api/me/export` | Export JSON (RGPD) |
| GET/PUT/DELETE | `/api/favorites[/:id]` | Favoris + étape de candidature + notes |
| GET/POST/PATCH/DELETE | `/api/alerts[/:id]` | Alertes |
| GET/POST | `/api/notifications`, `/api/notifications/read` | Notifications |
| POST | `/api/analyze` | Classe un texte d'annonce collé (rien n'est enregistré) |
| POST | `/api/imports` | Enregistre l'annonce analysée comme annonce privée + favori |
| GET | `/api/dashboard` | Synthèse du tableau de bord |
| POST | `/api/admin/collect`, `/api/admin/check-links` | Actions d'administration (localhost ou `ADMIN_TOKEN`) |

Toute requête qui modifie des données doit porter l'en-tête `X-Requested-With: MissionsInde` (protection CSRF).

## Évolutions possibles

- Envoi des alertes par e-mail (SMTP ou service transactionnel).
- PostgreSQL + PostGIS si le volume dépasse quelques millions d'annonces.
- Nouvelles sources officielles (API Adzuna avec clé, flux RSS de plateformes partenaires, places de marché publiques régionales).
- Application mobile (PWA) à partir de la même API.
