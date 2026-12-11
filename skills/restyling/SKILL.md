---
name: restyling
license: MIT
description: Copie conforme d'une maquette dans l'application, au pixel et par boucles - un outil mesure chaque boîte, texte, icône et point, donne un plan court avec la correction, et on recommence jusqu'à zéro écart, en trois passes par défaut (réglable au départ, changeable ensuite). Refuse de travailler sans maquette. Termine par un rapport avec mesures et preuves. À utiliser quand l'utilisateur tape /restyling ou demande de coller l'application à la maquette.
argument-hint: "[client | agent | prestataire | admin | partages | nom d'une maquette]"
---

# /restyling

L'outil mesure, toi tu corriges. Tu recommences jusqu'à `CONFORME : zéro écart` ou jusqu'au réglage ci-dessous. Le but ne change pas : l'application copie la maquette ; la vitesse et l'économie servent ce but, elles ne le remplacent pas. Ne demande rien en route : décide avec les règles ci-dessous.

## Limites

| Limite | Règle |
|---|---|
| sous-agents en même temps | un par espace, jusqu'à quatre quand la personne veut aller vite (décision du 2026-12-11). Précautions : mesures `--only` seulement (une mesure complète à la fin), le coordinateur surveille `:8081` et la relance s'il tombe (mémoire pleine, code 134 ou 7). Deux suffisent quand le temps ne presse pas : à quatre, la limite d'utilisation se consomme plus vite |
| passes | **trois par défaut, réglées au départ** : si la personne donne un nombre (« 5 boucles », « jusqu'à zéro »), le passer à la première mesure (`--passes=5`, `--jusqua-zero`). Changeable à tout moment avec le même paramètre, gardé dans `reglage.json`. L'outil écrit `ARRÊT conseillé` quand les passes prévues sont faites ou qu'une passe gagne moins que le seuil (`--seuil=15` par défaut). C'est un conseil, pas un mur : on peut encore itérer tant que le petit plan montre des causes claires. À l'arrêt, écrire ce qui reste et pourquoi |
| travail non commité | un commit après chaque sous-sujet, pour qu'une session coupée ne perde rien |
| données | ne jamais vider ni réinitialiser la base partagée pour obtenir un état ; écran « non mesuré », avec la raison |

Ce que l'outil ne sait pas faire, donc à ne pas poursuivre :

- La carte géographique : le navigateur affiche un remplacement. À voir sur un téléphone.
- Il ignore la casse : « MISSIONS » et « Missions » peuvent être comparés à l'envers.
- Tous les nombres se ressemblent pour lui : les couleurs de « 0 » et de « 128 » peuvent se croiser.
- Une largeur de pastille ou d'onglet qui change d'une passe à l'autre sans modification vient du chargement des polices.
- Des données différentes de la maquette (autres adresses, autres nombres) créent de faux écarts : rapprocher d'abord les données.
- Ombres et dégradés se jugent à l'œil.

## Dire ce qu'on fait

La personne ne voit pas les outils tourner : sans message, elle croit que rien ne se passe. Parler à chaque étape, en une ou deux phrases simples, sans jargon.

| Moment | Dire |
|---|---|
| au départ | le rôle traité, le nombre d'écrans, le plan |
| avant une mesure | « Je mesure N écrans, environ X min », et ouvrir le panneau des tâches (`mcp__ccd_view__show_pane`, pane `tasks`), si l'outil existe, pour que la progression se voie |
| après une mesure | « Passe 3 : 536 → 380 écarts. Les écrans les plus touchés : … » |
| avant une correction | ce qui ne va pas et ce qui change : « Les chevrons font 16 px au lieu de 14, je les corrige dans la liste commune » |
| après les vérifications | tests au vert ou non, commit fait ou non |
| quelque chose échoue | quoi, pourquoi, ce que je fais |

Jamais plusieurs appels d'outils longs d'affilée sans un mot. L'outil de mesure écrit lui aussi une ligne par écran, au fur et à mesure : `[3/22] client-invoices : 40 écarts (avant : 72)`.

## Travailler à plusieurs

Plusieurs rôles à faire : lancer **deux sous-agents en parallèle**, un par rôle, au lieu de les enchaîner. Le rôle suivant part quand l'un des deux a rendu son rapport.

| Rôle | Liste (`tools/fidelity/screens/`) | Compte | Fichiers du rôle (dans `collector-mobile/`) | `SCREENS.md` |
|---|---|---|---|---|
| client | `client.json` | 034 00 000 01 | `app/(client)/**`, `components/client/**` | F |
| agent | `agent.json` | 034 00 000 03 | `app/(agent)/**`, `components/agent/**`, `components/mission/StopRow.tsx` | G |
| prestataire | `prestataire.json` | 034 00 000 02 | `app/(provider)/**`, `components/provider/**`, `components/team/**` | H |
| admin | `admin.json` | 034 00 000 04 (écrans « rôle limité » : 034 00 000 05, dans une passe à part) | `app/(admin)/**`, `components/mission/MissionBoard.tsx` | I |

Le coordinateur (toi, si tu lances les autres) garde pour lui : tout le reste du code (`components/ui`, `components/shared`, `lib`, `tailwind.config.js`), les outils de `tools/fidelity/`, les serveurs et les commits. **Un fichier n'a qu'un seul auteur.**

Lancer chaque sous-agent avec l'outil `Agent` (`subagent_type: "general-purpose"`, `model: "sonnet"`, `effort: "medium"`) et ce message, rempli :

```
Applique .claude/skills/restyling/sous-agent.md (n'ouvre pas SKILL.md).
Rôle : <rôle>. Liste : <fichier>. Compte : <numéro>. Section de SCREENS.md : <lettre>.
Tes fichiers : <colonne du tableau>.
Dépôt : <chemin>. L'API (:8080) et l'application (:8081) tournent déjà. Playwright : NODE_PATH=<dossier>.
Écrans : <tous, ou la liste>.
```

Dire à la personne qui fait quoi. Au retour de chaque sous-agent : relire son diff, appliquer ses corrections communes, remesurer ses écrans, `yarn tsc --noEmit` et `yarn vitest run`, un commit par rôle, puis résumer en deux phrases ce qu'il a réglé et ce qui reste.

## 0. Pas de maquette, pas de travail

Les maquettes sont dans `docs/design-test/candy-pop-v4/`, indexées par `docs/design-test/SCREENS.md`. Si l'écran demandé n'en a pas, répondre « Je ne peux rien faire sans maquette : ce travail est une copie conforme » et s'arrêter. Ne jamais inventer un dessin.

## 1. Reprendre là où on en est

```bash
node tools/fidelity/measure.js tools/fidelity/screens/client.json --status
```

Une passe existe : repartir de son petit plan, aller en 3. Sinon aller en 2.

## 2. Préparer et planifier

1. **Plusieurs agents ou mesures longues : servir l'export statique, pas Metro** (Metro manque de mémoire et tombe en 1 à 2 heures, code 134). `cd collector-mobile && EXPO_PUBLIC_E2E=1 EXPO_PUBLIC_API_BASE_URL=… yarn expo export -p web --output-dir D:/0000_ROVA/0099_TRAVAIL/cache/collector-web`, puis `node tools/fidelity/serve.js <dossier> 8082`, puis `APP_URL=http://localhost:8082` devant `measure.js`. Ré-exporter après des corrections (environ 4 min). Un seul agent qui corrige : `preview_start` : `api` (:8080) puis `mobile-web` (:8081). Playwright installé hors du dépôt (`NODE_PATH`), `BROWSER_CHANNEL=msedge`, `DEMO_PASSWORD` (voir AGENTS.md).
2. Liste des écrans : `tools/fidelity/screens/<rôle>.json`, une entrée par ligne de `SCREENS.md` : `{ "mock", "url", "click" }`. Les états comptent (vide, erreur, feuille ouverte).
   **Aucune maquette ne reste sans entrée** : chaque mesure imprime « Maquettes sans entrée dans une liste : N sur T » avec leurs noms. Tant que N n'est pas zéro, le travail n'est pas fini : lister l'écran, puis le construire s'il manque (section suivante). Le dossier `web` n'est pas l'application mobile et n'est pas compté.
3. Un état que la base n'a pas : créer la donnée avec `tools/fidelity/demo_states.py`. Jamais de donnée factice écrite dans un écran.
4. Première mesure complète : elle devient la **base** de la série (`base.json`, images dans `base/`), avec le réglage. Puis mettre le plan dans la liste de tâches :

```bash
node tools/fidelity/measure.js tools/fidelity/screens/client.json "034 00 000 01" --depart --passes=3
```

Toutes les passes se comparent à cette base, sur les mêmes écrans. Un écran ajouté à la liste ensuite est compté à part (« hors base »). Nouvelle série : `--depart`.

## Écran absent ou état introuvable : on le construit, puis on boucle

**Aucune maquette n'est « non atteignable » ni « non mesurée » sans avoir essayé ces trois moyens, dans cet ordre.** Dire « non atteignable » à la place de construire est un échec, pas un résultat. Exemple réel : sur l'espace agent, 16 maquettes sur 25 avaient été écartées (tournée en cours, tournée vide, hors ligne, échec, fin de tournée) alors que chacune se produit avec un des moyens ci-dessous.

1. **L'écran n'existe pas dans l'application** (la maquette a une ligne dans `SCREENS.md`, pas de route) : le créer. Fiche de construction : `node tools/fidelity/measure.js x --spec=<maquette>` imprime de haut en bas chaque boîte (taille, place, marges, arrondi, fond), chaque texte (classes `text-*`, `font-*`, `leading`) et chaque icône. Écrire l'écran en suivant la fiche ligne par ligne, avec le kit existant (`components/ui`, `components/shared`, ADR-0065), les jetons `candy-*`, les données par hooks React Query, la route dans le bon groupe. Ajouter la ligne à la liste. Le premier jet n'est pas une copie parfaite : c'est la boucle qui la rend parfaite. Un écran ajouté reçoit sa maquette dans le même commit (déjà le cas ici).
2. **L'écran existe mais l'état manque** (vide, erreur, hors ligne, tournée démarrée, échec) : le simuler dans la liste, sans toucher à la base :
   - `"offline": true` : l'application sans réseau ;
   - `"api": [{ "url": "missions/today", "data": { … } }]` : réponse simulée du serveur. Prendre une vraie réponse (`curl` avec le jeton du compte), la modifier (liste vide, statut `in_progress`, erreur avec `"status": 500`), la coller ;
   - `"prepare": "tour"` : lance d'abord `demo_states.py <état>` quand la base peut vraiment recevoir l'état (jamais `reset`).
   Ces champs servent à mesurer : jamais de donnée factice dans un écran.
3. **Seuls cas « non mesuré »** : caméra, dessin au doigt, carte native, capteur. Une ligne dans le rapport avec la raison, jamais plus de quelques écrans.

Après la création ou la simulation, l'écran entre dans la boucle comme les autres. Pour ne pas laisser d'écart au premier jet : lire la fiche en entier avant d'écrire, copier les dimensions telles quelles (pas d'estimation), un composant du kit plutôt qu'un nouveau bloc, mesurer tout de suite après l'écriture.

