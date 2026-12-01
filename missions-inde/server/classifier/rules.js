/**
 * Moteur de classification par règles (déterministe, explicable, gratuit).
 *
 * Chaque annonce est rangée dans l'une des 3 catégories :
 *   - "compatible" : AUTO-ENTREPRENEUR ACCEPTÉ  (badge vert)
 *   - "verify"     : STATUT À VÉRIFIER          (badge orange)
 *   - "excluded"   : NON COMPATIBLE             (badge rouge)
 *
 * Principe de prudence (exigé par le cahier des charges) :
 *   - Le vert n'est attribué QUE si une mention explicite d'un statut
 *     indépendant est trouvée dans le texte réel de l'annonce
 *     (ou dans un champ structuré fourni par la source, ex. « Profession libérale »).
 *   - En cas de doute ou de signaux contradictoires → orange.
 *   - Chaque décision est accompagnée des passages exacts qui la justifient.
 */

/** @typedef {'explicit' | 'weak' | 'contract' | 'exclusion'} SignalKind */

const A = '[aàâä]';
const E = '[eéèêë]';

/**
 * Signaux POSITIFS EXPLICITES : prouvent qu'un statut indépendant est accepté.
 * @type {{id:string, re:RegExp, label:string}[]}
 */
export const EXPLICIT_PATTERNS = [
  { id: 'auto_entrepreneur', re: /\bauto[\s‑-]?entrepreneu(?:r|rs|se|ses|riat)\b/giu, label: 'Mention « auto-entrepreneur »' },
  { id: 'micro_entrepreneur', re: /\bmicro[\s‑-]?entrepr(?:eneur|eneurs|eneuse|eneuses|ise|ises)\b/giu, label: 'Mention « micro-entrepreneur / micro-entreprise »' },
  { id: 'statut_independant', re: new RegExp(`\\b(?:statut|r${E}gime|activit${E}|exercice)\\s+(?:d['’]\\s*)?(?:travailleur\\s+)?ind${E}pendant`, 'giu'), label: 'Statut indépendant mentionné' },
  { id: 'travailleur_independant', re: new RegExp(`\\btravailleu(?:r|se|rs|ses)\\s+ind${E}pendant`, 'giu'), label: 'Travailleur indépendant' },
  { id: 'en_tant_qu_independant', re: new RegExp(`\\b(?:en\\s+tant\\s+qu['’]\\s*|comme\\s+|profils?\\s+|candidats?\\s+|consultants?\\s+|formateurs?\\s+|formatrices?\\s+|prestataires?\\s+|agents?\\s+commerciaux\\s+|agents?\\s+commercia(?:l|le)\\s+|commerciaux\\s+|commercia(?:l|le)\\s+|conseill${E}re?s?\\s+|coachs?\\s+|th${E}rapeutes?\\s+|traducteurs?\\s+|traductrices?\\s+|livreurs?\\s+|coursiers?\\s+|chauffeurs?\\s+|artisans?\\s+|vendeur(?:se)?s?\\s+|n${E}gociat(?:eur|rice)s?\\s+|mandataires?\\s+)ind${E}pendante?s?\\b`, 'giu'), label: 'Profil indépendant recherché' },
  { id: 'independant_accepte', re: new RegExp(`\\bind${E}pendante?s?\\s+(?:accept${E}e?s?|bienvenue?s?|possible|${A}\\s+temps|uniquement|exclusivement)\\b`, 'giu'), label: 'Indépendants acceptés' },
  { id: 'prestataire_independant', re: new RegExp(`\\bprestataires?\\s+(?:externes?|ind${E}pendante?s?|de\\s+services?\\s+ind${E}pendante?s?)\\b`, 'giu'), label: 'Prestataire externe / indépendant' },
  { id: 'siret', re: /\b(?:(?:avoir|disposer\s+d['’]\s*|poss[ée]der|[êe]tre\s+titulaire\s+d['’]\s*|munie?s?\s+d['’]\s*|fournir|indiquer|communiquer|obtenir|cr[ée]er)\s*(?:un\s+|une\s+|le\s+|votre\s+|d['’]\s*un\s+)?(?:n°|num[ée]ro)?\s*(?:de\s+)?(?:siret|siren)\b|\b(?:siret|siren)\s+(?:obligatoire|requis|exig[ée]|indispensable|n[ée]cessaire|demand[ée]|valide|actif|en\s+cours)\b|\b(?:n°|num[ée]ro)\s+(?:de\s+)?(?:siret|siren)\s+(?:obligatoire|requis|exig[ée]|indispensable|n[ée]cessaire|demand[ée]))/giu, label: 'Numéro SIRET demandé au candidat' },
  { id: 'liberal', re: new RegExp(`\\b(?:profession|exercice|activit${E}|statut|collaborat(?:eur|rice|ion)|cabinet|installation)\\s+lib${E}rale?s?\\b|\\ben\\s+lib${E}ral\\b|\\blib${E}ral(?:e|es|aux)?\\s+(?:install${E}|exclusif|${A}\\s+temps)`, 'giu'), label: 'Exercice libéral' },
  { id: 'retrocession', re: new RegExp(`\\br${E}trocession`, 'giu'), label: 'Rétrocession d’honoraires (exercice libéral)' },
  { id: 'facturation_presta', re: /\b(?:vous\s+factur(?:ez|erez)|sur\s+facture|paiement\s+sur\s+facture|factur(?:ation|er)\s+(?:vos|de\s+vos|ses)\s+(?:prestations|heures|missions|interventions|journ[ée]es))\b/giu, label: 'Rémunération sur facture' },
  { id: 'urssaf', re: /\binscrit(?:e|s)?\s+(?:à|a)\s+l['’]\s*urssaf\b|\bimmatricul(?:é|e|ée|ation)\s+(?:au\s+rcs|au\s+rm|à\s+l['’]urssaf|a\s+l['’]urssaf)\b/giu, label: 'Immatriculation URSSAF / RCS demandée' },
  // Anglais (missions à distance publiées par des plateformes internationales)
  { id: 'independent_contractor', re: /\bindependent\s+contractors?\b/giu, label: 'Independent contractor (statut indépendant)' },
  { id: 'self_employed', re: /\bself[\s-]employed\b/giu, label: 'Self-employed (travailleur indépendant)' },
  { id: 'b2b_contract', re: /\bb2b\s+(?:contract|agreement|basis|cooperation)\b/giu, label: 'Contrat B2B (prestation entre entreprises)' },
  { id: 'own_business', re: /\b(?:your\s+own\s+(?:company|business\s+entity|legal\s+entity)|registered\s+business|sole\s+trader|sole\s+proprietor)\b/giu, label: 'Entreprise individuelle du prestataire' },
];

/**
 * Signaux POSITIFS FAIBLES : compatibles avec une prestation, mais ne
 * confirment pas l'acceptation des micro-entrepreneurs → « à vérifier ».
 */
export const WEAK_PATTERNS = [
  { id: 'freelance', re: /\bfree[\s-]?lances?\b|\bfreelancers?\b/giu, label: 'Mention « freelance »' },
  { id: 'consultant', re: /\bconsultant(?:e|s|es)?\s+(?:externes?|en\s+r[ée]gie|en\s+mission|freelance)\b/giu, label: 'Consultant externe / en mission' },
  { id: 'prestataire', re: /\bprestataires?\b/giu, label: 'Mention « prestataire »' },
  { id: 'prestation', re: /\bprestations?\s+(?:de\s+services?|intellectuelles?|ponctuelles?)\b/giu, label: 'Prestation de services' },
  { id: 'tjm', re: /\b(?:tjm|taux\s+journalier(?:\s+moyen)?|tarif\s+journalier|daily\s+rate)\b/giu, label: 'Rémunération au TJM (taux journalier)' },
  { id: 'sous_traitance', re: /\bsous[\s-]?trait(?:ant|ants|ance)\b/giu, label: 'Sous-traitance' },
  { id: 'portage', re: /\bportage\s+salarial\b/giu, label: 'Portage salarial (statut différent de la micro-entreprise)' },
  { id: 'honoraires', re: /\bhonoraires\b/giu, label: 'Rémunération en honoraires' },
  { id: 'commission', re: /\b(?:r[ée]mun[ée]ration\s+(?:à\s+la|a\s+la)\s+commission|commissions?\s+sur\s+(?:ventes?|chiffre))\b/giu, label: 'Rémunération à la commission' },
  { id: 'marche_public', re: /\bavis\s+de\s+march[ée]\b|\bmarch[ée]\s+public\b|\bproc[ée]dure\s+adapt[ée]e\b/giu, label: 'Marché public (ouvert à tout opérateur économique)' },
  { id: 'contractor', re: /\bcontractors?\b|\bcontract\s+(?:role|position|basis|work|job)\b|\bfreelance\s+contract\b/giu, label: 'Contractor / contrat de prestation' },
];

/** Signaux de CONTRAT SALARIÉ (CDI, CDD, intérim…) */
export const CONTRACT_PATTERNS = [
  { id: 'cdi', re: /\bCDI\b|\bcontrat\s+(?:à|a)\s+dur[ée]e\s+ind[ée]termin[ée]e\b/gu, label: 'Contrat CDI' },
  { id: 'cdd', re: /\bCDD\b|\bcontrat\s+(?:à|a)\s+dur[ée]e\s+d[ée]termin[ée]e\b/gu, label: 'Contrat CDD' },
  { id: 'interim', re: /\bint[ée]rim(?:aire|aires)?\b|\btravail\s+temporaire\b|\bmission\s+d['’]\s*int[ée]rim\b/giu, label: 'Intérim / travail temporaire' },
  { id: 'apprentissage', re: /\b(?:alternance|alternant(?:e|s)?|apprentissage|apprenti(?:e|s)?|contrat\s+de\s+professionnalisation)\b/giu, label: 'Alternance / apprentissage' },
  { id: 'stage', re: /\bstage\s+(?:de\s+fin\s+d['’][ée]tudes|conventionn[ée]|de\s+\d+\s+mois)\b|\bstagiaire\b|\bconvention\s+de\s+stage\b/giu, label: 'Stage' },
  { id: 'salarie', re: /\b(?:statut|poste|emploi|contrat)\s+(?:de\s+)?salari[ée]e?\b|\ben\s+tant\s+que\s+salari[ée]e?\b|\bcontrat\s+de\s+travail\b/giu, label: 'Poste salarié' },
  { id: 'fonction_publique', re: /\bfonctionnaire\b|\btitulaire\s+de\s+la\s+fonction\s+publique\b|\bcontractuel(?:le)?\s+de\s+la\s+fonction\s+publique\b/giu, label: 'Fonction publique' },
  { id: 'saisonnier', re: /\bcontrat\s+saisonnier\b|\bemploi\s+saisonnier\b/giu, label: 'Contrat saisonnier' },
  { id: 'employee_en', re: /\bfull[\s-]?time\s+(?:employee|employment|permanent|position\s+as\s+an?\s+employee)\b|\bpermanent\s+(?:position|role|contract|employment|employee)\b|\bas\s+an?\s+employee\b|\bW-?2\s+(?:only|employee|position)\b/giu, label: 'Poste salarié (employee)' },
];

/** Signaux d'EXCLUSION : l'annonce refuse explicitement les indépendants. */
export const EXCLUSION_PATTERNS = [
  { id: 'pas_de_freelance', re: /\b(?:pas\s+de|aucun(?:e)?|sans)\s+(?:freelances?|ind[ée]pendants?|auto[\s-]?entrepreneurs?|micro[\s-]?entrepreneurs?|sous[\s-]?traitants?|prestataires?)\b/giu, label: 'Indépendants refusés' },
  { id: 'freelance_abstenir', re: /\b(?:freelances?|ind[ée]pendants?|auto[\s-]?entrepreneurs?|micro[\s-]?entrepreneurs?|sous[\s-]?traitants?|cabinets?|ssii|esn)\s+(?:s['’]\s*abstenir|non\s+accept[ée]s?|ne\s+sont\s+pas\s+accept[ée]s?|exclus|refus[ée]s)\b/giu, label: 'Indépendants refusés' },
  { id: 'non_ouvert', re: /\b(?:non|pas)\s+ouvert\s+aux\s+(?:freelances?|ind[ée]pendants?|auto[\s-]?entrepreneurs?|prestataires?)\b/giu, label: 'Poste non ouvert aux indépendants' },
  { id: 'no_contractors_en', re: /\bno\s+(?:freelancers|contractors|agencies\s+or\s+freelancers)\b|\bnot\s+(?:open\s+to|for)\s+(?:freelancers|contractors)\b|\bthis\s+is\s+not\s+a\s+(?:contract|freelance)\s+(?:role|position)\b/giu, label: 'Freelances / contractors refusés' },
];

// En JavaScript, \b ne reconnaît pas les lettres accentuées (« accepté » échouerait).
// On remplace donc chaque \b par une frontière de mot compatible Unicode.
const UNICODE_BOUNDARY = '(?:(?<=[\\p{L}\\p{N}])(?![\\p{L}\\p{N}])|(?<![\\p{L}\\p{N}])(?=[\\p{L}\\p{N}]))';
for (const group of [EXPLICIT_PATTERNS, WEAK_PATTERNS, CONTRACT_PATTERNS, EXCLUSION_PATTERNS]) {
  for (const p of group) {
    const flags = p.re.flags.includes('u') ? p.re.flags : p.re.flags + 'u';
    p.re = new RegExp(p.re.source.replaceAll('\\b', UNICODE_BOUNDARY), flags);
  }
}

const OPTIONAL_BEFORE_RE = /(?:possibilit[ée]s?\s+d['’]?\s*(?:[ée]volution\s+(?:vers|en)\s+)?(?:un\s+)?|pouvant\s+d[ée]boucher\s+sur\s+(?:un\s+)?|[ée]volution\s+(?:vers|en)\s+(?:un\s+)?|puis\s+(?:un\s+)?|à\s+terme\s+(?:un\s+)?|potential(?:ly)?\s+(?:leading\s+to\s+)?(?:a\s+)?|possibility\s+of\s+(?:a\s+)?|could\s+(?:lead|convert)\s+(?:to|into)\s+(?:a\s+)?|then\s+(?:discussion\s+of\s+)?|→\s*|->\s*|conversion\s+(?:to|en|vers)\s+(?:a\s+|un\s+)?|pr[ée]-?embauche\s+(?:en\s+)?)$/iu;
const OPTIONAL_AFTER_RE = /^\s*(?:possible|envisageable|envisag[ée]e?|n[ée]gociable|negotiable|possible\s+à\s+terme|à\s+terme|ult[ée]rieurement|later|possible\s+later|after\s+(?:the\s+)?(?:trial|initial)|apr[èe]s\s+(?:la\s+)?(?:p[ée]riode|mission))/iu;

/** Petits mots qui indiquent une ALTERNATIVE (« CDI ou freelance », « CDI/indépendant »). */
const ALTERNATIVE_RE = /^[\s,;:()\-–—]*(?:ou|or|\/|et\/ou|voire|possible\s+en|possibilit[ée]\s+de|ou\s+bien|ainsi\s+que|accept[ée]s?)[\s,;:()\-–—]*$/iu;

/**
 * Extrait la phrase contenant la correspondance (bornée à ~260 caractères).
 */
export function extractSnippet(text, index, length) {
  const MAX = 130;
  let start = index;
  let end = index + length;
  const stopChars = /[.!?\n•·;]/u;
  while (start > 0 && index - start < MAX && !stopChars.test(text[start - 1])) start--;
  while (end < text.length && end - (index + length) < MAX && !stopChars.test(text[end])) end++;
  if (end < text.length && /[.!?]/u.test(text[end])) end++;
  let snippet = text.slice(start, end).replace(/\s+/gu, ' ').trim();
  if (start > 0 && index - start >= MAX) snippet = '… ' + snippet;
  if (end < text.length && end - (index + length) >= MAX) snippet = snippet + ' …';
  return snippet;
}

function findAll(patterns, text, kind, origin) {
  const hits = [];
  for (const p of patterns) {
    p.re.lastIndex = 0;
    let m;
    while ((m = p.re.exec(text)) !== null) {
      hits.push({ kind, id: p.id, label: p.label, index: m.index, length: m[0].length, match: m[0], origin });
      if (m[0].length === 0) p.re.lastIndex++;
    }
  }
  return hits;
}

/** Deux signaux sont-ils présentés comme une alternative (« CDI ou freelance ») ? */
function isAlternative(text, a, b) {
  const [first, second] = a.index < b.index ? [a, b] : [b, a];
  const gapStart = first.index + first.length;
  const gap = text.slice(gapStart, second.index);
  if (gap.length > 40) return false;
  if (ALTERNATIVE_RE.test(gap)) return true;
  // « CDI, CDD ou freelance » : on accepte une petite énumération qui contient « ou ».
  return /(?:^|[\s,])(?:ou|or)(?:[\s,]|$)|\//u.test(gap) && gap.length <= 25;
}

/**
 * Classe une annonce.
 *
 * @param {object} offer
 * @param {string} offer.title
 * @param {string} offer.description   texte brut (sans HTML)
 * @param {{label:string, value:string, signal?:'contract'|'explicit'|'weak'}[]} [offer.metaSignals]
 *        champs structurés fournis par la source (ex : type de contrat France Travail)
 * @returns {{category:'compatible'|'verify'|'excluded', confidence:number, justification:string, evidence:object[]}}
 */
export function classifyWithRules(offer) {
  const text = `${offer.title || ''}\n${offer.description || ''}`;
  const meta = offer.metaSignals || [];

  const hits = [
    ...findAll(EXPLICIT_PATTERNS, text, 'explicit', 'texte'),
    ...findAll(WEAK_PATTERNS, text, 'weak', 'texte'),
    ...findAll(CONTRACT_PATTERNS, text, 'contract', 'texte'),
    ...findAll(EXCLUSION_PATTERNS, text, 'exclusion', 'texte'),
  ];

  // Une même zone de texte ne compte qu'une fois : « prestataire indépendant »
  // est un signal explicite, pas aussi un signal faible « prestataire ».
  // Idem : « pas de freelance » est une exclusion, pas un signal « freelance ».
  // Un contrat salarié présenté comme une simple évolution possible (« possibilité de CDI à terme »,
  // « freelance → permanent role negotiable ») n'est pas une exigence : on l'ignore pour la décision.
  for (const h of hits) {
    if (h.kind !== 'contract') continue;
    const before = text.slice(Math.max(0, h.index - 45), h.index);
    const after = text.slice(h.index + h.length, h.index + h.length + 35);
    if (OPTIONAL_BEFORE_RE.test(before) || OPTIONAL_AFTER_RE.test(after)) h.kind = 'optional';
  }

  const strong = hits.filter((h) => h.kind === 'explicit' || h.kind === 'exclusion');
  const overlaps = (a, b) => a.index < b.index + b.length && b.index < a.index + a.length;
  const filtered = hits.filter((h) => {
    if (h.kind === 'weak') return !strong.some((s) => overlaps(s, h));
    if (h.kind === 'explicit') return !hits.some((x) => x.kind === 'exclusion' && overlaps(x, h));
    return true;
  });

  // Signaux issus des métadonnées structurées de la source.
  const metaHits = meta
    .filter((m) => m.signal)
    .map((m) => ({ kind: m.signal, id: `meta_${m.signal}`, label: m.label, match: m.value, origin: 'métadonnée', quote: `${m.label} : ${m.value}` }));

  const explicit = filtered.filter((h) => h.kind === 'explicit').concat(metaHits.filter((h) => h.kind === 'explicit'));
  const weak = filtered.filter((h) => h.kind === 'weak').concat(metaHits.filter((h) => h.kind === 'weak'));
  const contractText = filtered.filter((h) => h.kind === 'contract');
  const contractMeta = metaHits.filter((h) => h.kind === 'contract');
  const contract = contractText.concat(contractMeta);
  const exclusion = filtered.filter((h) => h.kind === 'exclusion');

  const altPairs = (positives) =>
    positives.some((p) => p.origin === 'texte' && contractText.some((c) => isAlternative(text, p, c)));

  let category;
  let confidence;
  let reason;

  if (exclusion.length) {
    category = 'excluded';
    confidence = 90;
    reason = 'L’annonce indique explicitement que les indépendants / freelances ne sont pas acceptés.';
  } else if (explicit.length) {
    if (!contract.length) {
      category = 'compatible';
      confidence = explicit.length >= 2 ? 92 : 80;
      reason = 'L’annonce mentionne explicitement un statut indépendant (auto/micro-entrepreneur, indépendant, libéral, SIRET…) et n’exige aucun contrat salarié.';
    } else if (altPairs(explicit)) {
      category = 'compatible';
      confidence = 75;
      reason = 'L’annonce propose un contrat salarié OU un statut indépendant explicitement cité : les auto-entrepreneurs peuvent candidater.';
    } else {
      category = 'verify';
      confidence = 55;
      reason = 'Signaux contradictoires : un statut indépendant est cité, mais un contrat salarié est aussi mentionné. Vérifiez les conditions auprès du recruteur.';
    }
  } else if (weak.length) {
    if (contractMeta.length && !altPairs(weak)) {
      category = 'excluded';
      confidence = 85;
      reason = 'Le type de contrat officiel de l’annonce est un contrat salarié ; les mots « consultant », « prestataire »… décrivent ici le métier, pas le statut.';
    } else if (contractText.length && !altPairs(weak)) {
      category = 'excluded';
      confidence = 70;
      reason = 'L’annonce exige un contrat salarié (CDI, CDD, intérim, stage…). Aucune ouverture explicite aux indépendants.';
    } else {
      category = 'verify';
      confidence = contract.length ? 45 : 55;
      const clues = [...new Set(weak.map((w) => w.label.replace(/\s*\(.*\)$/, '').replace(/^Mention /, '')))].slice(0, 3).join(', ');
      reason = contract.length
        ? `L’annonce évoque une prestation (${clues}) en alternative à un contrat salarié, sans confirmer l’acceptation des micro-entrepreneurs.`
        : `Indices de prestation trouvés (${clues}), mais aucune confirmation explicite que les micro-entrepreneurs sont acceptés. Vérifiez auprès du recruteur.`;
    }
  } else if (contract.length) {
    category = 'excluded';
    confidence = contractMeta.length ? 90 : 75;
    reason = 'L’annonce correspond à un contrat salarié (CDI, CDD, intérim, alternance…) incompatible avec une prestation indépendante.';
  } else {
    category = 'verify';
    confidence = 30;
    reason = 'L’annonce ne précise pas le statut attendu. Par prudence, elle est classée « à vérifier ».';
  }

  // Passages justificatifs (dédoublonnés, ordonnés par importance).
  const optional = filtered.filter((h) => h.kind === 'optional').map((h) => ({ ...h, label: `${h.label} (évolution possible, non exigée)` }));
  const order = { exclusion: 0, explicit: 1, contract: 2, weak: 3, optional: 4 };
  const relevant = [...exclusion, ...explicit, ...contract, ...weak, ...optional].sort((a, b) => order[a.kind] - order[b.kind]);
  const seen = new Map();
  const evidence = [];
  for (const h of relevant) {
    const quote = h.quote || extractSnippet(text, h.index, h.length);
    const key = quote.toLowerCase();
    if (seen.has(key)) {
      // Même phrase, autre signal : on complète l'étiquette existante.
      const ev = seen.get(key);
      if (!ev.signal.includes(h.label)) ev.signal += ` + ${h.label}`;
      if (!ev.matches.includes(h.match)) ev.matches.push(h.match);
      continue;
    }
    if (evidence.length >= 6) continue;
    const ev = {
      quote,
      matches: [h.match],
      signal: h.label,
      polarity: h.kind === 'explicit' ? 'positive' : h.kind === 'weak' || h.kind === 'optional' ? 'neutral' : 'negative',
      origin: h.origin,
    };
    seen.set(key, ev);
    evidence.push(ev);
  }

  return { category, confidence, justification: reason, evidence };
}

export const CATEGORY_LABELS = {
  compatible: 'Auto-entrepreneur accepté',
  verify: 'Statut à vérifier',
  excluded: 'Non compatible',
};
