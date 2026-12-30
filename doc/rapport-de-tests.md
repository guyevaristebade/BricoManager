# Rapport de tests de BricoManager

30 décembre 2026, branche `refonte-2026`.

## Résultat

**121 tests sur 121 réussis.** Aucune faille connue dans les dépendances (`npm audit`).

| Suite                 | Tests | Réussis | Conditions                                                        |
| --------------------- | ----- | ------- | ----------------------------------------------------------------- |
| API                   | 77    | 77      | Vraie base PostgreSQL 16, recréée à partir des migrations         |
| Interface             | 22    | 22      | Composants et client API, navigateur simulé                       |
| Parcours complets     | 22    | 22      | 11 parcours, en format ordinateur et mobile, dans Chrome          |

Les tests de l'API exécutent 96 % des lignes du serveur et 87 % des branches. Cela mesure le code parcouru, pas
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
- **Photos :** contenu vérifié, métadonnées (dont la position GPS) retirées, 5 Mo maximum.
- **Pages :** un script injecté dans la page est bloqué.
- **Données :** injection SQL sans effet, liens `javascript:` refusés, erreurs internes jamais affichées.

## Accessibilité et mobile

10 pages et la fenêtre de prêt sont contrôlées avec axe (WCAG 2.1 AA), sur ordinateur et mobile : aucune erreur
détectée et aucun débordement en largeur. Les animations se désactivent si la personne l'a demandé dans ses réglages.
Un outil automatique ne détecte qu'une partie des problèmes d'accessibilité.

## Ce qui n'a pas été testé

- **Docker** : impossible à lancer dans l'environnement de test.
- **Migration avec des données existantes** : elle a été appliquée à l'ancien schéma, mais vide. Fais une sauvegarde
  avant de l'appliquer à une base qui contient des données.
- **Cloudinary** avec un vrai compte : les tests utilisent le stockage local.
- **Safari et Firefox**, et un vrai téléphone.
- **La charge** : beaucoup d'utilisateurs en même temps.

## Relancer les tests

Les commandes sont dans le `README.md`. GitHub les lance aussi à chaque envoi de code, et le premier
passage a réussi, migration comprise.
