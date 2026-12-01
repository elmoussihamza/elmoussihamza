/**
 * Tests d'intégration : base en mémoire, vraies routes HTTP.
 * Les annonces de test sont créées ici uniquement pour vérifier le code ;
 * elles n'existent jamais dans la base réelle.
 */
process.env.DATABASE_PATH = ':memory:';
process.env.COLLECT_ON_START = 'false';

const { test, before, after } = await import('node:test');
const assert = (await import('node:assert/strict')).default;
const { createServer } = await import('../server/index.js');
const { prepareOffer, saveOffers, markDuplicates, expireStale } = await import('../server/collect/runner.js');
const { runAlerts } = await import('../server/alerts.js');
const { getDb } = await import('../server/db.js');

let server;
let base;
let cookie = '';

const base0 = { company: 'Test', contractLabel: null, locationLabel: null, postalCode: null, department: null, region: null, geoPrecision: 'commune', remoteScope: null, rate: {}, duration: {}, expiresAt: null, skills: [], romeCode: null, sectorHint: '', metaSignals: [], rawMeta: {} };
const fixture = (i, extra) => ({ ...base0, source: 'test', externalId: `t${i}`, url: `https://exemple.invalid/${i}`, publishedAt: new Date().toISOString(), ...extra });

async function call(method, path, body, headers = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'MissionsInde', ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.get('set-cookie');
  if (set) cookie = set.split(';')[0];
  return { status: res.status, data: await res.json().catch(() => null) };
}

