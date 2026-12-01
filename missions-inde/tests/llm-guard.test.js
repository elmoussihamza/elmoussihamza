/** Le garde-fou de l'IA : aucune décision sans citation vérifiée dans le texte réel. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { verifyLlmAnswer } from '../server/classifier/llm.js';

const text = 'Mission de 3 mois à Lyon. Les auto-entrepreneurs sont les bienvenus. Facturation mensuelle.';

test('citation exacte + mention explicite → vert conservé', () => {
  const r = verifyLlmAnswer({ category: 'compatible', justification: 'ok', quotes: [{ text: 'Les auto-entrepreneurs sont les bienvenus', polarity: 'positive' }] }, text);
  assert.equal(r.category, 'compatible');
  assert.equal(r.evidence.length, 1);
});

test('citation inventée → rejetée et vert rétrogradé', () => {
  const r = verifyLlmAnswer({ category: 'compatible', justification: 'ok', quotes: [{ text: 'SIRET obligatoire pour les micro-entrepreneurs', polarity: 'positive' }] }, text);
  assert.equal(r.category, 'verify');
  assert.equal(r.evidence.length, 0);
});

test('citation exacte mais sans mention de statut → pas de vert', () => {
  const r = verifyLlmAnswer({ category: 'compatible', justification: 'ok', quotes: [{ text: 'Mission de 3 mois à Lyon', polarity: 'positive' }] }, text);
  assert.equal(r.category, 'verify');
});

test('rouge sans preuve de contrat salarié → orange', () => {
  const r = verifyLlmAnswer({ category: 'excluded', justification: 'ok', quotes: [{ text: 'Facturation mensuelle', polarity: 'negative' }] }, text);
  assert.equal(r.category, 'verify');
});

test('catégorie inconnue → orange', () => {
  assert.equal(verifyLlmAnswer({ category: 'peut-être', quotes: [] }, text).category, 'verify');
});
