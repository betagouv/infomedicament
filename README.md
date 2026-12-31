# Info Medicament

Code source du service numérique [Info Medicament](https://beta.gouv.fr/startups/infomedicament.html).

## Développement

Le projet est basé sur [Next.js](https://nextjs.org/)
et utilise le [DSFR](https://www.systeme-de-design.gouv.fr/)
via [react-dsfr](https://github.com/codegouvfr/react-dsfr).

Deux bases de données sont utilisées :

- PostgreSQL pour toutes les données propres au projet Info Médicament;
- MySQL pour héberger une copie de la base de données publique des médicaments originale de l'ANSM.
  Ces données sont utilisés à l'identique et la base MySQL n'est pas modifiée.

Un fichier `.env.local` est attendu par la configuration Dev Containers, et
permet aussi de configurer explicitement l'environnement local. Vous pouvez
partir du modèle fourni :

```bash
cp .env.local.model .env.local
```

Les variables principales sont :

- `DATABASE_URL` : l'URL PostgreSQL utilisée par l'application;
- `PDBM_URL` : l'URL MySQL de la copie locale de la BDPM.
- `RATE_LIMIT` : la limite par minute et par IP, appliquée séparément aux navigations de pages et aux endpoints applicatifs (200 par défaut). Les ressources statiques et les requêtes RSC/prefetch internes à Next.js ne sont pas comptées;
- `RATE_LIMIT_ENABLED` : définir à `false` pour désactiver temporairement ces deux limites, notamment pendant les tests de charge.
- `MAINTENANCE_MODE` : définir à `true` pour afficher la page de maintenance et retourner une réponse HTTP 503 sur les pages et endpoints applicatifs.

`DATABASE_URL` doit être définie si vous lancez l'application hors Dev Container.
Dans le Dev Container, l'application sait aussi utiliser les identifiants
PostgreSQL par défaut du service `db-postgres`.

`PDBM_URL` est optionnelle avec la configuration Dev Containers fournie : si elle
n'est pas définie, l'application utilise les identifiants MySQL par défaut du
conteneur (`root` / `mysql`) sur la base `pdbm_bdd`. Vous pouvez tout de même la
définir explicitement si vous utilisez votre propre service MySQL.

### Dev Containers

Le projet inclut une configuration Dev Containers dans `.devcontainer/`. Elle
démarre un environnement de développement avec l'application Next.js, PostgreSQL,
MySQL et OpenSearch, puis lance `npm install` à la création du conteneur.

Cette configuration est pratique pour avoir les mêmes services locaux que le
reste de l'équipe, mais elle n'est pas obligatoire : vous pouvez aussi utiliser
votre installation habituelle de Node.js et pointer `DATABASE_URL` et `PDBM_URL`
vers vos propres bases locales.

## Installation

### Lancer le serveur NextJS

```bash
npm install
npm run dev
```

### Lancer les tests

_NB: certains tests d'intégration nécessitent un accès aux bases de données en local._

```
npm test
```

### Formater le code

```bash
npm run format
npm run format:check
```

Prettier formate les fichiers pris en charge du dépôt et respecte `.gitignore`
et `.prettierignore`. La CI vérifie le formatage à chaque pull request vers `main`
et à chaque push sur `main`.

### Charger les données issue de la BDPM

Info Médicament fonctionne avec les données
de la base de données publique des médicaments.
Celles-ci sont transmises sous la forme d'un dump
`.sql` et d'un dossier contenant les images.

Ces données sont stockées par MySQL, et doivent être restaurée
depuis le dump transmis par l'ANSM. La base de données MySQL
ne doit pas être modifiée, et doit rester un simple clone
de la base de données publique des médicaments.

### Données spécifiques à l'application

Info Médicament utilise une base de données PostgreSQL
pour stocker les données spécifiques à l'application :

- les index de recherche plein texte

Vous devez d'abord jouer les migrations pour créer les tables,
puis charger les données. La base MySQL doit être accessible préalablement.

```bash
# Créer les tables
kysely migrate:latest

# Charger les index de recherche
kysely seed run
```

### Restaurer une sauvegarde PostgreSQL de Scalingo en local

Le script de restauration remplace le contenu de la base PostgreSQL du Dev
Container par la dernière sauvegarde Scalingo disponible. La staging est utilisée
par défaut :

```bash
./scripts/scalingo/restore_db.sh
```

Pour uniquement télécharger la dernière sauvegarde sans la restaurer :

```bash
./scripts/scalingo/download_db_backup.sh
./scripts/scalingo/download_db_backup.sh --env prod
```

Les sauvegardes sont conservées dans `data/backups/` par défaut. Un chemin de
sortie peut être choisi avec `--output /path/to/backup.tar.gz`.

Il faut au préalable avoir démarré les services du Dev Container, être connecté
avec la CLI Scalingo et avoir accès à l'application concernée. Pour restaurer la
production ou utiliser une sauvegarde déjà téléchargée :

```bash
./scripts/scalingo/restore_db.sh --env prod
./scripts/scalingo/restore_db.sh --input /path/to/backup.tar.gz
```

La restauration détruit les données PostgreSQL locales existantes, demande une
confirmation et joue ensuite les migrations Kysely. Consultez
`./scripts/scalingo/restore_db.sh --help` pour toutes les options.

## Déploiement

L'application est déployée sur Scalingo.

### Cache Next.js

Au démarrage, l'application utilise Redis pour partager le cache Next.js entre
les conteneurs lorsque `SCALINGO_REDIS_URL` ou `REDIS_URL` est définie. Si Redis
est configuré mais inaccessible, le démarrage échoue afin d'éviter que les
instances utilisent des caches locaux incohérents. Sans URL Redis, le cache
local standard de Next.js est conservé.

Les lectures partagées utilisent `"use cache: remote"` et le profil global `default`
(revalidation après 24 heures, expiration après sept jours). Grist utilise
également le cache partagé. Les recherches en texte libre restent sans cache
persistant. Voir [la politique de cache](docs/cache-policy.md).

### Invalidation après un import

Configurer `CACHE_INVALIDATION_TOKEN` avec un secret aléatoire dans l’application
et dans le workflow d’import. Après validation de l’import et mise à jour des
index dérivés, appeler :

```sh
curl --fail-with-body --request POST \
  --header "Authorization: Bearer ${CACHE_INVALIDATION_TOKEN}" \
  "${APP_URL}/api/invalidate"
```

Aucun corps de requête n’est nécessaire. Cette route invalide toutes les pages et
leurs données en cache ; elles sont régénérées lors des prochaines requêtes,
sans nouveau build. Le warmup des pages au build est conservé. La route retourne
503 sans secret configuré, 401 si l’authentification échoue, et 200 lorsque
l’invalidation est demandée. Voir [la politique de cache](docs/cache-policy.md)
pour les conditions de déploiement et les limites du cache local.

Définir `HOSTNAME` et `PORT` dans l’environnement de déploiement. Le lanceur
`start.mjs` conserve ces valeurs sans les modifier.

### Review Apps

Chaque pull request déploie automatiquement une review app sur Scalingo.

### Staging

Scalingo est paramétré pour déployer automatiquement la branche `staging` de GitHub sur https://staging.infomedicament.incubateur.net/

### Production

Scalingo est paramétré pour déployer automatiquement la branche `production` de GitHub sur https://infomedicament.beta.gouv.fr

La branche "production" est protégée et nécessite de faire une pull request pour pouvoir être mise à jour.

## Tests

On utilise différents types de tests.

- des tests unitaires (\*.test.ts)
- des tests d'integration (\*.integration.test.ts) qui nécessitent d'avoir une copie locale des données de staging
- des tests d'UI (snapshots) (\*.ui.test.tsx) qui stockent l'état attendu de certaines pages et nous prévient en cas de régressions

Chacuns de ces types de tests peuvent être exécutés séparemments (voir les commandes dédiées dans le package.json)
