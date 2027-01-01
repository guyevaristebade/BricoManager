# BricoManager

Range tes outils, suis tes projets de bricolage et retrouve ce que tu as prêté.

| Dossier  | Contenu                                                   |
| -------- | --------------------------------------------------------- |
| `server` | API : Express 5, TypeScript, Prisma, PostgreSQL           |
| `web`    | Site : Next.js, React, CSS, GSAP pour les scènes au scroll |
| `doc`    | Cahier des charges, maquettes, rapport de tests           |

## Lancer avec Docker

```bash
cp .env.example .env   # remplis les deux valeurs
docker compose up --build
```

Ouvre ensuite http://localhost:3000.

## App Windows et téléphone

Le site et l'app Windows partagent la même base en ligne : ce qui est ajouté sur l'un apparaît sur l'autre.

- **Téléphone** : ouvrir le site, puis « Ajouter à l'écran d'accueil ».
- **Windows** : `desktop/` contient une petite app (Electron) qui affiche le site dans sa propre fenêtre et garde chaque jour une copie complète, photos comprises, dans Documents, dossier « BricoManager ». Les 14 dernières sont conservées.
- **Mac** : la même app, pour les puces Apple, dans `BricoManager-Mac.dmg`.
- L'adresse du site est dans `desktop/adresse.json`. Si elle change, il faut refaire l'installateur ; les autres mises à jour du site arrivent toutes seules.
- L'installateur est fabriqué, installé et testé sur un vrai Windows par `.github/workflows/windows.yml`. Créer une version comme `v1.0.1` sur la page Releases de GitHub publie le fichier, une fois les tests réussis, à cette adresse fixe : https://github.com/guyevaristebade/BricoManager/releases/latest/download/BricoManager-Setup.exe
- Une copie `.bricomanager` se récupère depuis la page Compte, y compris sur un autre hébergement : c'est aussi le moyen de déménager.

## Lancer sans Docker

Il faut Node 22 et PostgreSQL.

```bash
# API, sur le port 3001
cd server
cp .env.example .env   # remplis DATABASE_URL et ACCESS_TOKEN_SECRET
npm install
npm run db:generate
npm run db:deploy
npm run db:seed
npm run dev

# Site, sur le port 3000, dans un second terminal
cd web
npm install
npm run dev
```

Si ta base vient de l'ancienne branche `main` (migrations d'août 2025), recrée-la : comme sur `develop`, l'historique
repart de `20251015095827_init`. Une base créée depuis `develop` se met à jour sans perte avec `npm run db:deploy`.

## Photos

Les photos sont stockées dans PostgreSQL, table `Image`. Aucun service externe n'est nécessaire.

- Chaque photo est convertie en WebP : 1200 px au maximum, plus une miniature de 480 px pour les listes.
- Le navigateur la garde un an : la base n'est lue qu'au premier affichage.
- Une sauvegarde de la base contient aussi les photos. Compte moins de 200 Ko par photo en général, avec 500 photos par compte.
- Au-delà de quelques Go, un stockage objet (S3, R2) devient plus économique. Seul
  `server/src/common/services/image.service.ts` serait à changer.

Pour devenir admin (gestion des catégories), modifie ton compte dans la base :

```sql
UPDATE "User" SET role = 'ADMIN' WHERE email = 'toi@exemple.fr';
```

## Tester

```bash
cd server && npm test        # API, sur la base « bricomanager_test », recréée à chaque fois
cd web && npm test           # interface
cd web && npm run test:e2e   # parcours complets, après « npm run build » dans les deux dossiers
```

Variables utiles : `TEST_DATABASE_URL`, `E2E_DATABASE_URL`, `CHROMIUM_PATH`.
La base des parcours complets doit être migrée et contenir les catégories (`db:deploy` puis `db:seed`).

## Réserver l'accès à certaines personnes

Mets leurs e-mails dans la variable `ALLOWED_EMAILS` de l'API, séparés par des virgules. Eux seuls peuvent alors
s'inscrire et se connecter. Retirer un e-mail de la liste coupe son accès en 15 minutes au plus.

`MAX_ACCOUNTS` limite le nombre de comptes, avec ou sans liste d'e-mails. Supprimer un compte libère sa place.

## Mettre en ligne gratuitement : Vercel et Neon

