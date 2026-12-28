# Architecture

> Read this in [Español](/docs/es/architecture.md) ·
> [Docs Home](/docs/en/README.md)

PokeBotShowdown has two user-facing surfaces that share the same Node.js
process, domain services, and PostgreSQL database:

1. **A Telegram bot** built with [grammY](https://grammy.dev/).
2. **A Telegram Mini App** (Battle Arena + Admin Web Panel) built with vanilla
   TypeScript and Vite, served by the same Express 5 server.

**The web layer is optional.** It is enabled only when `WEBAPP_URL` is set to a
valid `https://` origin. Without it, the bot still runs all catching, economy,
trading, gifting, Pokédex, profile, and group features normally.

## Runtime topology

```text
Telegram clients
  ├── Bot chats ─ grammY ─ composers ─ services ─ Prisma ─ PostgreSQL
  └── Mini App  ─ Express /api ─ Arena / Tournaments ─ Prisma ─ PostgreSQL

PokeAPI ◀── PokeApiService (bounded in-memory cache)
```

Express also exposes `/health`, serves the built Mini App assets from
`dist/web`, and receives Telegram webhook updates when running in webhook mode.
Express sets `trust proxy = 1` so per-IP rate limiting reads the real client IP
behind reverse proxies (Render, Fly.io, Cloudflare, Nginx).

## Layers

- **Domain (`src/domain/`):** Entities, datasource contracts, BattleEngine v2
  (`engine/`), ball formulas, constants, and domain errors. No I/O.
- **Infrastructure (`src/infrastructure/`):** Prisma-backed datasource
  implementations and shared `mappers.ts` translating DB rows into domain
  entities.
- **Features (`src/features/`):** Vertical slices with commands, inline callback
  handlers, conversations, feature services, and composer factories.
- **Presentation (`src/presentation/`):** `MainBot`, `botMiddleware`,
  `tournamentWiring`, `Server`, `createWebApp`, command metadata, and the web
  client.
- **Database client (`src/data/postgres/`):** Single shared `PrismaClient`
  instance backed by `@prisma/adapter-pg`.
- **Schema & migrations (`prisma/`):** Prisma models, indexes, and SQL
  migrations (also runnable via `scripts/migrate-sql.mjs`).
- **Tests (`tests/`):** Domain, feature, presentation, web client, and
  PostgreSQL integration suites plus the in-memory harness.

Dependencies point inward: features and presentation depend on domain contracts;
infrastructure implements those contracts; domain code never imports Prisma or
Express.

## Startup sequence

1. `src/index.ts` loads `.env` and validates `API_KEY`.
2. Runtime mode is resolved:
   - `BOT_MODE=webhook` or a configured `WEBHOOK_URL` selects webhook mode.
   - Otherwise the process runs in polling mode.
3. `MainBot` creates the grammY bot, installs `autoRetry`, middleware
   (`src/presentation/botMiddleware.ts`), the commands and conversations
   plugins, and the global error boundary.
4. `createAppDeps()` builds the long-lived collaborators: Prisma datasources,
   `PokeApiService`, `RateLimiterService`, `BattleService`,
   `GroupEncounterService`, `ScheduledSpawnService`, `RoomAuditService`, and
   (when `WEBAPP_URL` is valid) `ArenaService` + `TournamentService`.
5. All feature composers are mounted (`system`, `auth`, `battle`, `tournament`,
   `pokemon`, `pokedex`, `inventory`, `profile`, `settings`, `donate`, `admin`,
   and `inline`).
6. `registerControllers()` initializes the bot and registers localized English
   and Spanish command menus for default, group, and optional developer scopes.
7. When `WEBAPP_URL` is valid (`https://`), `createWebApp()` mounts the Mini App
   static bundle, `/api` routes, `/admin` web panel, and web rate limiters.
8. `Server.setup()` mounts JSON parsing, `/health`, the web app, and the webhook
   handler (if applicable), then listens on `PORT`.
9. In polling mode, the bot deletes any stale webhook and starts long polling.
   In webhook mode, it registers the webhook with `WEBHOOK_SECRET`.
10. When the web layer is enabled, the bot registers the **Open Arena** menu
    button.

## Feature slices

Each feature lives in `src/features/<name>/` and exports a plain composer
factory (e.g. `createPokemonFeature(deps)`). There are no controller classes or
decorators.

- **`system`:** `/start`, `/help`, `/delete_account`, and quick-start flows.
- **`auth`:** Registration (`/register`) and starter Pokémon selection.
- **`battle`:** `/battle` room creation and post-battle group announcements.
- **`tournament`:** 4/8-player group brackets (`tournament.service.ts`,
  `tournament.dm.handlers.ts`, `tournament.rewards.ts`).
- **`pokemon`:** Encounters, catching, party carousel, `/box`, `/team`,
  `/release`, `/evolve`, `/shiny`, `/trade`, `/gift`, and `/nickname`.
- **`pokedex`:** National Pokédex lookups (Gen 1–9), artwork, lore, base stats,
  and ownership status.
- **`inventory`:** `/bag`, `/daily` streaks, `/shop`, and `/use` (Rare Candy &
  Incense).
- **`profile`:** `/profile` Trainer Card, group `/leaderboard`, and `/buddy`.
- **`settings`:** Admin-only `/settings` tabbed panel and `/spawns` toggle.
- **`donate`:** Voluntary `/donate` flow (Stars, PayPal, Ko-fi, Binance Pay)
  with group-to-DM redirect.
- **`admin`:** Restricted operator commands gated by
  `GENERATE_ALLOWED_USERNAME`.
- **`inline`:** Inline queries (`@bot <pokemon>`, `@bot buddy`, `@bot team`).
- **`arena`:** In-memory rooms (`arena.service.ts`), matchmaking
  (`arena.matchmaking.ts`), settlement (`arena.settlement.ts`), SSE, and
  `RoomAuditService`.
- **`common`:** Shared helpers: `i18n/` (EN/ES catalogs), `guards.ts`,
  `menuLifecycle.ts`, `pokemonFormat.ts`, Markdown escaping, and errors.

## Request & interaction flows

### Stateless callbacks vs. conversations

Most interactive flows—`/evolve`, `/shiny`, `/release`, `/trade`, `/gift`,
`/team`, `/shop`, `/settings`, `/box`, `/pokemons`, and `/tournament`—use
**stateless or in-memory session-backed inline callbacks**
(`src/features/pokemon/handlers/`). This allows multiple trainers in the same
group chat to interact concurrently without colliding on per-chat conversation
locks.

Remaining multi-step flows (such as registration and admin solo encounters) use
grammY conversations with explicit timeouts (`CONVERSATION_TIMEOUT_MS`),
anti-hijack `.andFrom(...)` guards, and temporary message cleanup.

### Wild encounters

- **Group activity encounters (`GroupEncounterService`):** Tracks chat activity
  with anti-farm rules (at least 2 distinct human senders per cycle, 5-second
  per-sender global cooldown), an `activeEncounterByChat` `O(1)` lookup map, and
  an atomic per-encounter reservation mutex so concurrent throws never
  double-spend balls or double-award the same Pokémon.
- **Periodic scheduled spawns (`ScheduledSpawnService`):** Spawns wild Pokémon
  in active groups (requiring `>= 2` human members) on a configurable interval
  and pauses automatically after consecutive unattended spawns.
- **Admin solo encounters (`/generate_pokemon`):** Conversation-local in private
  chats; there is no global solo encounter map.

### Localization (`i18n`)

`src/features/common/i18n.ts` and modular catalogs under
`src/features/common/i18n/` (`core`, `economy`, `battle`, `pokemon`, `admin`)
provide full EN/ES localization with compile-time key parity. Locale resolves
from group `/settings`, Spanish command aliases (e.g. `/tienda`, `/caja`), or
`ctx.from?.language_code`, falling back to English.

### Mini App Arena & Admin Web Panel

`createWebApp()` builds an Express router with four concerns:

1. **Public shell and assets.** `express.static` serves `dist/web`, with a
   single-page fallback to `index.html`.
2. **Authentication.** `/api` routes use `requireTelegramUser()`, validating the
   HMAC-SHA256 `X-Telegram-Init-Data` header (derived from `API_KEY`, max age
   `WEBAPP_AUTH_MAX_AGE_SEC`, default 24h). No cookies or server-side sessions
   are used. User Pokémon are loaded lazily via `loadFullUser()` only on routes
   that need them.
3. **Rate limiting & abuse auditing.** `createWebRateLimiter` enforces bounded
   sliding-window quotas globally on `/api` and stricter limits on room
   creation, SSE tickets, and spectator reactions. `RoomAuditService` records
   anomalies and force-closes.
4. **Battle API, SSE & Admin Panel.** `/api/battles` manages PvP, CPU, Quick
   Match, spectators, reactions, and tournament-linked rooms. `/api/me` serves
   profile, match history, and team presets. `/api/admin` powers the `/admin`
   dashboard (gated by `ADMIN_IDS` / `GENERATE_ALLOWED_USERNAME`).

Security headers include `Cache-Control: no-store`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and a CSP
with `frame-ancestors https://web.telegram.org https://*.telegram.org`.

## Data model

The Prisma schema (`prisma/schema.prisma`) defines **6 models**:

- **`User`:** Telegram identity (`BigInt`), username, balls, `rareCandies`,
  `incenses`, daily streak, W/L counters, and buddy ID.
- **`Pokemon`:** Species, types, ability, sprites JSON, shiny flag,
  `timesCaught`, nickname, `isInParty`, and owner FK.
- **`GroupChat`:** Per-group settings: language, spawn toggles/rates, timeout,
  battle/trade/tournament rules, and evolve/shiny caps.
- **`BattleMatch`:** Persisted battle history: room code, format, CPU flag, both
  teams, winner, finish reason, and turn count.
- **`TeamPreset`:** Up to 3 saved battle teams per trainer (name, format, and
  ordered `pokemonIds`).
- **`GroupMember`:** Tracks group membership (`chatId`, `telegramId`,
  `lastSeenAt`) for group-scoped leaderboards.

All relational mutations (catches, trades, gifts, evolutions, batch releases,
preset updates) run inside Prisma transactions. Telegram IDs and chat IDs use
`BigInt` in domain code and strings in JSON DTOs.

## Battle Engine v2 and ranking

`src/domain/battle/battleEngine.ts` (supported by `src/domain/battle/engine/`:
`helpers.ts`, `switchEffects.ts`, `moveEffects.ts`) is a pure, immutable
turn-based Singles state machine (`3v3` or `6v6`):

- Simultaneous secret selection of a **move** (`0..3`) or **switch**.
- Deterministic resolution order: Switch → Move Priority → Effective Speed →
  tie-break.
- Canonical species base stats (`statDerivation.ts`), role-based held items
  (`heldItems.ts`), weather, entry hazards, abilities (`abilities.ts`), status
  conditions, stat stages (`-6..+6`), flinching, confusion, multi-hit moves, and
  signature moves—all with **zero PokeAPI calls during battle**.
- `BattleService.recordBattleOutcome()` is the single writer for ranked wins,
  losses, and winning Pokémon `timesCaught`.

## Cross-cutting concerns

### Errors

- Bot updates pass through a root middleware error boundary and `bot.catch`,
  logging structured context and returning `200 OK` to Telegram so webhooks
  never enter retry deadlocks.
- Web routes return `{ "error": { "code": "...", "message": "..." } }`.
- Stack traces and secrets are never exposed to users.

### State and scaling

- **Durable state (PostgreSQL):** Users, Pokémon, inventory, group settings,
  group members, team presets, and battle match history.
- **In-memory state:** Arena rooms, SSE listeners, Quick Match queue, active
  tournaments, group encounters, rate-limit windows, and PokeAPI metadata cache.
- Run **one process replica** while using the bot and Arena. Horizontal scaling
  splits in-memory state and violates Telegram's single-poller design.

## Source map

- `src/index.ts` — Entry point, env validation, mode selection, shutdown.
- `src/presentation/mainbot.ts` — Bot construction, wiring, command menus.
- `src/presentation/botMiddleware.ts` — Error boundary, rate limit, group hooks.
- `src/presentation/tournamentWiring.ts` — Arena-to-tournament completion
  bridge.
- `src/presentation/server.ts` — Express (`trust proxy`), `/health`, modes.
- `src/presentation/web/` — Mini App router (`app.ts`), `routes/`, `client/`.
- `src/features/pokemon/handlers/` — Modular handlers (`groupSpawns`, `box`,
  `carousel`, `release`, `upgrade`, `tradeGift`, `team`).
- `src/features/arena/` — `arena.service.ts`, `arena.matchmaking.ts`,
  `arena.settlement.ts`, `roomAudit.service.ts`.
- `src/features/tournament/` — `tournament.service.ts`, `tournament.feature.ts`,
  `tournament.dm.handlers.ts`, `tournament.rewards.ts`.
- `src/domain/battle/` — BattleEngine v2, `engine/`, moves, abilities, items,
  and CPU AI.
- `src/infrastructure/datasource/` — Prisma datasources and `mappers.ts`.
- `prisma/schema.prisma` — Database models, relations, and indexes.
- `tests/harness/` — In-memory datasources and mocked Telegram Bot API client.
