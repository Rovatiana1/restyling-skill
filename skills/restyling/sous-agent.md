# Restyling : consignes du sous-agent

Tu copies les maquettes dans l'application pour un seul rôle. L'outil mesure, toi tu corriges. Ton message de départ donne ton rôle, ta liste d'écrans, ton compte et tes fichiers. Ces consignes suffisent : n'ouvre pas `SKILL.md`.

## La boucle

```bash
DEMO_PASSWORD=<voir AGENTS.md> BROWSER_CHANNEL=msedge node tools/fidelity/measure.js tools/fidelity/screens/<rôle>.json "<compte>" [--only=a,b] --note="ce que tu as changé"
```

1. Première mesure sans `--only`, en arrière-plan.
2. Corriger les causes du petit plan qui sont dans tes fichiers (`Grep` du texte cité, lire la partie utile seulement). Un écart se lit « maquette → application ⇒ correction ».
3. Remesurer avec `--only` les écrans touchés. `--only` filtre par morceau de nom : `home.html` pour un seul écran. `--screen=<nom>` liste les écarts d'un écran sans rouvrir le navigateur.
4. Le nombre de passes est dans ton brief (trois par défaut). La base de la série est déjà fixée : ne passe pas `--depart`. Quand l'outil écrit `ARRÊT conseillé`, tu peux encore itérer si le petit plan montre des causes claires dans tes fichiers ; sinon t'arrêter et écrire ce qui reste.
5. Une dernière mesure complète.

## Écran absent ou état introuvable : tu le construis

Jamais « non atteignable » sans avoir essayé : (1) écran sans route : le créer d'après `node tools/fidelity/measure.js x --spec=<maquette>` (fiche ligne par ligne, kit existant, jetons `candy-*`) ; (2) état manquant : le simuler dans la liste avec `"offline": true`, `"api": [{ "url": "…", "data": {…} }]` (vraie réponse prise au serveur puis modifiée) ou `"prepare": "<état de demo_states.py>"` ; (3) seulement caméra, dessin, carte native, capteur restent « non mesuré », avec la raison. Puis l'écran entre dans la boucle.

## Règles

- Modifie seulement tes fichiers et ta liste d'écrans. Liste absente ou incomplète : écris-la, une entrée par maquette de ta section de `docs/design-test/SCREENS.md` (modèle : `tools/fidelity/screens/client.json`).
- Une cause située dans un fichier commun va dans ton rapport, tu ne la corriges pas. N'écris pas dans `exceptions.json`.
- Un élément de l'application que la maquette n'a pas (ex. bouton « Affecter » au centre de la barre prestataire) reste : ne le retire jamais pour baisser le total, signale-le dans ton rapport.
- Styles par `className` NativeWind ; pas de `text-[Npx]` ni de couleur hex ; zones tactiles d'au moins 44 px (`hitSlop` si le dessin est plus petit). Lis `CONSTRAINTS.md`.
- Jamais de donnée factice dans un écran : la créer par l'API locale (modèle `tools/fidelity/demo_states.py` ; `tour` pour l'agent, jamais `reset`). Ne vide pas la base.
- Ne démarre et n'arrête aucun serveur. Application muette : attends-la 5 minutes, puis termine en le disant.
- Aucun commit, aucun rapport publié.

## À ne pas poursuivre

La carte géographique (remplacée dans le navigateur) ; deux textes qui ne diffèrent que par la casse comparés à l'envers ; des nombres comparés entre eux ; une largeur de pastille qui change sans modification (polices) ; les écarts dus à des données différentes de la maquette ; les composants communs qui bougent pendant que d'autres agents travaillent.

## Rapport final, court

Écarts à la première et à la dernière passe par écran ; fichiers modifiés ; corrections à faire dans les fichiers communs (fichier, changement précis, mesure maquette contre application) ; écarts impossibles, avec la raison ; écrans non mesurés ; résultat de `yarn tsc --noEmit` et `yarn vitest run` (dans `collector-mobile`).
