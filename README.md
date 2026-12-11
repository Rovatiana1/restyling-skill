# /restyling

Un skill pour Claude Code qui copie une maquette HTML dans une application, au pixel, par boucles : un outil **mesure** chaque boîte, texte, icône et point des deux côtés, donne un **petit plan** de corrections, et Claude corrige puis recommence jusqu'à zéro écart.

Licence MIT.

## Ce que ça fait

- `measure.js` ouvre la maquette et l'application (web) dans un navigateur à la taille d'un téléphone, compare tout (taille, marges, arrondi, fond, police, graisse, couleur, icônes), et écrit un plan de cinq causes au plus, avec la classe à changer.
- Boucle réglable : 3 passes par défaut, au départ (`--passes=N`, `--jusqua-zero`, `--seuil=N`), changeable ensuite. Le seuil de gain (15 %) est un conseil d'arrêt, pas un mur.
- Écran absent ou état introuvable : `--spec=<maquette>` imprime une fiche de construction ; `api`, `offline` et `prepare` dans la liste simulent un état sans toucher aux données.
- `report.js` produit un tableau de bord d'une page : treize questions fixes, des chiffres et des graphiques, une signature.
- Jusqu'à quatre sous-agents en parallèle (un par espace), avec une fiche courte (`sous-agent.md`) pour économiser des jetons.

## Installer

```bash
cp -r skills/restyling   <votre-projet>/.claude/skills/restyling
cp -r tools              <votre-projet>/tools
cd <votre-projet> && npm i -D playwright && node tools/fidelity/rules.test.js
```

## À adapter à votre projet

Le skill a été écrit pour une application Expo / NativeWind servie en web (`:8081`) avec une API (`:8080`). Adaptez :

- `tools/fidelity/measure.js` : les adresses `BASE`, le dossier des maquettes `MOCK`, la connexion (libellés et champs du formulaire), la correction de la barre du bas.
- `tools/fidelity/rules.js` : les tables `SIZES` et `WEIGHTS` (vos classes de taille et de graisse).
- `tools/fidelity/screens/*.json` : la liste des écrans (voir `exemple.json`).
- `tools/rapport/ento.css` et `report.js` : couleurs et noms des espaces.
- Le mot de passe des comptes de démonstration se donne par `DEMO_PASSWORD` : ne le mettez jamais dans un fichier.

Les textes du skill sont en français.