`vercel.json` place le site et l'API dans un seul projet Vercel, à la même adresse. La base PostgreSQL est chez Neon.
Chaque envoi sur `main` applique les migrations et met le site à jour.

Variables du projet Vercel :

| Variable              | Valeur                                                    |
| --------------------- | --------------------------------------------------------- |
| `DATABASE_URL`        | Adresse Neon avec « -pooler », pour l'API                 |
| `DIRECT_URL`          | La même sans « -pooler », pour les migrations             |
| `ACCESS_TOKEN_SECRET` | 32 caractères aléatoires ou plus                          |
| `ALLOWED_EMAILS`      | Comptes admis, séparés par des virgules                   |
| `MAX_ACCOUNTS`        | `2` : l'inscription se ferme après deux comptes           |
| `STORAGE_LIMIT_MB`    | `1024` : place offerte par Neon, pour la jauge de l'accueil |
| `CLIENT_IP_HEADER`    | `x-real-ip`                                               |

Vercel refuse les envois de plus de 4,5 Mo : le navigateur réduit donc les grandes photos avant de les envoyer.
La formule gratuite de Vercel est réservée à un usage personnel, non commercial.

## Mettre en ligne sur Render

`render.yaml` place le site et l'API dans un seul service (`deploy/start.mjs`), plus la base. La base gratuite de Render
**expire 30 jours après sa création**.

## Mettre en ligne ailleurs

- `API_URL` est lue **au moment du build** du site.
- Le site doit être servi en HTTPS, sinon le navigateur refuse le cookie de session.
- Règle `TRUST_PROXY` sur le nombre exact de proxys devant l'API. Celui qui reçoit les visiteurs doit réécrire
  l'en-tête `X-Forwarded-For`.
- L'API ne doit pas être exposée directement : seul le site a besoin d'y accéder.

## API

Toutes les routes commencent par `/api/v1`. Sauf mention contraire, il faut un en-tête `Authorization: Bearer <jeton>`.

| Méthode                 | Route                       | Rôle                                                       |
| ----------------------- | --------------------------- | ---------------------------------------------------------- |
| POST                    | `/auth/register`            | Créer un compte (public)                                   |
| POST                    | `/auth/login`               | Se connecter (public)                                      |
| POST                    | `/auth/refresh`             | Renouveler la session (cookie)                             |
| POST                    | `/auth/logout`              | Se déconnecter (cookie)                                    |
| PUT                     | `/auth/password`            | Changer de mot de passe, ferme les autres appareils        |
| DELETE                  | `/auth/account`             | Supprimer son compte et ses données                        |
| GET, PATCH              | `/users/me`                 | Lire, modifier son profil                                  |
| GET, POST               | `/tools`                    | Lister (`search`, `status`, `locationId`, `categoryId`), ajouter |
| GET, PATCH, DELETE      | `/tools/:id`                | Lire, modifier, supprimer un outil                         |
| GET, POST               | `/locations`                | Lister, ajouter un lieu                                    |
| GET, PATCH, DELETE      | `/locations/:id`            | Lire (avec ses outils), modifier, supprimer un lieu        |
| GET, POST               | `/projects`                 | Lister, créer un projet                                    |
| GET, PATCH, DELETE      | `/projects/:id`             | Lire, modifier, supprimer un projet                        |
| PUT                     | `/projects/:id/tools`       | Choisir les outils d'un projet                             |
| GET, POST               | `/borrowers`                | Lister, ajouter une personne                               |
| GET, PATCH, DELETE      | `/borrowers/:id`            | Lire, modifier, supprimer une personne                           |
| GET, POST               | `/loans`                    | Lister, enregistrer un prêt                                |
| POST                    | `/loans/:id/return`         | Enregistrer un retour, complet ou non                      |
| GET                     | `/images/:id`               | Photo (publique, `?size=small` pour la miniature)          |
| GET                     | `/categories`               | Lister les catégories                                      |
| POST, PUT, DELETE       | `/categories`, `/categories/:id` | Gérer les catégories (admin)                          |
| GET                     | `/health`                   | État du service (public)                                   |

Les photos s'envoient en `multipart/form-data`, dans le champ `image`.

## Pas encore fait

- Vérification de l'adresse e-mail et mot de passe oublié : il faut un service d'envoi d'e-mails.
- Rappels automatiques avant la date de retour d'un prêt.
- Gestion des utilisateurs par un admin.
