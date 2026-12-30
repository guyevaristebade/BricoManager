# Rapport de tests de BricoManager

30 décembre 2026, après la fusion des branches `refonte-2026`, `develop` et `client`.

## Résultat

**136 tests sur 136 réussis.** Aucune faille connue dans les dépendances (`npm audit`).

| Suite                 | Tests | Réussis | Conditions                                                        |
| --------------------- | ----- | ------- | ----------------------------------------------------------------- |
| API                   | 89    | 89      | Vraie base PostgreSQL 16, recréée à partir des migrations         |
| Interface             | 23    | 23      | Composants et client API, navigateur simulé                       |
| Parcours complets     | 24    | 24      | 12 parcours, en format ordinateur et mobile, dans Chrome          |

Les tests de l'API exécutent 98 % des lignes du serveur et 91 % des branches. Cela mesure le code parcouru, pas
l'absence de bugs.

## Les tests détectent-ils vraiment les bugs ?

14 bugs ont été remis volontairement dans le code, un par un, dont plusieurs de la version d’origine. **Les 14 ont fait échouer
au moins un test.**

## Bugs de la version d'origine

| Bug                                                              | État               |
| ---------------------------------------------------------------- | ------------------ |
| N'importe qui pouvait devenir admin                              | Corrigé, testé     |
| Mot de passe enregistré en clair après modification              | Corrigé, testé     |
| Impossible de créer un outil ou un projet                        | Corrigé, testé     |
| Suppression d'un outil sans effet                                | Corrigé, testé     |
| Renouvellement de session toujours refusé                        | Corrigé, testé     |
| Lieu refusé dès qu'il a une photo                                | Corrigé, testé     |
| Photo d'un projet effacée à chaque modification                  | Corrigé, testé     |
| Build impossible avec la version de TypeScript installée         | Corrigé            |

## Bugs trouvés et corrigés pendant la refonte

| Bug                                                                               | Trouvé par               |
| --------------------------------------------------------------------------------- | ------------------------ |
| Limite de tentatives de connexion contournable avec de fausses adresses IP        | Attaque manuelle         |
| Page Outils vide quand aucun filtre n'est choisi                                  | Captures d'écran         |
| Page Prêts qui plante pendant le chargement                                       | Captures d'écran         |
| Connexion jamais refermée sur la page d'accueil                                   | Parcours complets        |
| Erreur 500 occasionnelle entre le site et l'API après 5 secondes d'inactivité     | Lecture des journaux     |

La correction de l'erreur 500 est un réglage de durée de connexion. Elle n'a pas de test automatique.

## Sécurité vérifiée

- **Comptes :** mots de passe hachés, réponse identique que l'e-mail existe ou non, blocage après 10 échecs par compte.
- **Sessions :** jeton absent du stockage du navigateur, renouvelé à chaque usage ; sa réutilisation ferme tous les appareils.
- **Cloisonnement :** aucun accès aux outils, projets, lieux, prêts et contacts d'un autre utilisateur.
- **Photos :** stockées en base, 500 par compte, effacées avec le compte, contenu vérifié, métadonnées (dont la position GPS) retirées, 4 Mo maximum.
- **Pages :** un script injecté dans la page est bloqué.
- **Données :** injection SQL sans effet, liens `javascript:` refusés, erreurs internes jamais affichées.

## Accessibilité et mobile

10 pages et la fenêtre de prêt sont contrôlées avec axe (WCAG 2.1 AA), sur ordinateur et mobile : aucune erreur
détectée et aucun débordement en largeur. Les animations se désactivent si la personne l'a demandé dans ses réglages.
Un outil automatique ne détecte qu'une partie des problèmes d'accessibilité.

## Ce qui n'a pas été testé

- **Docker** : impossible à lancer dans l'environnement de test.
- **Migration de ta vraie base** : elle a été essayée sur le schéma de `develop` avec des données d'exemple (outil prêté
  plusieurs fois, catégories en double). Fais quand même une sauvegarde avant.
- **Safari et Firefox**, et un vrai téléphone.
- **La charge** : beaucoup d'utilisateurs en même temps.

## Relancer les tests

Les commandes sont dans le `README.md`. GitHub les lance aussi à chaque envoi de code, et le premier
passage a réussi, migration comprise.
