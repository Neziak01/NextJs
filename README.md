# Bureau des agents

Une équipe de 5 agents IA (Claude) qui gère une boutique e-commerce.
Ils se réunissent dans un « bureau » partagé. Tu regardes, tu interviens, tu valides.

Inspiré de la vidéo Cube Network « J'ai donné 100€ à 5 agents IA pour lancer une entreprise ».

## L'équipe

| Agent | Poste | Modèle | Peut proposer |
|---|---|---|---|
| Karim | Directeur : ouvre et clôt les réunions, tient le budget | Opus | budget, pause/activation campagne |
| Victor | Marketing / media buyer Meta | Opus | nouvelles pubs, budget, pause/activation |
| Mawa | Boutique et fiche produit | Opus | réécriture de fiche produit |
| Jad | Analyste : entonnoir, coûts, marge | Opus | notes |
| Théo | Alternant réseaux sociaux | Haiku (moins cher) | posts Instagram/TikTok |

Les fiches de poste sont dans `lib/agents.ts`. Modifie-les librement.

## Fonctionnement

- **Réunion** : Karim ouvre, chacun parle à son tour, Karim tranche et liste les décisions.
- **Outils des agents** : tableau de bord, campagnes Meta, produits Shopify, actions en cours.
- **Rien ne s'exécute sans toi** : les agents *proposent* des actions. Tu cliques Approuver ou Refuser.
- **Exécution auto** après validation : modifier une fiche produit Shopify, changer le budget/jour d'une campagne, mettre en pause ou activer une campagne. Les nouvelles pubs et les posts sont à créer à la main.
- **Joker** : écris à toute l'équipe, ou à un agent précis qui répond tout de suite.
- **Garde-fous** : plafond pub/jour, budget total, plafond de coût IA. Une seule réunion à la fois.
- **Compteurs** : pub dépensée, budget restant, ventes, coût IA (en tokens).

## Lancer en local

```bash
npm install
cp .env.example .env.local   # puis remplis les valeurs
npm run dev                  # http://localhost:3000
```

Seule la clé Claude est obligatoire (`ANTHROPIC_API_KEY`, depuis console.anthropic.com).
Sans Shopify ni Meta, l'app tourne en **mode démo** avec des données fictives.

### Brancher Shopify

1. Admin Shopify → Paramètres → Applications → Développer des applications → créer une app.
2. Scopes Admin API : `read_products`, `write_products`, `read_orders`.
3. Installer l'app, copier le jeton dans `SHOPIFY_ADMIN_TOKEN`, et le domaine `xxx.myshopify.com` dans `SHOPIFY_STORE_DOMAIN`.

### Brancher Meta Ads

1. developers.facebook.com → créer une app « Business » → ajouter Marketing API.
2. Générer un jeton avec `ads_read` et `ads_management` (idéalement un utilisateur système du Business Manager).
3. Remplir `META_ACCESS_TOKEN` et `META_AD_ACCOUNT_ID` (format `act_123…`).
4. Le changement de budget marche si le budget est défini au niveau campagne.

## Mettre en ligne (Vercel)

1. Projet Vercel relié à ce dépôt GitHub.
2. Storage → ajouter **Upstash Redis** (gratuit) et le connecter au projet. Les variables `KV_REST_API_*` arrivent toutes seules.
3. Variables : `ANTHROPIC_API_KEY`, `APP_PASSWORD`, et si besoin les clés Shopify / Meta.
4. Redéployer.

Sécurité en ligne :
- Tout le site demande le mot de passe `APP_PASSWORD` (identifiant au choix).
- Sans `APP_PASSWORD`, le site refuse tout accès.
- Sans base Redis, les réunions sont bloquées (rien ne serait sauvegardé).
- Les réunions avancent un agent à la fois : chaque appel reste sous la limite de temps de Vercel.

## Limites connues

- En local, les données sont dans `data/state.json`. En ligne, dans Upstash Redis.
- Les agents ne peuvent pas passer commande : teste toi-même ton tunnel d'achat sur mobile.
- Sans pixel Meta bien installé, les agents pilotent à l'aveugle.
