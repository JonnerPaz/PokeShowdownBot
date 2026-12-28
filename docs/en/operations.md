# Operations

> Read this in [Español](/docs/es/operations.md) ·
> [Docs Home](/docs/en/README.md)

This guide covers runtime modes, environment variables, health checks, graceful
shutdown, and operational constraints.

## Runtime modes

PokeBotShowdown supports **polling** and **webhook** modes.

### Polling mode (default)

Recommended for local development, homelabs, and dynamic-IP environments:

- Selected when `BOT_MODE="polling"`, or when `BOT_MODE` is unset and
  `WEBHOOK_URL` is empty.
- Needs no inbound port or TLS for bot updates (outbound HTTPS only).
- Deletes any stale webhook on startup and respects `DROP_PENDING_UPDATES`.
- Express still listens on `PORT` for `/health` and—if `WEBAPP_URL` is set to a
  public HTTPS origin pointing at this server—the Mini App Arena also works in
  polling mode.

### Webhook mode

Recommended for cloud PaaS deployments (Render, Fly.io) with a stable public
HTTPS endpoint:

- Selected when `BOT_MODE="webhook"` or when `WEBHOOK_URL` is set.
- Requires both `WEBHOOK_URL` and `WEBHOOK_SECRET`.
- Telegram requires `WEBHOOK_SECRET` to contain only `A-Za-z0-9_-` (1–256
  characters). Generate it with `openssl rand -hex 32` (avoid base64 strings
  containing `+`, `/`, or `=`).
- Registers the webhook with `secret_token` and validates
  `X-Telegram-Bot-Api-Secret-Token`.
- Uses a 30-second webhook timeout with `onTimeout: "return"` and a root error
  boundary that answers `200 OK` to prevent Telegram retry deadlocks.

## Configuration

See [env-sample.env](/env-sample.env) for the complete template. Never commit
real secrets.

### Core & Telegram

- **`API_KEY`** _(required)_ — Telegram bot token from `@BotFather`.
- **`PORT`** _(default `5000`)_ — HTTP port for `/health`, Mini App, and webhook
  traffic.
- **`BOT_MODE`** _(inferred)_ — `polling` or `webhook`.
- **`DROP_PENDING_UPDATES`** _(default `false`)_ — Drop queued Telegram updates
  on startup.
- **`WEBHOOK_URL`** _(webhook mode)_ — Public HTTPS webhook URL (e.g.
  `https://app.example.com/webhook`).
- **`WEBHOOK_SECRET`** _(webhook mode)_ — Secret token (`A-Za-z0-9_-`) verified
  on incoming webhook requests.
- **`TUNNEL_TOKEN`** _(optional)_ — Connector token used only by the Compose
  `cloudflared` profile.

### Mini App & Arena

- **`WEBAPP_URL`** _(optional)_ — Public `https://` origin (no trailing slash).
  Empty disables `/api`, `/admin`, and the menu button.
- **`WEBAPP_AUTH_MAX_AGE_SEC`** _(default `86400`)_ — Max accepted age of
  Telegram `initData` in seconds.
- **`ARENA_TURN_TIMEOUT_SEC`** _(default `90`)_ — Turn deadline in seconds.

### Database & Migrations

- **`DATABASE_URL`** _(required on host/cloud)_ — Full PostgreSQL URI (use
  Supabase Session Pooler port `5432`).
- **`DIRECT_URL`** _(optional)_ — Direct/session URL used only by migrations.
- **`DB_POOL_MAX`** _(default `5`)_ — Max connections in the Node `pg` pool
  (keep `<= 5` on Supabase Free Tier).
- **`DATABASE_SSL_NO_VERIFY`** _(default `false`)_ — Set `true` if a managed
  Postgres pooler triggers `SELF_SIGNED_CERT_IN_CHAIN`.
- **`POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`** _(Compose)_ —
  Credentials for the bundled PostgreSQL service (`postgres` / `pokemons`).
- **`DB_HOST` / `DB_PORT`** _(default `db` / `5432`)_ — Database host and port
  for Docker Compose.
- **`DB_MAX_ATTEMPTS`** _(default `40`)_ — Migration retries in
  `docker-entrypoint.sh`.

### Gameplay, Admin & Donations

- **`SHINY_ODDS`** _(default `512`)_ — Natural wild shiny odds
  (`1 / SHINY_ODDS`).
- **`SPAWN_POOL_SIZE`** _(default `1025`)_ — Species pool size for spawns.
- **`GROUP_SPAWN_INTERVAL_HOURS`** _(default `6`)_ — Hours between periodic
  scheduled group spawns (`0` disables globally).
- **`GROUP_SCHEDULED_TIMEOUT_MIN`** _(default `20`)_ — Minutes a scheduled group
  encounter stays catchable.
- **`GROUP_SCHEDULED_MAX_MISSED`** _(default `3`)_ — Consecutive missed spawns
  before pausing scheduled spawns in a quiet group.
- **`GENERATE_ALLOWED_USERNAME`** _(optional)_ — Telegram `@username` allowed to
  run restricted admin commands (fail-closed).
- **`ADMIN_IDS`** _(optional)_ — Comma-separated Telegram numeric IDs granted
  access to the `/admin` web panel.
- **`DONATE_STARS_ENABLED`** _(default `true`)_ — Show Telegram Stars in
  `/donate` (`false` hides it).
- **`DONATE_PAYPAL_URL` / `DONATE_KOFI_URL` / `DONATE_BINANCE_URL`** — Optional
  HTTPS donation links shown as buttons in `/donate`.
- **`DONATE_BINANCE_PAY_ID`** _(optional)_ — Binance Pay ID shown in `/donate`.

## Health checks

| Endpoint      | Availability           | Response             |
| :------------ | :--------------------- | :------------------- |
| `/health`     | Always                 | `{ "status": "ok" }` |
| `/api/health` | Mini App layer enabled | `{ "status": "ok" }` |

Platforms and uptime monitors should probe `GET /health`. Note that `/health`
confirms the HTTP server is listening; inspect startup logs to verify database
migrations and Telegram registration.

## Graceful shutdown

On `SIGINT` or `SIGTERM`, the process runs a guarded single-execution shutdown:

1. Stops the bot (polling loop) and scheduled spawn timers.
2. Calls `TournamentService.destroy()` and `ArenaService.destroy()` to clear all
   timers, cooldowns, and active SSE listeners.
3. Closes the Express HTTP server and force-closes keep-alive/SSE sockets so the
   process does not hang.
4. Disconnects Prisma (`prisma.$disconnect()`).
5. Exits with code `0` (or `1` on teardown error).

## State and single-replica constraint

| State                                        | Storage        | Persists? |
| :------------------------------------------- | :------------- | :-------- |
| Users, Pokémon, inventory, streaks, rankings | PostgreSQL     | Yes       |
| Group settings, members, presets, matches    | PostgreSQL     | Yes       |
| Arena rooms, SSE listeners, Quick Match      | Process memory | No        |
| Active tournaments & check-in timers         | Process memory | No        |
| Group encounters & rate-limit windows        | Process memory | No        |

Run **strictly one replica**. Telegram allows only one active bot poller, and
running multiple instances would split in-memory Arena rooms, tournaments, and
group encounters across processes.

## Security notes

- Keep `.env` and secrets out of version control; never log tokens or
  `DATABASE_URL`.
- Serve the Mini App over HTTPS with signed `X-Telegram-Init-Data` headers.
- Express enables `trust proxy = 1` so web rate limiting tracks real client IPs
  behind reverse proxies.
- Do not expose PostgreSQL publicly without TLS and least-privilege credentials.
