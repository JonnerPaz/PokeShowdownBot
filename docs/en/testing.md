# Testing

> Read this in [Español](/docs/es/testing.md) · [Docs Home](/docs/en/README.md)

The project uses [Vitest](https://vitest.dev/) with native ESM. The fast
in-memory suite currently spans **60+ test files and 360+ tests** covering the
domain, feature slices, bot presentation layer, Mini App API, and web client.

## Commands

```bash
pnpm test                   # run the full in-memory suite once
pnpm run test:coverage      # run with V8 coverage report
pnpm vitest                 # watch mode
pnpm vitest run tests/domain/battleEngine.test.ts
pnpm run test:pg            # real PostgreSQL integration suite
pnpm run typecheck          # TypeScript (--noEmit)
pnpm lint                   # ESLint
pnpm format:check           # Prettier (src, tests, docs, config)
pnpm run build              # server (esbuild) and Mini App (Vite) builds
```

## Test layout

- **`tests/domain/`:** Entities, builders, ball catch formulas, and BattleEngine
  v2 (moves, switches, weather, hazards, items, CPU AI).
- **`tests/features/`:** Feature flows and services (`auth`, `battle`,
  `tournament`, `pokemon`, `box`/`release`/`team`/`trade`/`gift`, `inventory`,
  `pokedex`, `profile`, `settings`, `donate`, `admin`, `inline`, `arena`,
  `i18n`).
- **`tests/presentation/`:** Command registration metadata, rate limiter,
  auto-retry, server behavior, and the web layer.
- **`tests/presentation/web/`:** `initData` HMAC auth, stream tickets,
  API/SSE/admin routes, rate limiter, and client (`render`, `i18n`, `dom`,
  `api`, `main`, `sse`, `playback`).
- **`tests/integration/postgres/`:** Real PostgreSQL integration tests
  (concurrent atomic ball updates, transactions, history, presets, groups).
- **`tests/harness/`:** In-memory datasources, `MockTelegramClient`, bot
  factory, and Arena deterministic test helpers.

## Integration harness

`tests/harness/testHarness.ts` builds a real `MainBot` wired with:

- In-memory datasources (`UserDataSource`, `PokemonDataSource`,
  `GroupChatDataSource`, etc.).
- A mocked `PokeApiService`.
- Real `RateLimiterService`, `BattleService`, and `i18n` catalogs
  (`languageCode` configurable per user).
- `MockTelegramClient` injected through grammY's `ApiClientOptions.fetch`.

Tests dispatch real commands, callbacks, text messages, and inline queries
offline and assert user-visible replies, inline keyboards, and Markdown safety.

For Arena tests, `tests/harness/arena.ts` provides a deterministic room factory
accepting injectable `rng` and `now` clocks for turn order, timeouts, and
absences.

## Real PostgreSQL integration suite

Run against a live PostgreSQL 18 database with deployed migrations:

```bash
pnpm run test:pg
```

Configured via `vitest.config.ts` (`--mode pg`) and excluded from the fast
in-memory `pnpm test` run. Covers concurrent `decrementBall`, `exchangeBalls`,
`claimDaily`, transactional catches/trades/batch releases/presets, `BattleMatch`
history, and `GroupChat` statistics.

## CI and git hooks

`.github/workflows/ci.yml` runs three jobs on every push to `main` and PR (Node
26):

1. **`check`:** `pnpm install --frozen-lockfile` → `prisma validate` →
   `prisma:generate` → `typecheck` → `lint` → `format:check` → `pnpm run build`
   → `pnpm run test:coverage`.
2. **`postgres-integration`:** spins up `postgres:18`, deploys migrations, and
   runs `pnpm run test:pg`.
3. **`security-and-docker`:** runs `pnpm audit --audit-level=high` and verifies
   `docker build`.

Husky runs `lint-staged` on `pre-commit`, `@commitlint` on `commit-msg`, and
typecheck + tests on `pre-push`.

## Writing tests

- Prefer `tests/harness/` over ad-hoc mocks so feature wiring stays realistic.
- Inject deterministic `rng` and controlled clocks for Arena/tournament timing.
- Assert user-visible behavior (messages, buttons, API DTOs) rather than private
  internals.
- Add a regression test whenever fixing a bug.
