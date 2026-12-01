# MissionsIndé

**Trouvez des missions réellement accessibles aux auto-entrepreneurs en France.**

MissionsIndé collecte des annonces depuis des sources officielles et autorisées, lit le texte
de chaque annonce et la classe automatiquement :

| Badge | Signification |
|---|---|
| 🟢 **Auto-entrepreneur accepté** | L'annonce mentionne *explicitement* un statut indépendant (auto/micro-entrepreneur, indépendant, libéral, SIRET demandé, paiement sur facture…). |
| 🟠 **Statut à vérifier** | Freelance, consultant, prestataire, TJM… sans confirmation explicite. **En cas de doute, l'annonce est toujours classée ici.** |
| 🔴 **Non compatible** | CDI, CDD, intérim, alternance, stage, emploi salarié, ou refus des indépendants. Ces annonces sont mises à l'écart (onglet séparé). |

Chaque classement affiche **sa justification et les passages exacts de l'annonce** qui la prouvent.

Fonctions : recherche plein texte, filtres (métier, ville, région, distance, télétravail, rémunération,
durée, compétences, source, date), **« Missions près de chez moi »** (ville / code postal / géolocalisation
facultative, rayons 5-10-25-50-100 km, carte interactive, distance calculée), favoris avec suivi de
candidature, alertes et notifications, tableau de bord, export et suppression des données (RGPD).

**LinkedIn, Indeed, Leboncoin** : ces sites interdisent la collecte automatique de leurs annonces. MissionsIndé
propose donc deux fonctions légales :
- **« Chercher aussi ailleurs »** : depuis chaque recherche, des boutons ouvrent LinkedIn, Indeed et Leboncoin
  avec vos mots-clés, votre ville et votre rayon déjà remplis ;
- **« Analyser une annonce »** : collez le texte d'une annonce trouvée sur n'importe quel site, obtenez son
  classement (vert/orange/rouge) avec les preuves, puis ajoutez-la à vos favoris. Ces annonces importées sont
  privées : visibles uniquement par vous, jamais dans la recherche publique.

---

## 1. Installer (une seule fois)

Vous avez seulement besoin de **Node.js version 22.13 ou plus récente** (version « LTS » recommandée).
Le projet n'a **aucune dépendance obligatoire** : pas de base de données à installer, SQLite est intégré à Node.

1. Téléchargez Node.js sur <https://nodejs.org> (bouton « LTS ») et installez-le.
2. Vérifiez dans un terminal (Windows : « Invite de commandes » ou « PowerShell » ; Mac : « Terminal ») :

```bash
node -v
```

   Le résultat doit être `v22.13.0` ou plus (par exemple `v24.x`).

3. Récupérez le code du projet :

```bash
git clone https://github.com/elmoussihamza/elmoussihamza.git
```

```bash
cd elmoussihamza/missions-inde
```

4. Créez votre fichier de configuration à partir du modèle :

```bash
cp .env.example .env
```

   (Sous Windows PowerShell : `Copy-Item .env.example .env`.)

## 2. Lancer l'application

```bash
npm start
```

Ouvrez <http://localhost:3000> dans votre navigateur. 🎉

Au démarrage, une **première collecte** est lancée automatiquement (BOAMP, Jobicy, Himalayas : sans clé).
Le terminal affiche sa progression ; elle prend environ 20 secondes. Rechargez ensuite la page.
Pour arrêter le serveur : `Ctrl + C`.

## 3. Ajouter France Travail (fortement recommandé, gratuit)

France Travail est la source la plus riche : tous les métiers (bâtiment, plomberie, nettoyage,
livraison, services à la personne, informatique…), partout en France, avec coordonnées GPS.

1. Allez sur <https://francetravail.io> et créez un compte développeur (gratuit).
2. Dans votre espace, créez une application.
3. Ajoutez-lui l'API **« Offres d'emploi v2 »**.
4. Copiez l'**identifiant client** et la **clé secrète** dans votre fichier `.env` :