## 3. La boucle

**Les composants communs d'abord** (`components/ui`, `components/shared`) : une correction y supprime des dizaines d'écarts. Les écrans un par un ensuite.

Pour les causes du petit plan (cinq au plus, l'outil n'en donne pas davantage) :

1. Trouver le fichier : `Grep` du texte cité dans `collector-mobile/components` et `app`.
2. Corriger **dans le composant partagé** quand la cause touche plusieurs écrans, avec la correction donnée après `⇒`.
3. Relancer sur les écrans touchés, en disant ce qui a été fait :

```bash
node tools/fidelity/measure.js tools/fidelity/screens/client.json "034 00 000 01" --only=client-home,client-invoices --note="ItemCard : référence en police sans"
```

4. Lire l'analyse et agir selon le verdict, puis recommencer avec le nouveau petit plan.

`--only` filtre par morceau de nom : `admin-dashboard` prend les trois tableaux de bord, `admin-dashboard.html` un seul. Lancer la mesure en arrière-plan dès trois écrans : elle dure plusieurs minutes quand d'autres tournent.

| Verdict | Faire |
|---|---|
| `PAS CONFORME` | continuer avec le petit plan |
| `RÉGRESSION` | regarder « APPARUS », revoir la dernière correction avant toute autre chose |
| `ARRÊT conseillé` | passes prévues faites, ou gain sous le seuil **et** plus aucune cause commune (touchant 3 écrans ou plus) dans le petit plan : tant qu'il en reste, continuer ; sinon itérer encore si le petit plan a des causes claires, sinon écrire ce qui reste |
| `CONFORME` | aller en 4 |

