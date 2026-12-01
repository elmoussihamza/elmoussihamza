/** Tests du moteur de classification (cas réels rencontrés pendant le développement). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyWithRules } from '../server/classifier/rules.js';

const cls = (description, title = 'Mission', metaSignals) => classifyWithRules({ title, description, metaSignals });

test('vert : mention explicite auto-entrepreneur + SIRET', () => {
  const r = cls('Nous recherchons des livreurs auto-entrepreneurs. Numéro SIRET obligatoire.');
  assert.equal(r.category, 'compatible');
  assert.ok(r.evidence.some((e) => e.polarity === 'positive' && e.quote.includes('auto-entrepreneurs')));
});

test('vert : micro-entreprise, statut indépendant, exercice libéral, facture', () => {
  assert.equal(cls('Statut micro-entreprise requis.').category, 'compatible');
  assert.equal(cls('Poste ouvert sous statut indépendant.').category, 'compatible');
  assert.equal(cls('Collaboration libérale, rétrocession de 70 %.').category, 'compatible');
  assert.equal(cls('Intervention chez des particuliers, paiement sur facture.').category, 'compatible');
  assert.equal(cls('Engagement: Independent contractor').category, 'compatible');
});

test('vert : alternative explicite « CDI ou statut indépendant »', () => {
  assert.equal(cls('Poste en CDI ou statut indépendant accepté.').category, 'compatible');
});

test('orange : freelance / TJM sans confirmation', () => {
  const r = cls('Mission freelance de 6 mois, TJM 450 €.');
  assert.equal(r.category, 'verify');
  assert.match(r.justification, /freelance/i);
});

test('orange : aucun indice → prudence', () => {
  const r = cls('Rédaction d’articles de blog.');
  assert.equal(r.category, 'verify');
  assert.equal(r.evidence.length, 0);
});

test('orange : CDI ou freelance (freelance seul ne prouve pas la micro-entreprise)', () => {
  assert.equal(cls('CDI ou freelance possible.').category, 'verify');
});

test('orange : signaux contradictoires', () => {
  assert.equal(cls('Contrat CDI. Les auto-entrepreneurs peuvent nous contacter pour d’autres projets.').category, 'verify');
});

test('rouge : CDI / CDD / alternance', () => {
  assert.equal(cls('Poste en CDI basé à Paris.', 'Consultant SAP').category, 'excluded');
  assert.equal(cls('CDD de 6 mois.').category, 'excluded');
  assert.equal(cls('Contrat en alternance sur 2 ans.').category, 'excluded');
});

test('rouge : refus explicite des indépendants', () => {
  assert.equal(cls('Mission freelance, freelances s’abstenir sans expérience.').category, 'excluded');
  assert.equal(cls('Pas de sous-traitants.').category, 'excluded');
});

test('rouge : contrat salarié dans les métadonnées de la source', () => {
  const r = cls('Rejoignez notre équipe de consultants externes.', 'Consultant', [{ label: 'Type de contrat', value: 'CDI', signal: 'contract' }]);
  assert.equal(r.category, 'excluded');
  assert.equal(r.evidence[0].origin, 'métadonnée');
});

test('piège : « vous êtes autonome et indépendant » n’est pas un statut', () => {
  assert.equal(cls('Vous êtes autonome et indépendant. CDD de 6 mois.').category, 'excluded');
});

test('piège : SIRET de l’acheteur ≠ SIRET demandé au candidat', () => {
  assert.equal(cls('N° SIRET : 25750004100047. Assistance juridique.').category, 'verify');
  assert.equal(cls('Vous devez disposer d’un numéro SIRET.').category, 'compatible');
});

test('piège : « possibilité de CDI à terme » n’est pas une exigence', () => {
  const r = cls('Mission freelance avec possibilité de CDI à terme.');
  assert.equal(r.category, 'verify');
  assert.ok(r.evidence.some((e) => /non exigée/.test(e.signal)));
});

test('piège : « pas de portage » ne refuse pas les micro-entrepreneurs', () => {
  assert.notEqual(cls('Auto-entrepreneur bienvenu, pas de portage.').category, 'excluded');
});

test('profession libérale (France Travail) → vert', () => {
  assert.equal(cls('', 'Infirmier', [{ label: 'Type de contrat', value: 'Profession libérale', signal: 'explicit' }]).category, 'compatible');
});

test('les citations proviennent du texte réel', () => {
  const text = 'Ceci est une annonce. Nous acceptons les micro-entrepreneurs pour cette mission de 3 mois. Merci.';
  const r = cls(text);
  for (const e of r.evidence) assert.ok(text.includes(e.quote.replace(/^… |… $/g, '')), e.quote);
});
