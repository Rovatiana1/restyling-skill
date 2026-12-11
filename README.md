<p align="center"><img src="assets/banniere.svg" alt="/restyling : copie conforme d'une maquette, au pixel" width="100%"></p>

<p align="center">
  <a href="LICENSE"><img alt="Licence MIT" src="https://img.shields.io/badge/licence-MIT-7C3AED"></a>
  <img alt="Claude Code" src="https://img.shields.io/badge/Claude%20Code-skill-9B5DE5">
  <img alt="Playwright" src="https://img.shields.io/badge/mesure-Playwright-0F766E">
  <img alt="Zéro dépendance" src="https://img.shields.io/badge/d%C3%A9pendances-1%20(playwright)-64748B">
</p>

**/restyling** est un skill pour [Claude Code](https://claude.com/claude-code). Il fait passer une application au plus près de ses maquettes HTML, sans « à peu près » : un outil **mesure** chaque boîte, chaque texte, chaque icône des deux côtés, Claude **corrige** d'après un plan court, et on **recommence** jusqu'à zéro écart.

*English: a Claude Code skill that copies an HTML mockup into your app pixel by pixel, in measured loops (measure, short fix plan, correct, remeasure) until the gap is zero. MIT.*

## À quoi ça sert

Vous avez des maquettes et une application qui « ressemble ». Les différences sont partout et invisibles à l'œil pressé : un texte à 11 px au lieu de 13, une marge de 14 px au lieu de 12, une carte 7 px trop haute, une ombre oubliée, une icône grise au lieu de violette. Les corriger à la main, écran par écran, est long et sans fin.

| Sans le skill | Avec le skill |
|---|---|
| On regarde les deux écrans côte à côte | L'outil compare des centaines de paramètres mesurés |
| « Ça a l'air bon » | « hauteur 74 → 76, classe à changer : … » |
| On corrige un écran, on en casse un autre | Une cause commune corrigée une fois règle des dizaines d'écarts |
| On ne sait pas où on en est | Total d'écarts, part réglée, passes faites, depuis une base fixe |
| Un écran qui n'existe pas reste « à faire » | Fiche de construction (`--spec`), états simulés (`api`, `offline`) |

## Comment ça marche

<p align="center"><img src="assets/boucle.svg" alt="La boucle : mesure, petit plan, correction, remesure" width="100%"></p>

1. **Mesure.** `measure.js` ouvre la maquette et l'application dans un navigateur à taille de téléphone, relève boîtes, textes, icônes et points (taille, place, marges, arrondi, fond, bordure, ombre, police, graisse, couleur), apparie les éléments et compare.
2. **Petit plan.** Cinq causes au plus, les plus communes d'abord, chacune avec la classe ou la valeur à écrire. La sortie fait quelques lignes : peu de jetons.
3. **Correction.** Claude corrige les causes, de préférence dans les composants communs d'abord. Jusqu'à quatre sous-agents en parallèle, un par espace, avec une fiche courte.
4. **Remesure** des écrans touchés. Trois passes par défaut, nombre réglé au départ (`--passes=N`, `--jusqua-zero`). Le seuil de gain de 15 % est un conseil d'arrêt, pas un mur.

### Ce qui le distingue

- **Il construit ce qui manque.** `--spec=<maquette>` imprime, de haut en bas, chaque boîte et chaque texte d'une maquette avec ses classes : le premier jet d'un écran neuf est déjà proche. `api`, `offline` et `prepare` simulent un état (vide, erreur, hors ligne) sans toucher aux données.
- **Il compte juste.** Une base fixée à la première mesure ; les chiffres se comparent toujours aux mêmes écrans. Les écrans ajoutés ensuite sont comptés à part.
- **Il garde ce que vous voulez.** Un élément de l'application que la maquette n'a pas (un bouton voulu) reste, et son effet est écrit dans `exceptions.json` avec sa raison.
- **Il est économe.** Sortie courte, mesures partielles pendant la boucle, attente du chargement réel au lieu de pauses fixes.
- **Il rend compte en une page.** `report.js` produit un tableau de bord signé : treize questions fixes, des graphiques, aucune image.

## Démarrer

```bash
cp -r skills/restyling   <votre-projet>/.claude/skills/restyling
cp -r tools              <votre-projet>/tools
cd <votre-projet> && npm i -D playwright && node tools/fidelity/rules.test.js
```

Puis dans Claude Code : `/restyling client` (ou le nom d'un espace ou d'une maquette). Le skill demande le nombre de passes (3 par défaut) et lance la première mesure, qui devient la base.

## À adapter à votre projet

Le skill a été écrit pour une application Expo / NativeWind servie en web (`:8081`) avec une API (`:8080`). Adaptez :

- `tools/fidelity/measure.js` : adresses `BASE`, dossier des maquettes `MOCK`, connexion (libellés et champs du formulaire).
- `tools/fidelity/rules.js` : tables `SIZES` et `WEIGHTS` (vos classes de taille et de graisse).
- `tools/fidelity/screens/*.json` : liste des écrans (voir `exemple.json`).
- `tools/rapport/ento.css` et `report.js` : couleurs et noms des espaces.
- Le mot de passe des comptes de démonstration se donne par `DEMO_PASSWORD` : jamais dans un fichier.

Les textes du skill sont en français.

## Licence et protection

Code sous [licence MIT](LICENSE) : vous pouvez l'utiliser, le modifier et le redistribuer, **à condition de garder la mention de copyright et la licence** dans toute copie. Le nom « /restyling » et ce dépôt restent ceux de l'auteur : un fork doit indiquer qu'il est un fork. Le dépôt est protégé (branche principale verrouillée, pas de réécriture d'historique, modifications par pull request) ; voir [CONTRIBUTING.md](CONTRIBUTING.md) et [SECURITY.md](SECURITY.md). Pour citer : [CITATION.cff](CITATION.cff).
