/**
 * Point d'entrée de la classification.
 * 1. Moteur de règles (toujours) — rapide, gratuit, explicable.
 * 2. IA (facultative) — relit uniquement les cas « à vérifier » pour lever le doute,
 *    sans jamais pouvoir accorder le vert sans citation vérifiée.
 */
import { classifyWithRules } from './rules.js';
import { classifyWithLlm } from './llm.js';

export function classify(offer) {
  return { ...classifyWithRules(offer), classifier: 'rules' };
}

export async function refineWithLlm(offer, rulesResult) {
  if (rulesResult.category !== 'verify') return null;
  try {
    const ai = await classifyWithLlm(offer);
    if (!ai) return null;
    // On conserve les passages trouvés par les règles en plus des citations de l'IA.
    const evidence = [...ai.evidence, ...rulesResult.evidence].slice(0, 8);
    return { ...ai, evidence, classifier: 'rules+ia' };
  } catch (err) {
    console.warn(`[IA] Échec de classification : ${err.message}`);
    return null;
  }
}
