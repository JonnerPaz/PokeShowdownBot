# Local Development

> Read this in [Español](/docs/es/local-development.md) ·
> [Docs Home](/docs/en/README.md)

This guide takes a fresh checkout to a running bot and, optionally, a local
Telegram Mini App.

## Prerequisites

- **Node.js 22.12+** (strict ESM; CI runs Node 26).
- **pnpm 10** (`corepack enable pnpm`).
- **Docker and Docker Compose** for the local PostgreSQL 18 container (or a
  Supabase project).
- A **Telegram bot token** from [@BotFather](https://t.me/botfather).
- For the Mini App: a public HTTPS URL (tunnel or reverse proxy) pointing to
  local port `5000`.

## 1. Install dependencies

```bash
git clone https://github.com/JonnerPaz/pokeshowdown_bot.git
cd pokeshowdown_bot
corepack enable pnpm
pnpm install
```

`pnpm install` also configures Husky git hooks (`pre-commit`, `commit-msg`,
`pre-push`).

## 2. Configure the environment

```bash
cp env-sample.env .env
```

Minimum configuration for local polling:

```env
API_KEY="your_telegram_bot_token"
DATABASE_URL="postgresql://postgres:postgres@localhost:2300/pokemons"
BOT_MODE="polling"
DROP_PENDING_UPDATES="true"
GENERATE_ALLOWED_USERNAME="your_telegram_username"
```

Setting `GENERATE_ALLOWED_USERNAME` (without `@`) lets you test
`/generate_pokemon` and other operator commands locally. See
[Operations](/docs/en/operations.md#configuration) for the full list of
variables.

## 3. Start PostgreSQL

Start only the database service from `compose.yaml` (exposed on host port
`2300`, overridable via `DB_PORT_BIND`):

```bash
docker compose up -d db
docker compose ps
```

To run the entire stack inside containers instead:

```bash
docker compose up -d --build
```

Do not run `pnpm dev` on the host at the same time as the `bot` container: both
bind to port `5000` and would poll Telegram simultaneously.

## 4. Prepare the database and Prisma client

```bash
pnpm prisma:generate
pnpm prisma:deploy
```

- `pnpm prisma:generate` regenerates `generated/prisma` after install or schema
  edits.
- `pnpm prisma:deploy` (or `pnpm db:migrate` without Prisma CLI) applies
  existing SQL migrations.
- When changing `prisma/schema.prisma`, create a migration:

  ```bash
  pnpm prisma:migrate -- --name describe_the_change
  ```

  Commit the schema, migration folder, and regenerated client together.

## 5. Run the application

```bash
pnpm dev
```

`pnpm dev` runs `tsx watch src/index.ts` and `vite build --watch` in parallel.

Useful scripts:

```bash
pnpm dev:bot        # bot only (watch mode)
pnpm dev:web        # Mini App Vite watcher only
pnpm build          # production build (esbuild server + Vite client)
pnpm start          # build via prestart, then run node dist/index.js
node dist/index.js  # run an existing build without rebuilding
```

## 6. Enable the Mini App locally (optional)

Telegram only opens Mini Apps over HTTPS:

1. Expose local port `5000` over HTTPS (for example, `pnpm tunnel` if
   `cloudflared` is installed).
2. Set `WEBAPP_URL` in `.env` without a trailing slash:

   ```env
   WEBAPP_URL="https://your-public-host.example"
   ```

3. Restart `pnpm dev`. The bot mounts `/api` and `/admin` and registers the
   **Open Arena** menu button.
4. Send `/battle` in Telegram to open the Arena.

> [!NOTE] The **Open Arena** menu button persists at bot scope until changed;
> use a dedicated test bot for local experiments.

## 7. Health and smoke checks

```bash
curl http://localhost:5000/health
# {"status":"ok"}

curl http://localhost:5000/api/health
# {"status":"ok"} — only when WEBAPP_URL is enabled
```

In Telegram, verify: `/start` → `/register` → `/generate_pokemon` (requires
`GENERATE_ALLOWED_USERNAME`) → `/pokemons` → `/battle` (requires `WEBAPP_URL`).

## 8. Run the quality gates

```bash
pnpm test
pnpm run typecheck
pnpm lint
pnpm format:check
pnpm run build
```

See [Testing](/docs/en/testing.md) for the test harness and PostgreSQL
integration suite.

## Troubleshooting

- **`API_KEY is not defined`:** Set `API_KEY` in `.env` and restart.
- **Prisma cannot reach the database:** Start `docker compose up -d db`, confirm
  port `2300`, and verify `DATABASE_URL`.
- **`Cannot find module 'generated/prisma'`:** Run `pnpm prisma:generate`.
- **Port `5000` is already in use:** Stop any running bot/container, or change
  `PORT` in `.env`.
- **`/generate_pokemon` is ignored or denied:** Set `GENERATE_ALLOWED_USERNAME`
  in `.env` to your Telegram username (without `@`) and restart.
- **Mini App is blank or returns 404:** Run `pnpm build:web` (or keep `pnpm dev`
  running); ensure `WEBAPP_URL` starts with `https://` with no trailing `/`.
- **`/battle` says the Arena is unavailable:** Set `WEBAPP_URL` to a valid HTTPS
  origin and restart.
- **Mini App API calls return `401`:** Open the app from Telegram (not a plain
  browser) and verify `API_KEY` / `WEBAPP_AUTH_MAX_AGE_SEC`.
