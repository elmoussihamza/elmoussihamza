# Builds French .srt subtitle files timed to the English voiceover (~2.6 words/s).
import os
V = {
"video0-intro": [
("Hi! I'm the AI version of a real neuroscience lover,", "Salut ! Je suis la version IA d'un vrai passionné de neurosciences,"),
("and this is Neuro Decoded.", "et voici Neuro Decoded."),
("Right now, as you watch this, about 86 billion neurons are firing inside your head.", "En ce moment même, environ 86 milliards de neurones s'activent dans ta tête."),
("They're reading these words, controlling your breathing,", "Ils lisent ces mots, contrôlent ta respiration,"),
("and deciding whether you'll keep watching.", "et décident si tu vas continuer à regarder."),
("Your brain is the most complex thing we know of in the universe.", "Ton cerveau est la chose la plus complexe connue dans l'univers."),
("And most of us have no idea how it works.", "Et la plupart d'entre nous n'ont aucune idée de son fonctionnement."),
("So here's the deal: every day, one brain fact explained simply,", "Alors voilà le principe : chaque jour, un fait sur le cerveau expliqué simplement,"),
("backed by real science, plus one tip you can use right away.", "basé sur de vraies études, plus une astuce à appliquer tout de suite."),
("Why you forget things. Why you can't stop scrolling.", "Pourquoi tu oublies. Pourquoi tu n'arrives pas à arrêter de scroller."),
("Why sleep makes you smarter.", "Pourquoi le sommeil te rend plus intelligent."),
("Follow, and let's decode your brain together.", "Abonne-toi, et décodons ton cerveau ensemble."),
],
"video1-energy": [
("Your brain is the most expensive thing you own. Literally.", "Ton cerveau est la chose la plus coûteuse que tu possèdes. Littéralement."),
("It's only about 2% of your body weight,", "Il ne représente qu'environ 2 % de ton poids,"),
("but it burns around 20% of your energy.", "mais il consomme environ 20 % de ton énergie."),
("Why? You have about 86 billion neurons.", "Pourquoi ? Tu as environ 86 milliards de neurones."),
("Every time one fires, it has to reset itself", "Chaque fois que l'un d'eux s'active, il doit se réinitialiser"),
("by pumping charged particles back out. Billions of times a second.", "en repompant des particules chargées. Des milliards de fois par seconde."),
("And it never switches off.", "Et il ne s'éteint jamais."),
("Even when you're daydreaming, a whole network lights up.", "Même quand tu rêvasses, tout un réseau s'allume."),
("Scientists call it the default mode network.", "Les scientifiques l'appellent le réseau du mode par défaut."),
("So treat it well: drink water, don't skip meals when you need to focus,", "Alors prends-en soin : bois de l'eau, ne saute pas de repas quand tu dois te concentrer,"),
("and take a ten-minute walk.", "et marche dix minutes."),
("Follow for a brain fact every day.", "Abonne-toi pour un fait sur le cerveau chaque jour."),
],
"video2-learning": [
("Taxi drivers in London have different brains. Here's why.", "Les chauffeurs de taxi londoniens ont un cerveau différent. Voici pourquoi."),
("To get their licence, they memorise about 25,000 streets.", "Pour obtenir leur licence, ils mémorisent environ 25 000 rues."),
("When scientists scanned their brains, they found a bigger hippocampus,", "En scannant leur cerveau, les scientifiques ont trouvé un hippocampe plus gros,"),
("the part that builds mental maps.", "la zone qui construit les cartes mentales."),
("And the longer they'd been driving, the bigger it was.", "Et plus ils conduisaient depuis longtemps, plus il était gros."),
("That means your brain physically changes with what you practise.", "Ton cerveau change donc physiquement selon ce que tu pratiques."),
("Neurons that fire together, wire together.", "Les neurones qui s'activent ensemble se connectent ensemble."),
("Santiago Ramón y Cajal, the father of modern neuroscience, said it best:", "Santiago Ramón y Cajal, père des neurosciences modernes, l'a bien dit :"),
("\"Every man can, if he so desires, become the sculptor of his own brain.\"", "« Tout homme peut, s'il le désire, devenir le sculpteur de son propre cerveau. »"),
("So sculpt yours: fifteen minutes a day on something new,", "Alors sculpte le tien : quinze minutes par jour sur quelque chose de nouveau,"),
("spread over several days, and then sleep on it.", "réparties sur plusieurs jours, puis dors dessus."),
("What will you learn today? Tell me in the comments.", "Qu'est-ce que tu vas apprendre aujourd'hui ? Dis-le-moi en commentaire."),
],
"video3-sleep": [
("Every night, your brain gets power-washed.", "Chaque nuit, ton cerveau passe au nettoyage haute pression."),
("When mice sleep, the space between their brain cells grows by about 60%.", "Quand les souris dorment, l'espace entre leurs cellules cérébrales augmente d'environ 60 %."),
("That lets fluid rush through and wash out the waste.", "Cela laisse le liquide circuler et évacuer les déchets."),
("Scientists call it the glymphatic system.", "Les scientifiques appellent ça le système glymphatique."),
("Part of that waste is beta-amyloid,", "Parmi ces déchets, il y a la bêta-amyloïde,"),
("a protein that builds up in Alzheimer's disease.", "une protéine qui s'accumule dans la maladie d'Alzheimer."),
("And while it cleans, your brain also replays your day", "Et pendant le nettoyage, ton cerveau rejoue aussi ta journée"),
("and stores it as long-term memory.", "et la stocke en mémoire à long terme."),
("So give the cleaning crew time to work:", "Alors laisse à l'équipe de nettoyage le temps de travailler :"),
("seven to nine hours, the same bedtime every night,", "sept à neuf heures, la même heure de coucher chaque soir,"),
("and put your phone away before bed.", "et range ton téléphone avant de dormir."),
("Tag the friend who sleeps four hours a night.", "Identifie l'ami qui dort quatre heures par nuit."),
],
"video4-dopamine": [
("Dopamine is not the pleasure chemical. Let me explain.", "La dopamine n'est pas la molécule du plaisir. Je t'explique."),
("Dopamine neurons fire the most when something is better than you expected.", "Les neurones à dopamine s'activent le plus quand quelque chose est mieux que prévu."),
("If you saw the reward coming, they barely react.", "Si tu voyais la récompense arriver, ils réagissent à peine."),
("If it never comes, they go quiet.", "Si elle n'arrive jamais, ils se taisent."),
("That's why your phone hooks you.", "C'est pour ça que ton téléphone te rend accro."),
("Every refresh might bring a like, a message, or nothing.", "Chaque actualisation peut apporter un like, un message, ou rien."),
("That uncertainty keeps dopamine firing.", "Cette incertitude maintient la dopamine en activité."),
("It's the same trick slot machines use.", "C'est la même astuce que les machines à sous."),
("So make it work for you: break big goals into tiny wins and tick them off.", "Alors utilise-la : découpe tes grands objectifs en petites victoires et coche-les."),
("And try one full day with notifications off.", "Et essaie une journée entière sans notifications."),
("Would you do it? Yes or no in the comments.", "Tu le ferais ? Oui ou non en commentaire."),
],
}
def ts(t):
    ms = int(round(t * 1000)); h, ms = divmod(ms, 3600000); m, ms = divmod(ms, 60000); s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"
def wrap(s, n=42):
    if len(s) <= n: return s
    w = s.split(); best = min(range(1, len(w)), key=lambda i: abs(len(' '.join(w[:i])) - len(' '.join(w[i:]))))
    return ' '.join(w[:best]) + '\n' + ' '.join(w[best:])
here = os.path.dirname(os.path.abspath(__file__))
md = ["# French subtitles (English voiceover)\n"]
for name, lines in V.items():
    t, out = 0.3, []
    md.append(f"\n## {name}\n")
    for i, (en, fr) in enumerate(lines, 1):
        d = max(1.4, len(en.split()) / 2.6)
        out.append(f"{i}\n{ts(t)} --> {ts(t + d)}\n{wrap(fr)}\n")
        md.append(f"- **EN:** {en}  \n  **FR:** {fr}")
        t += d + 0.25
    open(os.path.join(here, f"{name}.fr.srt"), "w", encoding="utf-8").write("\n".join(out))
    print(name, f"{t:.0f}s")
open(os.path.join(here, "subtitles.md"), "w", encoding="utf-8").write("\n".join(md) + "\n")