```
FRANCE_TRAVAIL_CLIENT_ID=votre_identifiant
FRANCE_TRAVAIL_CLIENT_SECRET=votre_cle_secrete
```

5. Relancez `npm start`. Le terminal affiche chaque requête (« Profession libérale », « mot-clé auto-entrepreneur »…).

> ⚠️ Ne publiez jamais votre fichier `.env` (il est déjà exclu de Git par `.gitignore`).
>
> Ce connecteur suit la documentation officielle de l'API mais n'a pas pu être essayé avec une vraie clé
> pendant le développement. Si une erreur apparaît au premier lancement, le terminal en donne le détail
> (et la page **Sources** de l'application aussi).

## 4. Commandes utiles

| Commande | Effet |
|---|---|
| `npm start` | Lance le site sur http://localhost:3000 (+ collecte automatique toutes les 6 h) |
| `npm run dev` | Comme `start`, mais redémarre tout seul quand vous modifiez le code |
| `npm run collect` | Lance une collecte immédiate de toutes les sources actives |
| `npm run collect -- boamp jobicy` | Collecte seulement certaines sources |
| `npm run check-links` | Vérifie que les annonces sont toujours en ligne |
| `npm run reclassify` | Recalcule la classification de toutes les annonces (après modification des règles) |
| `npm test` | Lance les tests automatiques |

## 5. Classification par IA (facultatif)

Le moteur de règles fonctionne seul, gratuitement. Vous pouvez ajouter une relecture par l'IA Claude
des annonces « à vérifier » :

```bash
npm install @anthropic-ai/sdk
```

Puis dans `.env` : `ANTHROPIC_API_KEY=votre_cle` (clé à créer sur <https://console.anthropic.com>).

Garde-fou : l'IA doit citer des extraits **exacts** de l'annonce ; chaque citation est vérifiée mot pour mot,
et le badge vert est refusé si aucune citation vérifiée ne mentionne explicitement un statut indépendant.
Seul le texte des annonces est envoyé, jamais les données des utilisateurs. Chaque annonce relue est
facturée par Anthropic (`LLM_MAX_OFFERS_PER_RUN` limite le nombre par collecte).

---

## Comment ça marche ?

```
Sources (API officielles, données ouvertes, flux autorisés)
   │   France Travail · BOAMP · Jobicy · Himalayas · (Remotive) · (RSS)
   ▼
Normalisation ── texte brut (HTML retiré), lieu, télétravail, rémunération → TJM, durée, secteur
   ▼
Classification ── règles explicables (+ IA facultative avec citations vérifiées)
   ▼
Base SQLite ── index plein texte, détection des doublons, expiration, vérification des liens
   ▼
API REST (Node.js) ── recherche, distance, favoris, alertes, comptes
   ▼
Interface web (HTML/CSS/JS, carte Leaflet + OpenStreetMap)
```

Détails : [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · Ajouter une source : [`docs/AJOUTER-UNE-SOURCE.md`](docs/AJOUTER-UNE-SOURCE.md) · Mise en ligne : [`docs/DEPLOIEMENT.md`](docs/DEPLOIEMENT.md)

### Sources incluses

| Source | Type | Clé | Contenu |
|---|---|---|---|
| **France Travail** | API officielle | gratuite | Tous métiers, toute la France. On récupère les offres « Profession libérale » et celles qui contiennent des mots-clés de statut indépendant. |
| **BOAMP** | Données ouvertes (Etalab) | non | Petits marchés publics (procédure adaptée) de services et travaux, ouverts aux micro-entreprises. Localisés au département. |
| **Jobicy** | API publique | non | Missions 100 % à distance ouvertes à la France/Europe. |
| **Himalayas** | API publique | non | Missions « contractor » à distance accessibles depuis la France. |
| Remotive | API publique | non | *Désactivée par défaut* : ses conditions interdisent d'afficher ses offres pour collecter des inscriptions. |
| RSS | Flux publics | non | Ajoutez vos flux autorisés dans `RSS_FEEDS`. |

Aucun scraping : les plateformes sans API ou flux autorisé (LinkedIn, Indeed, Leboncoin, Malt…) ne sont pas
collectées. Pour elles, utilisez les boutons « Chercher aussi ailleurs » et la page « Analyser une annonce ».
Aucune annonce n'est inventée : tout provient des sources ci-dessus, avec lien direct vers l'original.

### Structure du projet

```
missions-inde/
├── server/
│   ├── index.js              serveur HTTP + planification des collectes
│   ├── api.js                toutes les routes /api
│   ├── config.js             lecture du fichier .env
│   ├── db.js                 schéma SQLite (tables, index plein texte)
│   ├── auth.js               comptes, mots de passe (scrypt), sessions
│   ├── search.js             moteur de recherche (filtres, distance, tri)
│   ├── alerts.js             alertes → notifications
│   ├── imports.js            « Analyser une annonce » (annonces collées, privées)
│   ├── classifier/
│   │   ├── rules.js          ★ classification par règles + passages justificatifs
│   │   ├── llm.js            classification IA facultative + garde-fou
│   │   └── index.js
│   ├── collect/
│   │   ├── runner.js         orchestration : collecte, doublons, expiration
│   │   ├── normalize.js      télétravail, rémunération, durée, secteur…
│   │   ├── linkcheck.js      vérification des liens
│   │   └── sources/          un fichier par source
│   ├── geo/                  distance, départements, géocodage (API Adresse)
│   └── http/                 utilitaires HTTP, routeur, sécurité
├── public/                   interface (HTML, CSS, JavaScript sans framework)
├── scripts/                  collecte, vérification des liens, reclassification
├── tests/                    tests automatiques (node --test)
└── data/                     base de données (créée automatiquement)
```

## Sécurité et RGPD

- Mots de passe hachés (scrypt + sel), sessions par jeton aléatoire stocké haché, cookie `HttpOnly` + `SameSite`.
- Protection CSRF, en-têtes de sécurité (CSP stricte pour les scripts), limitation des tentatives de connexion.
- Requêtes SQL paramétrées ; le HTML des annonces est converti en texte (pas d'injection possible).
- Données minimales, aucun traceur ni police externe, géolocalisation facultative et jamais enregistrée.
- Export JSON et suppression définitive du compte depuis le tableau de bord.
- Purge automatique des annonces expirées (60 jours).
- Politique de confidentialité intégrée (page « Confidentialité ») — à compléter avec l'identité de l'exploitant.

## Dépannage

| Problème | Solution |
|---|---|
| `Cannot find module 'node:sqlite'` ou `No such built-in module` | Votre Node.js est trop ancien : installez la version LTS actuelle. |
| `EADDRINUSE` | Le port 3000 est déjà utilisé : mettez `PORT=3001` dans `.env`. |
| Aucune annonce | Attendez la fin de la première collecte (voir le terminal) ou lancez `npm run collect`. |
| La carte ne s'affiche pas | Un bloqueur de contenu empêche Leaflet/OpenStreetMap ; la liste fonctionne quand même. |
| Erreur France Travail 401 | Identifiants incorrects, ou l'application n'est pas abonnée à « Offres d'emploi v2 ». |

## Limites connues (honnêtement)

- La qualité dépend des sources : beaucoup d'annonces ne précisent pas le statut → elles restent « à vérifier ».
- Les marchés publics BOAMP ne sont localisés qu'au département (distance indicative).
- Les alertes sont affichées dans l'application et en notification du navigateur ; l'envoi par e-mail
  n'est pas inclus (il nécessite un serveur SMTP — piste d'évolution).
- La classification par règles couvre le français et l'anglais.