before(async () => {
  saveOffers([
    fixture(1, { title: 'Développeur React freelance', description: 'Mission pour auto-entrepreneur, SIRET obligatoire. Télétravail partiel.', city: 'Lyon', lat: 45.764, lon: 4.836, workMode: 'hybrid', rate: { min: 450, max: 450, period: 'day', currency: 'EUR' } }),
    fixture(2, { title: 'Plombier', description: 'Intervention chez particuliers, rémunération sur facture.', city: 'Villeurbanne', lat: 45.771, lon: 4.89, workMode: 'onsite' }),
    fixture(3, { title: 'Comptable', description: 'Poste en CDI.', city: 'Lyon', lat: 45.76, lon: 4.84, workMode: 'onsite' }),
    fixture(4, { title: 'Graphiste', description: 'Mission freelance 100% télétravail.', workMode: 'remote', lat: null, lon: null }),
    fixture(5, { title: 'Électricien', description: 'Auto-entrepreneur accepté.', city: 'Paris', lat: 48.857, lon: 2.352, workMode: 'onsite' }),
  ].map(prepareOffer));
  server = createServer().listen(0);
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

test('recherche : résultats principaux sans les offres non compatibles', async () => {
  const { data } = await call('GET', '/api/offers');
  assert.equal(data.total, 4);
  assert.ok(data.results.every((r) => r.category !== 'excluded'));
  assert.equal(data.facets.categories.excluded, 1);
});

test('recherche : section séparée des non compatibles', async () => {
  const { data } = await call('GET', '/api/offers?category=excluded');
  assert.deepEqual(data.results.map((r) => r.title), ['Comptable']);
});

test('recherche géographique : rayon + télétravail', async () => {
  const near = (await call('GET', '/api/offers?lat=45.764&lon=4.836&radius=10&includeRemote=false')).data;
  assert.deepEqual(near.results.map((r) => r.title).sort(), ['Développeur React freelance', 'Plombier']);
  assert.ok(near.results.every((r) => r.distance_km <= 10));
  const withRemote = (await call('GET', '/api/offers?lat=45.764&lon=4.836&radius=10')).data;
  assert.equal(withRemote.total, 3);
  const tiny = (await call('GET', '/api/offers?lat=45.764&lon=4.836&radius=5&includeRemote=false&sort=distance')).data;
  assert.deepEqual(tiny.results.map((r) => r.title), ['Développeur React freelance', 'Plombier']);
});

test('recherche plein texte, filtres mode et rémunération', async () => {
  assert.equal((await call('GET', '/api/offers?q=react')).data.total, 1);
  assert.equal((await call('GET', '/api/offers?workMode=remote')).data.total, 1);
  assert.equal((await call('GET', '/api/offers?minDailyRate=400')).data.total, 1);
  assert.equal((await call('GET', '/api/offers?category=compatible')).data.total, 3);
});

test('protection CSRF', async () => {
  const r = await call('POST', '/api/auth/login', { email: 'x', password: 'y' }, { 'X-Requested-With': '' });
  assert.equal(r.status, 403);
});

test('compte, favoris, alertes, notifications, RGPD', async () => {
  assert.equal((await call('POST', '/api/auth/register', { email: 'test@exemple.fr', password: 'court', consent: true })).status, 400);
  assert.equal((await call('POST', '/api/auth/register', { email: 'test@exemple.fr', password: 'motdepasse-solide', consent: false })).status, 400);
  assert.equal((await call('POST', '/api/auth/register', { email: 'test@exemple.fr', password: 'motdepasse-solide', consent: true })).status, 200);
  assert.equal((await call('GET', '/api/me')).data.user.email, 'test@exemple.fr');

  await call('PUT', '/api/favorites/1', { status: 'applied', note: 'Relancer lundi' });
  const favs = (await call('GET', '/api/favorites')).data;
  assert.equal(favs.length, 1);
  assert.equal(favs[0].fav_status, 'applied');

  const alert = await call('POST', '/api/alerts', { name: 'Lyon', params: { lat: 45.764, lon: 4.836, radius: 25, includeRemote: false } });
  assert.equal(alert.status, 200);
  await new Promise((r) => setTimeout(r, 5));
  // Nouvelle annonce après la création de l'alerte → notification
  const stats = saveOffers([prepareOffer(fixture(6, { title: 'Électricien', description: 'Micro-entrepreneur bienvenu.', city: 'Lyon', lat: 45.75, lon: 4.85, workMode: 'onsite' }))]);
  markDuplicates(stats.newIds);
  assert.equal(runAlerts(), 1);
  const notifs = (await call('GET', '/api/notifications')).data;
  assert.equal(notifs.length, 1);
  assert.equal(notifs[0].title, 'Électricien');

  const exp = await call('GET', '/api/me/export');
  assert.equal(exp.data.favorites.length, 1);
  assert.equal((await call('DELETE', '/api/me', { password: 'mauvais' })).status, 401);
  assert.equal((await call('DELETE', '/api/me', { password: 'motdepasse-solide' })).status, 200);
  assert.equal(getDb().prepare('SELECT COUNT(*) n FROM favorites').get().n, 0);
  assert.equal((await call('GET', '/api/me')).data.user, null);
});

test('connexion : message identique si le compte n’existe pas', async () => {
  const r = await call('POST', '/api/auth/login', { email: 'inconnu@exemple.fr', password: 'peu importe' });
  assert.equal(r.status, 401);
  assert.equal(r.data.error, 'E-mail ou mot de passe incorrect.');
});

test('doublons inter-sources masqués', () => {
  const dup = { ...fixture(1, { title: 'Développeur React freelance', description: 'Même annonce.', city: 'Lyon', lat: 45.764, lon: 4.836, workMode: 'hybrid' }), source: 'autre', company: 'Test' };
  const stats = saveOffers([prepareOffer(dup)]);
  assert.equal(markDuplicates(stats.newIds), 1);
});

test('expiration des annonces dont la date limite est passée', () => {
  saveOffers([prepareOffer(fixture(9, { title: 'Vieux marché', description: 'Avis de marché.', expiresAt: '2000-01-01T00:00:00Z', workMode: 'onsite' }))]);
  assert.ok(expireStale('test') >= 1);
  assert.equal(getDb().prepare("SELECT status FROM offers WHERE external_id = 't9'").get().status, 'expired');
});

test('fichiers statiques et en-têtes de sécurité', async () => {
  const res = await fetch(`${base}/`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal((await fetch(`${base}/../server/config.js`)).status, 200); // renvoie index.html, jamais le code serveur
  assert.doesNotMatch(await (await fetch(`${base}/..%2fserver%2fconfig.js`)).text(), /FRANCE_TRAVAIL_CLIENT_SECRET/);
});

test('analyser une annonce collée (sans compte, rien n’est enregistré)', async () => {
  cookie = '';
  const before = getDb().prepare('SELECT COUNT(*) n FROM offers').get().n;
  const r = await call('POST', '/api/analyze', { text: 'Développeur web freelance\nNous recherchons un auto-entrepreneur pour une mission de 3 mois en télétravail. TJM 400 €.', url: 'https://www.linkedin.com/jobs/view/123' });
  assert.equal(r.status, 200);
  assert.equal(r.data.category, 'compatible');
  assert.equal(r.data.platform, 'linkedin');
  assert.equal(r.data.title, 'Développeur web freelance');
  assert.equal(r.data.work_mode, 'remote');
  assert.equal(r.data.rate_min, 400);
  assert.equal(getDb().prepare('SELECT COUNT(*) n FROM offers').get().n, before);
  assert.equal((await call('POST', '/api/analyze', { text: 'trop court' })).status, 400);
  assert.equal((await call('POST', '/api/analyze', { text: 'x'.repeat(50), url: 'javascript:alert(1)' })).status, 400);
});

test('annonce importée : privée, dans les favoris, supprimée avec le favori', async () => {
  cookie = '';
  await call('POST', '/api/auth/register', { email: 'a@exemple.fr', password: 'motdepasse-solide', consent: true });
  assert.equal((await call('POST', '/api/imports', { text: 'Plombier indépendant\nMission en statut micro-entrepreneur, paiement sur facture.' })).status, 200);
  const favs = (await call('GET', '/api/favorites')).data;
  const imported = favs.find((f) => f.is_import);
  assert.ok(imported);
  assert.match(imported.source_info.name, /ajoutée par vous/);
  assert.equal((await call('GET', `/api/offers/${imported.id}`)).status, 200);
  // Jamais dans la recherche publique
  const search = (await call('GET', '/api/offers?q=plombier')).data;
  assert.ok(search.results.every((o) => o.id !== imported.id));
  // Invisible pour un autre utilisateur
  const ownerCookie = cookie;
  cookie = '';
  await call('POST', '/api/auth/register', { email: 'b@exemple.fr', password: 'motdepasse-solide', consent: true });
  assert.equal((await call('GET', `/api/offers/${imported.id}`)).status, 404);
  assert.equal((await call('PUT', `/api/favorites/${imported.id}`, {})).status, 404);
  // Le propriétaire la retire de ses favoris → elle est supprimée
  cookie = ownerCookie;
  await call('DELETE', `/api/favorites/${imported.id}`);
  assert.equal(getDb().prepare('SELECT COUNT(*) n FROM offers WHERE id = ?').get(imported.id).n, 0);
});
