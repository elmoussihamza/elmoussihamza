/**
 * Classification par IA (facultative) avec Claude, l'API d'Anthropic.
 *
 * Activée uniquement si ANTHROPIC_API_KEY est défini ET le paquet
 * @anthropic-ai/sdk installé (npm install @anthropic-ai/sdk).
 *
 * Garde-fous anti-hallucination :
 *  - l'IA doit citer des passages EXACTS de l'annonce ;
 *  - chaque citation est vérifiée mot pour mot dans le texte réel ;
 *  - le vert n'est accordé que si une citation vérifiée contient une
 *    mention explicite de statut indépendant (mêmes motifs que le moteur de règles) ;
 *  - sinon la décision est rétrogradée en « à vérifier ».
 */
import { config } from '../config.js';
import { EXPLICIT_PATTERNS, CONTRACT_PATTERNS, EXCLUSION_PATTERNS } from './rules.js';

let clientPromise = null;

async function getClient() {
  if (!config.llm.apiKey) return null;
  if (!clientPromise) {
    clientPromise = import('@anthropic-ai/sdk')
      .then(({ default: Anthropic }) => new Anthropic({ apiKey: config.llm.apiKey }))
      .catch(() => {
        console.warn('[IA] Paquet @anthropic-ai/sdk absent : lancez « npm install @anthropic-ai/sdk » pour activer la classification IA.');
        return null;
      });
  }
  return clientPromise;
}

export async function llmAvailable() {
  return Boolean(await getClient());
}

const SCHEMA = {
  type: 'object',
  properties: {
    category: { type: 'string', enum: ['compatible', 'verify', 'excluded'] },
    justification: { type: 'string' },
    quotes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          text: { type: 'string' },
          polarity: { type: 'string', enum: ['positive', 'negative', 'neutral'] },
        },
        required: ['text', 'polarity'],
        additionalProperties: false,
      },
    },
  },
  required: ['category', 'justification', 'quotes'],
  additionalProperties: false,
};

const SYSTEM = `Tu analyses des annonces de missions en France pour des auto-entrepreneurs (micro-entrepreneurs).
Classe l'annonce dans une catégorie :
- "compatible" : l'annonce mentionne EXPLICITEMENT que les auto-entrepreneurs, micro-entrepreneurs, indépendants ou prestataires externes sont acceptés (ou exige un SIRET, un exercice libéral, une facturation), et la mission est compatible avec une prestation indépendante.
- "verify" : l'annonce évoque freelance, consultant, prestataire ou une prestation sans confirmer explicitement l'acceptation des micro-entrepreneurs, OU les informations sont insuffisantes ou contradictoires.
- "excluded" : l'annonce exige un contrat salarié (CDI, CDD, intérim, alternance, stage, emploi salarié) ou refuse les indépendants.
Règles strictes :
- En cas de doute, réponds "verify". Ne déduis jamais un statut à partir du seul intitulé.
- "quotes" doit contenir 1 à 4 extraits COPIÉS MOT POUR MOT de l'annonce (pas de reformulation), de 5 à 30 mots.
- "justification" : une ou deux phrases en français, factuelles.`;

const norm = (s) => String(s).toLowerCase().normalize('NFC').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const matchesAny = (patterns, text) => patterns.some((p) => { p.re.lastIndex = 0; return p.re.test(text); });

/**
 * @returns {Promise<null | {category, confidence, justification, evidence}>} null si l'IA est indisponible
 */
export async function classifyWithLlm(offer) {
  const client = await getClient();
  if (!client) return null;
  const text = `${offer.title}\n${offer.description}`.slice(0, 12000);
  const meta = (offer.metaSignals || []).map((m) => `${m.label} : ${m.value}`).join('\n');

  const response = await client.beta.messages.create({
    model: config.llm.model,
    max_tokens: 2000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
    system: SYSTEM,
    messages: [{ role: 'user', content: `Métadonnées de la source :\n${meta || '(aucune)'}\n\nAnnonce :\n"""\n${text}\n"""` }],
  });
  if (response.stop_reason === 'refusal' || response.stop_reason === 'max_tokens') return null;
  const raw = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }

  return verifyLlmAnswer(parsed, text, meta);
}

/**
 * Garde-fou : ne conserve que les citations présentes MOT POUR MOT dans l'annonce
 * et rétrograde la décision si aucune citation vérifiée ne la justifie.
 * Fonction pure (testée unitairement).
 */
export function verifyLlmAnswer(parsed, text, meta = '') {
  const haystack = norm(`${text}\n${meta}`);
  const verified = (parsed.quotes || []).filter((q) => q.text && norm(q.text).length >= 8 && haystack.includes(norm(q.text)));

  let category = ['compatible', 'verify', 'excluded'].includes(parsed.category) ? parsed.category : 'verify';
  let justification = String(parsed.justification || '');
  if (category === 'compatible' && !verified.some((q) => q.polarity === 'positive' && matchesAny(EXPLICIT_PATTERNS, q.text))) {
    category = 'verify';
    justification += ' (Rétrogradé en « à vérifier » : aucune citation vérifiée ne mentionne explicitement un statut indépendant.)';
  }
  if (category === 'excluded' && !verified.some((q) => q.polarity === 'negative' && (matchesAny(CONTRACT_PATTERNS, q.text) || matchesAny(EXCLUSION_PATTERNS, q.text)))) {
    category = 'verify';
    justification += ' (Rétrogradé en « à vérifier » : aucune citation vérifiée ne prouve un contrat salarié.)';
  }
  return {
    category,
    confidence: category === 'verify' ? 50 : 80,
    justification: `Analyse IA : ${justification}`,
    evidence: verified.map((q) => ({ quote: q.text, matches: [], signal: 'Citation vérifiée (IA)', polarity: q.polarity, origin: 'texte' })),
  };
}
