/**
 * Point d'entrée du serveur MissionsIndé.
 *   npm start   → http://localhost:3000
 *
 * - Sert l'interface (dossier public/) et l'API (/api/...).
 * - Planifie la collecte automatique et la vérification des liens.
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { config, ROOT_DIR } from './config.js';
import { getDb } from './db.js';
import { api } from './api.js';
import { HttpError, sendJson, readJsonBody, securityHeaders } from './http/util.js';
import { runCollection } from './collect/runner.js';
import { checkLinks } from './collect/linkcheck.js';

const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
};

function serveStatic(req, res, pathname) {
  // Toute route inconnue renvoie index.html (application monopage avec routage par #).
  let file = path.normalize(path.join(PUBLIC_DIR, decodeURIComponent(pathname)));
  if (!file.startsWith(PUBLIC_DIR)) throw new HttpError(403, 'Accès refusé.');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(PUBLIC_DIR, 'index.html');
  const ext = path.extname(file);
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=300',
  });
  fs.createReadStream(file).pipe(res);
}

/** Protection CSRF : les requêtes qui modifient des données doivent venir de notre propre interface. */
function checkCsrf(req) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return;
  if (req.headers['x-requested-with'] !== 'MissionsInde') throw new HttpError(403, 'Requête refusée (CSRF).');
  const origin = req.headers.origin;
  if (origin && new URL(origin).host !== req.headers.host) throw new HttpError(403, 'Origine refusée.');
}

export function createServer() {
  getDb();
  return http.createServer(async (req, res) => {
    securityHeaders(res);
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    try {
      if (url.pathname.startsWith('/api/')) {
        checkCsrf(req);
        const route = api.match(req.method, url.pathname);
        if (!route) throw new HttpError(404, 'Route inconnue.');
        const body = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) ? await readJsonBody(req) : {};
        const query = Object.fromEntries(url.searchParams);
        const result = await route.handler({ req, res, params: route.params, query, body });
        if (!res.headersSent) sendJson(res, 200, result ?? { ok: true });
        return;
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') throw new HttpError(405, 'Méthode non autorisée.');
      serveStatic(req, res, url.pathname);
    } catch (err) {
      const status = err instanceof HttpError ? err.status : 500;
      if (status === 500) console.error(err);
      if (!res.headersSent) sendJson(res, status, { error: status === 500 ? 'Erreur interne du serveur.' : err.message });
    }
  });
}

function startScheduler() {
  const log = (m) => console.log(`[collecte] ${m}`);
  if (config.collectOnStart) setTimeout(() => runCollection({ log }).catch(console.error), 2000);
  if (config.collectIntervalHours > 0) {
    setInterval(() => runCollection({ log }).catch(console.error), config.collectIntervalHours * 3600e3).unref();
    // Vérification des liens : un petit lot toutes les heures.
    setInterval(() => checkLinks({ log: (m) => console.log(`[liens] ${m}`) }).catch(console.error), 3600e3).unref();
  }
}

// Démarrage uniquement si le fichier est exécuté directement (pas lors des tests).
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(ROOT_DIR, 'server/index.js')) {
  createServer().listen(config.port, () => {
    console.log(`\n  MissionsIndé est lancé : http://localhost:${config.port}\n`);
    if (!config.franceTravail.clientId) console.log('  ℹ France Travail non configurée : ajoutez vos identifiants dans .env (voir README).');
    if (config.llm.apiKey) console.log('  ℹ Classification IA activée.');
    startScheduler();
  });
}
