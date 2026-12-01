# Mettre MissionsIndé en ligne

## Option A — Avec Docker (recommandé)

Sur un serveur (VPS) où Docker est installé :

```bash
docker build -t missions-inde .
```

```bash
docker run -d --name missions-inde -p 3000:3000 --env-file .env -v missions-data:/app/data --restart unless-stopped missions-inde
```

La base de données est conservée dans le volume `missions-data`.

## Option B — Directement avec Node.js

```bash
npm start
```

Pour qu'il redémarre automatiquement, utilisez un gestionnaire de processus (systemd, pm2…).

## Indispensable en production

1. **HTTPS** : placez le site derrière un proxy (Caddy, Nginx, ou l'hébergeur) avec un certificat (Let's Encrypt).
2. Dans `.env` :

```
NODE_ENV=production
ADMIN_TOKEN=une_longue_chaine_aleatoire
```

   `NODE_ENV=production` active les cookies `Secure` ; `ADMIN_TOKEN` protège les actions d'administration
   (en-tête `X-Admin-Token`). Pour générer un jeton : `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
3. Complétez la page **Confidentialité** (`public/js/views/pages.js`) avec l'identité de l'exploitant et un contact.
4. Sauvegardez régulièrement le dossier `data/` (ou le volume Docker).
