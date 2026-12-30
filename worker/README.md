# Déploiement des cours en direct — DAVID LUSÓFONO

Ce dossier contient le serveur léger (**Cloudflare Worker gratuit**) qui protège votre compte **Daily.co** et envoie les **notifications push gratuites** (sans Blaze, sans carte bancaire, sans service payant).

## 1. Protections intégrées côté serveur
- **Verrouillage atomique** : Durable Object SQLite (`LiveSessionLockDO`, compatible **forfait gratuit Cloudflare Workers** via `new_sqlite_classes`). Bloque les doubles clics (HTTP 409) et les courses budgétaires entre deux démarrages simultanés. Cloudflare KV n'est jamais utilisé comme verrou.
- **Plafond mensuel strict** : **9 000 minutes-participants / mois** (blocage automatique des nouveaux cours à 95 %, soit 8 550 min).
- **Pagination fail-closed & changement de mois** : analyse les réunions depuis 24 h avant le 1er du mois UTC, déduplique par identifiant et bloque tout nouveau cours si l'historique dépasse 1 000 réunions ou si Daily.co ne répond pas.
- **Limites par séance** : **15 participants max**, **60 minutes max**, `enable_recording: false` et `start_cloud_recording: false` (aucun enregistrement cloud).
- **Fermeture vérifiée et rollback** : expulsion active (`GET /v1/presence` puis `POST /v1/rooms/{name}/eject`) suivie de `DELETE /v1/rooms/{name}` avec vérification HTTP. En cas d'échec, la salle est ajoutée à la file de nettoyage automatique retentée chaque minute par le Cron.
- **Notifications Web Push sécurisées** : domaines stricts (`fcm.googleapis.com`, Mozilla, Apple, Windows), **5 appareils max par utilisateur**, suppression individuelle, limitation des tests (3 / 10 min, délai 30 s), lots <= 25 sous-requêtes, marquage anti-doublon avant envoi et consultation du vrai statut via `GET /sessions/statuses`.
- **Modération du chat et des micros** : le chat intégré Daily.co Prebuilt reste uniquement en mémoire (non stocké) et n'inclut pas la suppression individuelle de message ni de filtres automatiques. Pour couper réellement un micro ou retirer un participant, utilisez le panneau « Personnes » de la vidéo Daily.co.

## 2. Créer un compte Daily.co gratuit (SANS carte bancaire)
1. Rendez-vous sur https://www.daily.co et créez un compte gratuit.
2. **N'ajoutez aucune carte bancaire.**
3. Dans *Developers → API Keys*, copiez votre clé API.

## 3. Générer vos clés VAPID (notifications push gratuites)
Exécutez une seule fois en local :
```bash
npx web-push generate-vapid-keys
```
Conservez :
- `Public Key` → variable publique `VITE_VAPID_PUBLIC_KEY` (frontend) **et** secret `VAPID_PUBLIC_KEY` (Worker).
- `Private Key` → secret `VAPID_PRIVATE_KEY` (Worker **uniquement**, jamais dans le frontend).

## 4. Configurer le Worker (NE PAS exécuter avant votre validation)
Depuis le dossier `worker/` :
```bash
cp wrangler.live.toml.example wrangler.live.toml
npx wrangler kv namespace create LIVE_KV
```
Collez l'ID `LIVE_KV` dans `wrangler.live.toml` (miroir secondaire optionnel — le verrou principal est le Durable Object `LIVE_LOCK` déclaré via `new_sqlite_classes`), puis ajoutez les secrets chiffrés :
```bash
npx wrangler secret put DAILY_API_KEY --config wrangler.live.toml
npx wrangler secret put VAPID_PUBLIC_KEY --config wrangler.live.toml
npx wrangler secret put VAPID_PRIVATE_KEY --config wrangler.live.toml
```

## 5. Quand vous serez prêt à déployer (NE PAS exécuter avant votre validation)
1. Publiez les règles Firestore mises à jour (`firestore.rules`).
2. Déployez le Worker :
   ```bash
   npx wrangler deploy --config wrangler.live.toml
   ```
3. Ajoutez dans les variables d'environnement de build du frontend :
   - `VITE_LIVE_API_URL=https://david-lusofono-live.<votre-sous-domaine>.workers.dev`
   - `VITE_VAPID_PUBLIC_KEY=<votre-cle-publique-vapid>`
4. Reconstruisez et redéployez le site principal (`npm run build`).
5. Testez sur un véritable Android (Chrome) et un véritable iPhone (iOS 16.4+ ajouté à l'écran d'accueil via Partager → Sur l'écran d'accueil).
