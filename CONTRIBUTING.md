# Contribuer

1. Ouvrez un ticket pour discuter d'un changement important.
2. Créez une branche (`fix/...` ou `feature/...`), puis une pull request vers `main`. `main` est protégée : pas de push direct, pas de réécriture d'historique.
3. Chaque changement de comportement de l'outil a un test dans `tools/fidelity/rules.test.js` (`node tools/fidelity/rules.test.js` doit afficher `rules : ok`).
4. Messages de commit en anglais, format Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).
5. En contribuant, vous acceptez que votre apport soit publié sous la licence MIT du dépôt.

## Forks

La licence MIT autorise les forks. Gardez le fichier `LICENSE` et la mention de copyright, et indiquez clairement que votre version est un fork.