Une `RÉGRESSION` sans modification de ta part vient des données, ou d'un écran ajouté au total. La régression se juge sur les écrans remesurés seulement.

Toutes les 3 passes : `yarn tsc --noEmit`, `yarn vitest run` (dans `collector-mobile`), un commit par sous-sujet.

## Lire un écart

| Écart | Cause la plus fréquente | Correction |
|---|---|---|
| hauteur plus grande | `min-h-[44px]` sur un lien, `gap`, enfant en trop | `-my-*` ou `hitSlop` au lieu de grossir ; retirer l'enfant |
| bouton là où la maquette a un lien | composant trop lourd | texte violet dans un `Pressable` |
| marge haute ≠ basse, centrage | rien ne centre le contenu | `justify-center` / `items-center` ; padding égal |
| espace entre blocs | `gap` du parent, marge d'un titre de section | régler le parent, pas chaque enfant |
| police, taille, graisse | mauvaise variante de `Txt` | classe donnée après `⇒` ; taille absente : l'ajouter à `tailwind.config.js`, jamais `text-[Npx]` |
| couleur | mauvais jeton | jeton `candy-*` ou `slate-*` du même code |
| icône absente ou autre taille | oubli, mauvais `size` | `<Icon name size>` |
| élément absent | pas codé, ou pas de donnée | créer l'élément ; sinon créer la donnée |

