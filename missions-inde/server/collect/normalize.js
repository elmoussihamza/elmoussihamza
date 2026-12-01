/**
 * Fonctions de normalisation communes à toutes les sources :
 * nettoyage HTML, mode de travail (sur site / hybride / télétravail),
 * rémunération, durée, secteur, compétences et empreinte anti-doublons.
 */
import crypto from 'node:crypto';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', eacute: 'é', egrave: 'è', ecirc: 'ê', agrave: 'à', acirc: 'â', ccedil: 'ç', ocirc: 'ô', ucirc: 'û', ugrave: 'ù', icirc: 'î', iuml: 'ï', euml: 'ë', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', hellip: '…', ndash: '–', mdash: '—', euro: '€', laquo: '«', raquo: '»', oelig: 'œ', bull: '•' };

/** Convertit du HTML en texte brut lisible (aucun HTML n'est jamais stocké → pas de XSS). */
export function htmlToText(html) {
  if (!html) return '';
  return String(html)
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\s*li[^>]*>/gi, '\n• ')
    .replace(/<\s*\/\s*(p|div|h[1-6]|ul|ol|tr|section|article)\s*>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/[ \t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Détecte le mode de travail.
 * @returns {'onsite'|'hybrid'|'remote'|'unknown'}
 */
export function detectWorkMode(text, { defaultMode = 'unknown' } = {}) {
  const t = (text || '').toLowerCase();
  const full = /(100\s?%|full|totalement|enti[èe]rement|complet)\s*(en\s+)?(t[ée]l[ée]travail|remote|à distance|a distance)|t[ée]l[ée]travail\s+(total|complet|à 100|a 100|int[ée]gral)|full[\s-]remote|fully remote|remote[\s-]first|100\s?%\s*remote|mission\s+(?:à|a)\s+distance|travail\s+(?:à|a)\s+distance\s+(?:uniquement|exclusivement)/;
  const hybrid = /hybride|hybrid|t[ée]l[ée]travail\s+(partiel|possible|occasionnel|\d\s?(j|jours?)|jusqu)|\d\s?(j|jours?)\s+(de\s+)?t[ée]l[ée]travail|remote\s+partiel|\d\s?(jours?|days?)\s+(sur site|on[\s-]site|au bureau|in office)|partiellement\s+(?:à|a)\s+distance/;
  // « mission en télétravail » (sans « partiel », « 2 jours »…) = entièrement à distance
  const enRemote = /\ben\s+(?:t[ée]l[ée]travail|remote)\b(?!\s*(?:partiel|possible|occasionnel|ponctuel|\d|jusqu|certains|quelques|une\s+partie))/;
  if (full.test(t) || (enRemote.test(t) && !hybrid.test(t))) return 'remote';
  if (hybrid.test(t)) return 'hybrid';
  if (/\bt[ée]l[ée]travail\b|\bremote\b/.test(t)) return defaultMode === 'onsite' ? 'hybrid' : defaultMode === 'unknown' ? 'hybrid' : defaultMode;
  return defaultMode;
}

const PERIOD_TO_DAYS = { hour: 1 / 7, day: 1, week: 5, month: 21.67, year: 218 };

/**
 * Convertit une rémunération en TJM équivalent (€/jour) pour pouvoir filtrer
 * des offres exprimées en heure, jour, mois ou année.
 */
export function toDailyRate(amount, period) {
  if (amount == null || !period || !PERIOD_TO_DAYS[period]) return null;
  return Math.round(amount / PERIOD_TO_DAYS[period]);
}

const num = (s) => Number(String(s).replace(/\s| | /g, '').replace(',', '.'));

/**
 * Extrait une rémunération d'un texte libre (« TJM 450 € », « 25 €/h », « Mensuel de 2000 Euros à 2500 Euros »).
 * @returns {{min:number|null,max:number|null,period:string|null,currency:string|null,label:string|null}}
 */
export function parseRate(text) {
  const empty = { min: null, max: null, period: null, currency: null, label: null };
  if (!text) return empty;
  const t = String(text);
  const AMOUNT = '(\\d{1,3}(?:[\\s\\u202f\\u00a0]?\\d{3})*(?:[.,]\\d{1,2})?)';
  // France Travail : « Mensuel de 2000.00 Euros à 2500.00 Euros sur 12 mois », « Horaire de 11.88 Euros »
  let m = t.match(new RegExp(`(horaire|journalier|mensuel|annuel)\\s+de\\s+${AMOUNT}\\s*(?:euros?|€)(?:\\s+(?:à|a)\\s+${AMOUNT}\\s*(?:euros?|€))?`, 'i'));
  if (m) {
    const period = { horaire: 'hour', journalier: 'day', mensuel: 'month', annuel: 'year' }[m[1].toLowerCase()];
    return { min: num(m[2]), max: m[3] ? num(m[3]) : num(m[2]), period, currency: 'EUR', label: m[0] };
  }
  // TJM / taux journalier
  m = t.match(new RegExp(`(?:tjm|taux\\s+journalier(?:\\s+moyen)?|tarif\\s+journalier)\\s*(?:de|:|entre|jusqu['’]?(?:à|a))?\\s*${AMOUNT}\\s*(?:€|euros?|eur)?(?:\\s*(?:-|à|a|et)\\s*${AMOUNT}\\s*(?:€|euros?|eur)?)?`, 'i'));
  if (m) return { min: num(m[1]), max: m[2] ? num(m[2]) : num(m[1]), period: 'day', currency: 'EUR', label: m[0].trim() };
  // Montant suivi d'une période : « 450 €/jour », « 25€ de l'heure », « 3 000 € par mois »
  m = t.match(new RegExp(`${AMOUNT}\\s*(?:€|euros?|eur)(?:\\s*(?:-|à|a)\\s*${AMOUNT}\\s*(?:€|euros?|eur)?)?\\s*(?:ht\\s*)?(?:\\/|par|de\\s+l['’]|l['’]|per)\\s*(heure|h|jour|j|journ[ée]e|day|mois|month|an|ann[ée]e|year)\\b`, 'i'));
  if (m) {
    const p = m[3].toLowerCase();
    const period = /^(heure|h)$/.test(p) ? 'hour' : /^(jour|j|journ[ée]e|day)$/.test(p) ? 'day' : /^(mois|month)$/.test(p) ? 'month' : 'year';
    const min = num(m[1]);
    const max = m[2] ? num(m[2]) : min;
    if (min > 0 && min < 1_000_000) return { min, max, period, currency: 'EUR', label: m[0].trim() };
  }
  return empty;
}

/**
 * Extrait une durée de mission (« mission de 6 mois », « 3 semaines »).
 * @returns {{label:string|null, days:number|null}}
 */
export function parseDuration(text) {
  if (!text) return { label: null, days: null };
  const m = String(text).match(/(?:mission|dur[ée]e|contrat|projet|engagement|duration|pour)\s*(?:de|d['’]une\s+dur[ée]e\s+de|:|of|estim[ée]e?\s+(?:à|a))?\s*(\d{1,3})\s*(jours?|j\b|semaines?|mois|ans?|days?|weeks?|months?|years?)/i);
  if (!m) {
    if (/\b(?:mission\s+ponctuelle|one[\s-]off|ponctuel(?:le)?)\b/i.test(text)) return { label: 'Mission ponctuelle', days: 5 };
    if (/\b(?:long(?:ue)?\s+dur[ée]e|long[\s-]term)\b/i.test(text)) return { label: 'Longue durée', days: 240 };
    return { label: null, days: null };
  }
  const n = Number(m[1]);
  const unit = m[2].toLowerCase();
  const factor = /^(jours?|j|days?)$/.test(unit) ? 1 : /^(semaines?|weeks?)$/.test(unit) ? 7 : /^(mois|months?)$/.test(unit) ? 30 : 365;
  if (n <= 0 || n * factor > 3650) return { label: null, days: null };
  return { label: `${n} ${unit}`, days: n * factor };
}

/** Secteurs proposés dans les filtres (libellés en français). */
export const SECTORS = {
  informatique: 'Informatique & développement',
  data_ia: 'Data, IA & Data Science',
  design: 'Graphisme, design & création',
  marketing: 'Marketing, communication & rédaction',
  commerce: 'Commerce, vente & immobilier',
  conseil: 'Conseil, gestion & finance',
  formation: 'Formation & enseignement',
  sante: 'Santé & bien-être',
  services_personne: 'Services à la personne',
  nettoyage: 'Nettoyage & entretien',
  batiment: 'Bâtiment & travaux',
  plomberie_elec: 'Plomberie, électricité & énergie',
  transport: 'Transport, livraison & logistique',
  hotellerie: 'Hôtellerie, restauration & événementiel',
  industrie: 'Industrie & maintenance',
  agriculture: 'Agriculture & espaces verts',
  juridique: 'Juridique & administratif',
  traduction: 'Traduction & langues',
  autre: 'Autres secteurs',
};

/** Ordre important : les règles les plus spécifiques d'abord. */
const SECTOR_RULES = [
  ['data_ia', /\b(data\s*scien|data\s*engineer|data\s*analyst|machine\s*learning|deep\s*learning|intelligence\s+artificielle|\bia\b|\bai\b|llm|nlp|computer\s+vision|big\s*data|mlops|annotat|ai\s+train)/i],
  ['informatique', /\b(d[ée]velopp|developer|software|logiciel|full[\s-]?stack|front[\s-]?end|back[\s-]?end|devops|cloud|java\b|python|javascript|react|angular|php|wordpress|web\b|site\s+(?:web|internet)|informatique|syst[èe]mes?\s+(?:et|&)\s+r[ée]seaux|cyber|s[ée]curit[ée]\s+informatique|sap\b|erp|admin(?:istrateur)?\s+sys|int[ée]grateur|qa\b|testeur|scrum|product\s+owner|it\s+support|technicien\s+informatique)/i],
  ['design', /\b(graphis|designer|design\b|ux|ui\b|illustrat|motion|vid[ée]o|photograph|mont(?:eur|age)\s+vid|infograph|3d\b|direct(?:eur|rice)\s+artistique)/i],
  ['marketing', /\b(marketing|communication|community\s+manager|r[ée]seaux\s+sociaux|social\s+media|seo|sea\b|r[ée]dact|copywrit|content|contenu|growth|relations?\s+presse|journalis)/i],
  ['traduction', /\b(tradu|interpr[èe]te|translat|localis|langue\s+des\s+signes)/i],
  ['formation', /\b(formateur|formatrice|formation|enseign|professeur|cours\s+particuliers|tuteur|coach\s+scolaire|soutien\s+scolaire|trainer)/i],
  ['batiment', /\b(b[âa]timent|btp|ma[çc]on|menuisi|charpent|couvreur|peintre\s+en\s+b[âa]timent|peinture|carrel|pl[âa]tr|plaquiste|r[ée]novation|travaux|chantier|serrur|fa[çc]ad|architecte|conducteur\s+de\s+travaux|g[ée]om[èe]tre|[ée]conomiste\s+de\s+la\s+construction|bureau\s+d['’][ée]tudes|coordinat\w*\s+(?:en\s+mati[èe]re\s+de\s+)?(?:sps|s[ée]curit[ée])|ma[îi]trise\s+d['’]oeuvre|ma[îi]trise\s+d['’]œuvre|multiservices|bricol)/i],
  ['sante', /\b(infirmi|m[ée]decin|kin[ée]|ost[ée]opathe|psycholog|orthophon|sage[\s-]femme|dentist|pharmac|sant[ée]|param[ée]dical|di[ée]t[ée]ticien|sophrolog|naturopath|masseu|bien[\s-][êe]tre|esth[ée]tic|coiff)/i],
  ['services_personne', /\b(aide\s+(?:à|a)\s+domicile|auxiliaire\s+de\s+vie|garde\s+d['’]enfants|baby[\s-]?sitt|assistante?\s+maternelle|services?\s+(?:à|a)\s+la\s+personne|aide\s+m[ée]nag|accompagnement\s+(?:de\s+)?personnes|petsitt|garde\s+d['’]animaux|dog[\s-]?sitt|soutien\s+aux\s+seniors)/i],
  ['nettoyage', /\b(nettoyage|m[ée]nage|entretien\s+des\s+locaux|propret[ée]|agent\s+d['’]entretien|laveur|vitres|cleaning)/i],
  ['plomberie_elec', /\b(plomb|chauffag|[ée]lectricien|[ée]lectricit[ée]|climatisation|frigorist|photovolta|panneaux\s+solaires|pompe\s+[àa]\s+chaleur|cvc|g[ée]nie\s+climatique|domotique)/i],
  ['transport', /\b(livr|coursier|chauffeur|transport|logisti|vtc|taxi|d[ée]m[ée]nag|manutention|cariste|messagerie|delivery|driver)/i],
  ['hotellerie', /\b(cuisin|chef\s+de\s+partie|serveu|barman|h[ôo]tel|restaura|traiteur|[ée]v[ée]nementiel|animat|dj\b|wedding|mariage)/i],
  ['commerce', /\b(commercial|vente|vendeu|business\s+develop|sales|immobili|n[ée]gociat|conseiller\s+en\s+immobilier|mandataire|agent\s+commercial|t[ée]l[ée]conseil|t[ée]l[ée]prospect|account\s+(?:manager|executive)|vdi\b)/i],
  ['juridique', /\b(juridique|juriste|avocat|notaire|huissier|paralegal|assistante?\s+administrati|secr[ée]tari|assistant(?:e)?\s+de\s+direction|office\s+manager|saisie\s+de\s+donn)/i],
  ['conseil', /\b(conseil|consultant|comptab|expert[\s-]comptable|finance|gestion|audit|contr[ôo]le\s+de\s+gestion|ressources\s+humaines|\brh\b|recrut|paie|chef\s+de\s+projet|project\s+manager|amo\b|assistance\s+(?:à|a)\s+ma[îi]trise\s+d['’]ouvrage|strat[ée]gi|accountant|bookkeep)/i],
  ['industrie', /\b(industri|maintenance|m[ée]cani|usinage|soudeu|technicien\s+de\s+maintenance|production|qualit[ée]|automatism|chaudronn|[ée]lectrotechni|a[ée]ronautique)/i],
  ['agriculture', /\b(agricol|agricult|paysag|jardin|espaces?\s+verts|[ée]lagu|viticul|vendange|mara[îi]ch|horticul|[ée]levage|forestier)/i],
];

/** Secteur à partir du code ROME France Travail (lettre = grand domaine). */
const ROME_SECTORS = {
  A: 'agriculture', B: 'design', C: 'commerce', D: 'commerce', E: 'marketing', F: 'batiment', G: 'hotellerie',
  H: 'industrie', I: 'industrie', J: 'sante', K: 'services_personne', L: 'hotellerie', M: 'conseil', N: 'transport',
};

/**
 * Déduit le secteur : d'abord le titre (le plus fiable), puis le code ROME, puis la description.
 */
export function detectSector({ title = '', description = '', romeCode = '', hints = '' }) {
  for (const [sector, re] of SECTOR_RULES) if (re.test(title)) return sector;
  if (romeCode) {
    if (/^M18/.test(romeCode)) return 'informatique';
    if (/^K22/.test(romeCode)) return 'nettoyage';
    if (/^K21/.test(romeCode)) return 'formation';
    if (/^F16(0[3-9]|10)/.test(romeCode)) return 'plomberie_elec';
    if (/^E11/.test(romeCode)) return 'marketing';
    if (/^K12/.test(romeCode)) return 'services_personne';
    const s = ROME_SECTORS[romeCode[0]];
    if (s) return s;
  }
  for (const [sector, re] of SECTOR_RULES) if (re.test(hints)) return sector;
  const head = description.slice(0, 600);
  for (const [sector, re] of SECTOR_RULES) if (re.test(head)) return sector;
  return 'autre';
}

/** Compétences : dictionnaire de technologies + compétences fournies par la source. */
const SKILL_WORDS = ['JavaScript', 'TypeScript', 'React', 'Angular', 'Vue.js', 'Node.js', 'Python', 'Django', 'Flask', 'Java', 'Spring', 'PHP', 'Symfony', 'Laravel', 'WordPress', 'C#', '.NET', 'Go', 'Rust', 'Ruby', 'Swift', 'Kotlin', 'Flutter', 'SQL', 'PostgreSQL', 'MySQL', 'MongoDB', 'AWS', 'Azure', 'GCP', 'Docker', 'Kubernetes', 'Terraform', 'Linux', 'Git', 'Figma', 'Photoshop', 'Illustrator', 'InDesign', 'After Effects', 'Premiere Pro', 'Canva', 'SEO', 'Google Ads', 'Excel', 'Power BI', 'Tableau', 'SAP', 'Salesforce', 'Machine Learning', 'Deep Learning', 'TensorFlow', 'PyTorch', 'LLM', 'NLP', 'Spark', 'Shopify', 'Permis B', 'CACES', 'Habilitation électrique', 'Anglais'];
const SKILL_RES = SKILL_WORDS.map((w) => [w, new RegExp(`(?<![\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'iu')]);

export function extractSkills(text, provided = []) {
  const out = new Map();
  for (const s of provided) {
    const v = String(s || '').trim();
    if (v && v.length <= 80) out.set(v.toLowerCase(), v);
  }
  for (const [word, re] of SKILL_RES) if (re.test(text)) out.set(word.toLowerCase(), word);
  return [...out.values()].slice(0, 20);
}

const normKey = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\(?\b(h\/f|f\/h|m\/f|f\/m|h\/f\/x)\b\)?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Empreinte utilisée pour détecter la même annonce publiée sur plusieurs sources. */
export function fingerprint({ title, company, city }) {
  return crypto.createHash('sha1').update(`${normKey(title)}|${normKey(company)}|${normKey(city)}`).digest('hex').slice(0, 20);
}

export function contentHash(...parts) {
  return crypto.createHash('sha1').update(parts.join('\u0000')).digest('hex').slice(0, 20);
}

/** Les zones « Europe / EMEA / Worldwide » incluent la France pour les missions à distance. */
export function remoteOpenToFrance(locationText) {
  if (!locationText) return true; // Pas de restriction indiquée → ouvert à tous.
  const t = String(locationText).toLowerCase();
  return /(france|french|europe|european|emea|eu\b|worldwide|anywhere|global|world|cet|cest|gmt\+1|international|remote\s*$)/.test(t);
}
