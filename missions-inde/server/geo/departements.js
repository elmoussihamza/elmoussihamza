/**
 * Départements français : nom, région et coordonnées (approximatives) du chef-lieu.
 * Utilisé lorsque la source ne fournit que le département (ex : marchés publics BOAMP).
 * La précision est alors indiquée « département » dans l'interface.
 */
export const DEPARTEMENTS = {
  '01': ['Ain', 'Auvergne-Rhône-Alpes', 46.205, 5.226], '02': ['Aisne', 'Hauts-de-France', 49.564, 3.62],
  '03': ['Allier', 'Auvergne-Rhône-Alpes', 46.566, 3.333], '04': ['Alpes-de-Haute-Provence', "Provence-Alpes-Côte d'Azur", 44.092, 6.236],
  '05': ['Hautes-Alpes', "Provence-Alpes-Côte d'Azur", 44.559, 6.079], '06': ['Alpes-Maritimes', "Provence-Alpes-Côte d'Azur", 43.71, 7.262],
  '07': ['Ardèche', 'Auvergne-Rhône-Alpes', 44.735, 4.599], '08': ['Ardennes', 'Grand Est', 49.762, 4.726],
  '09': ['Ariège', 'Occitanie', 42.965, 1.607], '10': ['Aube', 'Grand Est', 48.297, 4.074],
  '11': ['Aude', 'Occitanie', 43.213, 2.349], '12': ['Aveyron', 'Occitanie', 44.35, 2.575],
  '13': ['Bouches-du-Rhône', "Provence-Alpes-Côte d'Azur", 43.296, 5.37], '14': ['Calvados', 'Normandie', 49.183, -0.37],
  '15': ['Cantal', 'Auvergne-Rhône-Alpes', 44.926, 2.444], '16': ['Charente', 'Nouvelle-Aquitaine', 45.648, 0.156],
  '17': ['Charente-Maritime', 'Nouvelle-Aquitaine', 46.16, -1.151], '18': ['Cher', 'Centre-Val de Loire', 47.081, 2.399],
  '19': ['Corrèze', 'Nouvelle-Aquitaine', 45.267, 1.772], '2A': ['Corse-du-Sud', 'Corse', 41.919, 8.738],
  '2B': ['Haute-Corse', 'Corse', 42.697, 9.451], '21': ["Côte-d'Or", 'Bourgogne-Franche-Comté', 47.322, 5.041],
  '22': ["Côtes-d'Armor", 'Bretagne', 48.514, -2.765], '23': ['Creuse', 'Nouvelle-Aquitaine', 46.171, 1.871],
  '24': ['Dordogne', 'Nouvelle-Aquitaine', 45.184, 0.721], '25': ['Doubs', 'Bourgogne-Franche-Comté', 47.238, 6.024],
  '26': ['Drôme', 'Auvergne-Rhône-Alpes', 44.933, 4.892], '27': ['Eure', 'Normandie', 49.024, 1.151],
  '28': ['Eure-et-Loir', 'Centre-Val de Loire', 48.446, 1.489], '29': ['Finistère', 'Bretagne', 47.996, -4.102],
  '30': ['Gard', 'Occitanie', 43.837, 4.36], '31': ['Haute-Garonne', 'Occitanie', 43.605, 1.444],
  '32': ['Gers', 'Occitanie', 43.646, 0.586], '33': ['Gironde', 'Nouvelle-Aquitaine', 44.838, -0.579],
  '34': ['Hérault', 'Occitanie', 43.611, 3.877], '35': ['Ille-et-Vilaine', 'Bretagne', 48.117, -1.678],
  '36': ['Indre', 'Centre-Val de Loire', 46.811, 1.691], '37': ['Indre-et-Loire', 'Centre-Val de Loire', 47.394, 0.685],
  '38': ['Isère', 'Auvergne-Rhône-Alpes', 45.188, 5.724], '39': ['Jura', 'Bourgogne-Franche-Comté', 46.674, 5.555],
  '40': ['Landes', 'Nouvelle-Aquitaine', 43.89, -0.5], '41': ['Loir-et-Cher', 'Centre-Val de Loire', 47.586, 1.336],
  '42': ['Loire', 'Auvergne-Rhône-Alpes', 45.44, 4.387], '43': ['Haute-Loire', 'Auvergne-Rhône-Alpes', 45.043, 3.885],
  '44': ['Loire-Atlantique', 'Pays de la Loire', 47.218, -1.554], '45': ['Loiret', 'Centre-Val de Loire', 47.903, 1.909],
  '46': ['Lot', 'Occitanie', 44.448, 1.441], '47': ['Lot-et-Garonne', 'Nouvelle-Aquitaine', 44.203, 0.616],
  '48': ['Lozère', 'Occitanie', 44.518, 3.5], '49': ['Maine-et-Loire', 'Pays de la Loire', 47.478, -0.563],
  '50': ['Manche', 'Normandie', 49.116, -1.091], '51': ['Marne', 'Grand Est', 48.957, 4.363],
  '52': ['Haute-Marne', 'Grand Est', 48.111, 5.139], '53': ['Mayenne', 'Pays de la Loire', 48.073, -0.77],
  '54': ['Meurthe-et-Moselle', 'Grand Est', 48.692, 6.184], '55': ['Meuse', 'Grand Est', 48.773, 5.16],
  '56': ['Morbihan', 'Bretagne', 47.658, -2.76], '57': ['Moselle', 'Grand Est', 49.119, 6.176],
  '58': ['Nièvre', 'Bourgogne-Franche-Comté', 46.99, 3.159], '59': ['Nord', 'Hauts-de-France', 50.629, 3.057],
  '60': ['Oise', 'Hauts-de-France', 49.43, 2.081], '61': ['Orne', 'Normandie', 48.432, 0.091],
  '62': ['Pas-de-Calais', 'Hauts-de-France', 50.291, 2.777], '63': ['Puy-de-Dôme', 'Auvergne-Rhône-Alpes', 45.777, 3.087],
  '64': ['Pyrénées-Atlantiques', 'Nouvelle-Aquitaine', 43.295, -0.371], '65': ['Hautes-Pyrénées', 'Occitanie', 43.233, 0.078],
  '66': ['Pyrénées-Orientales', 'Occitanie', 42.699, 2.895], '67': ['Bas-Rhin', 'Grand Est', 48.573, 7.752],
  '68': ['Haut-Rhin', 'Grand Est', 48.079, 7.358], '69': ['Rhône', 'Auvergne-Rhône-Alpes', 45.764, 4.836],
  '70': ['Haute-Saône', 'Bourgogne-Franche-Comté', 47.62, 6.155], '71': ['Saône-et-Loire', 'Bourgogne-Franche-Comté', 46.307, 4.828],
  '72': ['Sarthe', 'Pays de la Loire', 48.006, 0.199], '73': ['Savoie', 'Auvergne-Rhône-Alpes', 45.564, 5.917],
  '74': ['Haute-Savoie', 'Auvergne-Rhône-Alpes', 45.899, 6.129], '75': ['Paris', 'Île-de-France', 48.857, 2.352],
  '76': ['Seine-Maritime', 'Normandie', 49.443, 1.1], '77': ['Seine-et-Marne', 'Île-de-France', 48.539, 2.66],
  '78': ['Yvelines', 'Île-de-France', 48.805, 2.12], '79': ['Deux-Sèvres', 'Nouvelle-Aquitaine', 46.323, -0.465],
  '80': ['Somme', 'Hauts-de-France', 49.894, 2.296], '81': ['Tarn', 'Occitanie', 43.929, 2.148],
  '82': ['Tarn-et-Garonne', 'Occitanie', 44.018, 1.355], '83': ['Var', "Provence-Alpes-Côte d'Azur", 43.124, 5.928],
  '84': ['Vaucluse', "Provence-Alpes-Côte d'Azur", 43.949, 4.806], '85': ['Vendée', 'Pays de la Loire', 46.67, -1.426],
  '86': ['Vienne', 'Nouvelle-Aquitaine', 46.58, 0.34], '87': ['Haute-Vienne', 'Nouvelle-Aquitaine', 45.834, 1.261],
  '88': ['Vosges', 'Grand Est', 48.172, 6.449], '89': ['Yonne', 'Bourgogne-Franche-Comté', 47.798, 3.567],
  '90': ['Territoire de Belfort', 'Bourgogne-Franche-Comté', 47.638, 6.863], '91': ['Essonne', 'Île-de-France', 48.629, 2.441],
  '92': ['Hauts-de-Seine', 'Île-de-France', 48.892, 2.207], '93': ['Seine-Saint-Denis', 'Île-de-France', 48.91, 2.439],
  '94': ['Val-de-Marne', 'Île-de-France', 48.79, 2.455], '95': ["Val-d'Oise", 'Île-de-France', 49.036, 2.063],
  '971': ['Guadeloupe', 'Guadeloupe', 15.998, -61.726], '972': ['Martinique', 'Martinique', 14.616, -61.059],
  '973': ['Guyane', 'Guyane', 4.937, -52.326], '974': ['La Réunion', 'La Réunion', -20.882, 55.451],
  '976': ['Mayotte', 'Mayotte', -12.781, 45.228],
};

/** Département à partir d'un code postal (gère la Corse et l'outre-mer). */
export function departmentFromPostalCode(cp) {
  if (!cp || !/^\d{5}$/.test(cp)) return null;
  if (cp.startsWith('97')) return cp.slice(0, 3);
  if (cp.startsWith('20')) return Number(cp) < 20200 ? '2A' : '2B';
  return cp.slice(0, 2);
}

export function departmentInfo(code) {
  const d = DEPARTEMENTS[code];
  return d ? { code, name: d[0], region: d[1], lat: d[2], lon: d[3] } : null;
}

export const REGIONS = [...new Set(Object.values(DEPARTEMENTS).map((d) => d[1]))].sort((a, b) => a.localeCompare(b, 'fr'));
