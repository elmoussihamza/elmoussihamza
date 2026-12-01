/** Pages de contenu : confidentialité (RGPD) et fonctionnement du classement. */

export function renderPrivacy(app) {
  app.innerHTML = `
  <div class="container prose">
    <h1>Politique de confidentialité</h1>
    <p class="muted">Résumé : nous collectons le strict minimum, rien n'est revendu, aucun traceur publicitaire, et vous pouvez tout exporter ou tout supprimer en un clic.</p>

    <h2>Données traitées</h2>
    <ul>
      <li><strong>Sans compte</strong> : aucune donnée personnelle n'est enregistrée. Les recherches ne sont pas journalisées.</li>
      <li><strong>Avec un compte</strong> : adresse e-mail, mot de passe (chiffré par l'algorithme scrypt, jamais stocké en clair), prénom facultatif, et ce que vous enregistrez vous-même : favoris, notes, étapes de candidature, alertes, ville de référence facultative.</li>
      <li><strong>Cookie</strong> : un seul cookie de session, strictement nécessaire à la connexion (aucun bandeau de consentement n'est requis pour ce type de cookie). Aucun cookie publicitaire ou de mesure d'audience.</li>
    </ul>

    <h2>Localisation</h2>
    <ul>
      <li>La géolocalisation est <strong>toujours facultative</strong> : vous pouvez saisir une ville ou un code postal à la place.</li>
      <li>Elle n'est demandée qu'au clic sur le bouton de localisation, arrondie à environ 100 m, conservée uniquement dans votre onglet (effacée à sa fermeture) et transmise au serveur seulement comme paramètre de recherche, sans être enregistrée.</li>
      <li>Pour transformer votre position en nom de commune, le serveur interroge l'API Adresse de l'État (api-adresse.data.gouv.fr) sans transmettre aucune information vous concernant.</li>
    </ul>

    <h2>Services tiers</h2>
    <ul>
      <li>La carte utilise les fonds d'OpenStreetMap et la bibliothèque Leaflet (servie par cdnjs / Cloudflare) : votre navigateur contacte ces serveurs, qui voient votre adresse IP, comme pour tout site web.</li>
      <li>Si la classification par IA est activée par l'administrateur, seul le <em>texte des annonces</em> (jamais vos données) est envoyé à l'API d'Anthropic.</li>
    </ul>

    <h2>Durées de conservation</h2>
    <ul>
      <li>Compte : jusqu'à sa suppression par vous-même.</li>
      <li>Sessions : 30 jours maximum.</li>
      <li>Annonces expirées : supprimées automatiquement après 60 jours (sauf si elles sont dans vos favoris).</li>
    </ul>

    <h2>Vos droits</h2>
    <p>Depuis <a href="#/tableau-de-bord?tab=compte">Mon compte</a> : téléchargement de toutes vos données (droit d'accès et de portabilité) et suppression immédiate et définitive du compte (droit à l'effacement). Vous pouvez aussi modifier vos informations à tout moment (droit de rectification). En cas de difficulté, vous pouvez saisir la CNIL (cnil.fr).</p>

    <h2>Base légale</h2>
    <p>Exécution du service demandé (gestion de votre compte, de vos favoris et alertes) et consentement recueilli lors de l'inscription.</p>
    <p class="small muted">L'exploitant d'une instance publique de MissionsIndé doit compléter cette page avec son identité et un moyen de contact.</p>
  </div>`;
}

export function renderHowItWorks(app) {
  app.innerHTML = `
  <div class="container prose">
    <h1>Comment fonctionne le classement ?</h1>
    <p>Chaque annonce est lue en entier (pas seulement son titre) puis rangée dans l'une de ces trois catégories. Chaque décision affiche les <strong>passages exacts</strong> de l'annonce qui la justifient.</p>

    <h2><span class="badge badge-compatible">Auto-entrepreneur accepté</span></h2>
    <p>Seulement si l'annonce mentionne <strong>explicitement</strong> un statut indépendant : « auto-entrepreneur », « micro-entrepreneur », « statut indépendant », « exercice libéral », « SIRET obligatoire », « rémunération sur facture », « independent contractor »… ou si la source l'indique dans un champ officiel (type de contrat « Profession libérale » chez France Travail). Aucun contrat salarié ne doit être exigé — sauf s'il est proposé <em>en alternative</em> (« CDI ou auto-entrepreneur »).</p>

    <h2><span class="badge badge-verify">Statut à vérifier</span></h2>
    <p>L'annonce évoque une prestation (« freelance », « consultant externe », « prestataire », « TJM », marché public…) sans confirmer l'acceptation des micro-entrepreneurs, ou les signaux sont contradictoires, ou rien n'est précisé. <strong>En cas de doute, l'annonce est toujours classée ici</strong> : demandez confirmation au recruteur.</p>

    <h2><span class="badge badge-excluded">Non compatible</span></h2>
    <p>L'annonce exige un CDI, un CDD, de l'intérim, une alternance, un stage, un emploi salarié, ou refuse explicitement les indépendants (« freelances s'abstenir »). Ces annonces n'apparaissent pas dans les résultats principaux mais restent consultables dans un onglet séparé.</p>

    <h2>Cas particuliers gérés</h2>
    <ul>
      <li>« Vous êtes autonome et indépendant » (qualité personnelle) n'est <strong>pas</strong> pris pour un statut.</li>
      <li>« Possibilité de CDI à terme » n'est pas une exigence de contrat salarié.</li>
      <li>Le numéro SIRET de l'acheteur public n'est pas une demande de SIRET au candidat.</li>
      <li>La même annonce publiée sur plusieurs sources n'est affichée qu'une fois.</li>
    </ul>

    <h2>Classification par IA (facultative)</h2>
    <p>Si l'administrateur l'active, les annonces « à vérifier » sont relues par un modèle d'IA (Claude). L'IA doit citer des extraits exacts de l'annonce, qui sont <strong>vérifiés mot pour mot</strong> ; sans citation vérifiée contenant une mention explicite de statut indépendant, le vert est refusé.</p>

    <h2>Fraîcheur des annonces</h2>
    <p>Les sources sont interrogées automatiquement plusieurs fois par jour. Les annonces disparues de leur source ou dont la date limite est passée sont retirées, et les liens sont vérifiés régulièrement.</p>
    <p><a class="btn btn-primary" href="#/recherche">Rechercher des missions</a></p>
  </div>`;
}
