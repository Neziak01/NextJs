# Second cerveau 🧠

Note ce que tu apprends (vidéo, article, discussion) depuis ton téléphone.
Chaque matin, Claude t'envoie un mail de **révision espacée** avec des questions de rappel actif.

## Principe

- **Saisie** : app web mobile (PWA). Sur Android, « Partager » depuis YouTube/Chrome pré-remplit le formulaire.
- **Planification** : algorithme **FSRS** (celui d'Anki). Premier rappel J+1, puis intervalles qui s'allongent
  selon tes réponses (Oublié / Difficile / Bien / Facile). Rétention visée : 90 %.
- **Mail quotidien** : tâche planifiée Claude Code (cloud). Elle lit les sujets dus, écrit des questions
  et un commentaire personnalisés, envoie via Gmail. Chaque sujet a un lien signé « Répondre et noter » :
  pas besoin de se connecter depuis le mail.

## Pile

Next.js 15 · Postgres (Neon) · Drizzle · Auth.js (Google) · ts-fsrs · Tailwind 4 · Vercel.

## Routes

| Route | Rôle |
|---|---|
| `/` | Ajout rapide + stats (cible du partage Android) |
| `/review` | Révision des sujets dus |
| `/topics`, `/topics/[id]` | Liste, recherche, édition, historique |
| `/r/[token]` | Révision depuis le mail (lien signé, sans connexion) |
| `GET /api/agent/due` | Sujets dus + contexte pour Claude (Bearer `AGENT_TOKEN`) |
| `POST /api/agent/prompts` | Claude enregistre les questions posées |

## Mise en place

1. **Vercel** : importer ce dépôt. Ajouter **Neon** (Storage → Marketplace) → `DATABASE_URL` créé.
2. **Google OAuth** : console.cloud.google.com → Identifiants → ID client OAuth (Web).
   Redirection : `https://<app>.vercel.app/api/auth/callback/google`.
3. **Variables** Vercel : voir `.env.example`.
4. **Base** : `DATABASE_URL=… npm run db:migrate` (ou coller `drizzle/0000_init.sql` dans l'éditeur SQL Neon).
5. **Téléphone** : ouvrir l'app → « Ajouter à l'écran d'accueil ».
6. **Mail quotidien** : tâche planifiée Claude avec `docs/claude-daily-prompt.md`.

## Dev local

```bash
cp .env.example .env.local   # remplir
npm install
npm run db:migrate
npm run dev
```
