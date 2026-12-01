import { test } from 'node:test';
import assert from 'node:assert/strict';
import { htmlToText, detectWorkMode, parseRate, parseDuration, toDailyRate, detectSector, fingerprint, remoteOpenToFrance } from '../server/collect/normalize.js';
import { haversineKm } from '../server/geo/haversine.js';
import { departmentFromPostalCode } from '../server/geo/departements.js';

test('htmlToText supprime le HTML et les scripts', () => {
  assert.equal(htmlToText('<p>Bonjour&nbsp;<b>monde</b></p><script>alert(1)</script>'), 'Bonjour monde');
  assert.match(htmlToText('<ul><li>A</li><li>B</li></ul>'), /• A\n• B/);
});

test('mode de travail', () => {
  assert.equal(detectWorkMode('Mission 100% télétravail'), 'remote');
  assert.equal(detectWorkMode('2 jours de télétravail par semaine'), 'hybrid');
  assert.equal(detectWorkMode('Sur site à Lyon', { defaultMode: 'onsite' }), 'onsite');
  assert.equal(detectWorkMode('Full remote position'), 'remote');
});

test('rémunération', () => {
  assert.deepEqual(parseRate('TJM 450 €').min, 450);
  assert.equal(parseRate('TJM : 400 - 550 €').max, 550);
  const ft = parseRate('Mensuel de 2000.00 Euros à 2500.00 Euros sur 12 mois');
  assert.equal(ft.period, 'month');
  assert.equal(ft.max, 2500);
  const h = parseRate('Rémunération : 25 € / heure');
  assert.equal(h.period, 'hour');
  assert.equal(toDailyRate(25, 'hour'), 175);
  assert.equal(parseRate('Aucune info').min, null);
});

test('durée', () => {
  assert.equal(parseDuration('Mission de 6 mois renouvelable').days, 180);
  assert.equal(parseDuration('Durée : 3 semaines').days, 21);
  assert.equal(parseDuration('Rien').days, null);
});

test('secteur', () => {
  assert.equal(detectSector({ title: 'Développeur React (H/F)' }), 'informatique');
  assert.equal(detectSector({ title: 'Data Scientist NLP' }), 'data_ia');
  assert.equal(detectSector({ title: 'Plombier chauffagiste' }), 'plomberie_elec');
  assert.equal(detectSector({ title: 'Livreur à vélo' }), 'transport');
  assert.equal(detectSector({ title: 'Agent de ménage' }), 'nettoyage');
  assert.equal(detectSector({ title: 'Poste X', romeCode: 'M1805' }), 'informatique');
});

test('empreinte anti-doublons insensible à la casse, aux accents et à H/F', () => {
  assert.equal(fingerprint({ title: 'Développeur Web (H/F)', company: 'ACME', city: 'Lyon' }), fingerprint({ title: 'developpeur web', company: 'Acme', city: 'LYON' }));
});

test('géographie', () => {
  const d = haversineKm(48.857, 2.352, 45.764, 4.836); // Paris → Lyon
  assert.ok(d > 380 && d < 400, String(d));
  assert.equal(departmentFromPostalCode('20090'), '2A');
  assert.equal(departmentFromPostalCode('97400'), '974');
  assert.equal(departmentFromPostalCode('69003'), '69');
  assert.ok(remoteOpenToFrance('Europe, EMEA'));
  assert.ok(!remoteOpenToFrance('USA only'));
});

test('liens externes LinkedIn / Indeed / Leboncoin', async () => {
  globalThis.document = undefined;
  const { externalLinks } = await import('../public/js/external.js');
  const [li, ind, lbc] = externalLinks({ q: 'plombier', locationLabel: 'Lyon (69001)', radius: 25 });
  const liUrl = new URL(li.url);
  assert.equal(liUrl.hostname, 'www.linkedin.com');
  assert.equal(liUrl.searchParams.get('location'), 'Lyon');
  assert.match(liUrl.searchParams.get('keywords'), /plombier.*auto-entrepreneur/);
  assert.equal(new URL(ind.url).searchParams.get('radius'), '25');
  assert.equal(new URL(lbc.url).searchParams.get('category'), '33');
  const plain = externalLinks({ q: 'plombier', addStatus: false });
  assert.equal(new URL(plain[1].url).searchParams.get('q'), 'plombier');
});

test('« en télétravail » = 100 % à distance, sauf si partiel', () => {
  assert.equal(detectWorkMode('Mission de 3 mois en télétravail.'), 'remote');
  assert.equal(detectWorkMode('Poste en télétravail partiel.'), 'hybrid');
  assert.equal(detectWorkMode('Possibilité de travailler en télétravail 2 jours par semaine'), 'hybrid');
});

test('plateformes pour indépendants affichées dans « Chercher aussi ailleurs »', async () => {
  const { externalLinksBlock, INDEPENDENT_PLATFORMS } = await import('../public/js/external.js');
  const htmlBlock = externalLinksBlock({ q: 'serveur' });
  for (const p of INDEPENDENT_PLATFORMS) {
    assert.match(p.url, /^https:\/\//);
    assert.ok(htmlBlock.includes(p.url), p.name);
  }
  assert.ok(htmlBlock.includes('studentpop.fr'));
});