## Décider sans demander

- Deux maquettes se contredisent : suivre la majorité.
- Un élément de l'application que la maquette n'a pas (exemple : le bouton « Affecter » au centre de la barre prestataire) **reste** s'il sert à quelque chose ou si la personne l'a demandé. Ne jamais le retirer pour faire baisser le total : l'écrire dans `exceptions.json` avec sa raison pour que ses effets (marges décalées d'une barre à cinq onglets) ne comptent plus.
- La maquette demande une zone tactile sous 44 px : garder le dessin, agrandir la zone avec `hitSlop`.
- Écart impossible à supprimer (zone sûre, donnée que le serveur n'a pas, carte native) : l'ajouter à `tools/fidelity/exceptions.json` avec sa raison, `[{ "element": "regex", "param": "regex", "raison": "…" }]`. Sans raison écrite, l'écart reste.

## Économiser

- Lire la sortie courte, pas `mesures.json`.
- Ne pas ouvrir les images pendant la boucle ; une seule fois par écran à la fin.
- `Grep` puis lire la partie utile d'un fichier, pas le fichier entier.
- Remesurer avec `--only`, tout remesurer seulement à la fin.
- `--screen=<nom>` : une ligne par élément, tous ses paramètres d'un coup. `--rejouer` refait la comparaison sur les derniers relevés (`brut/`) sans navigateur : utile après avoir changé `rules.js` ou `exceptions.json`.
- L'outil attend que l'écran soit stable (plus de squelette ni de requête) au lieu de pauses fixes : ne pas ajouter de pause.

## 4. Terminer

1. Mesure complète sans `--only` : les écrans corrigés tôt peuvent avoir bougé.
2. Regarder chaque image de `build/fidelite/<rôle>/` : dégradés et ombres se jugent à l'œil.
3. `PYTHONUTF8=1 python tools/verify/verify.py`.
4. Tableau de bord de **tous** les espaces mesurés, publié en artefact (`guide`, puis `publish_files` sur le seul `index.html`) :

```bash
node tools/fidelity/report.js build/fidelite/rapport
```

Toujours la même forme, celle des rapports ENTO (`tools/rapport/ento.css`) : seulement des chiffres et des graphiques, **pas de tableau, pas d'image, pas de texte**. Il répond toujours aux mêmes treize questions, dans le même ordre (`QUESTIONS` dans `report.js`) : écarts restants, part réglée, écrans conformes, part mesurée, chaque espace face à sa base, total passe après passe, passes faites sur prévues, couverture par espace, conformes par espace, écrans les plus chargés, types d'écart, réglages les plus fréquents, causes communes. Signature en pied de page (date, branche, commit, réglage des séries). Les couleurs des espaces sont validées par le skill `dataviz` (clair et sombre). Rien à écrire à la main : tous les chiffres viennent des mesures. Ce qui reste et pourquoi se dit dans la conversation, pas dans le tableau de bord. Changer une question ou la forme : modifier `report.js` ou `tools/rapport/ento.css`, une fois pour tous les rapports.
