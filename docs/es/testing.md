# Pruebas

> Leer en [English](/docs/en/testing.md) · [Inicio de Docs](/docs/es/README.md)

El proyecto utiliza [Vitest](https://vitest.dev/) con ESM nativo. La suite
rápida en memoria supera actualmente los **60 archivos y 360 pruebas**,
cubriendo dominio, features, capa de presentación del bot, API de la Mini App y
cliente web.

## Comandos

```bash
pnpm test                   # ejecuta la suite en memoria una vez
pnpm run test:coverage      # ejecuta con reporte de cobertura V8
pnpm vitest                 # modo watch
pnpm vitest run tests/domain/battleEngine.test.ts
pnpm run test:pg            # suite de integración en PostgreSQL real
pnpm run typecheck          # TypeScript (--noEmit)
pnpm lint                   # ESLint
pnpm format:check           # Prettier (src, tests, docs, config)
pnpm run build              # builds de servidor (esbuild) y Mini App (Vite)
```

## Estructura de pruebas

- **`tests/domain/`:** Entidades, builders, fórmulas de captura y BattleEngine
  v2 (movimientos, cambios, clima, hazards, objetos, CPU AI).
- **`tests/features/`:** Flujos y servicios (`auth`, `battle`, `tournament`,
  `pokemon`, `box`/`release`/`team`/`trade`/`gift`, `inventory`, `pokedex`,
  `profile`, `settings`, `donate`, `admin`, `inline`, `arena`, `i18n`).
- **`tests/presentation/`:** Metadatos de registro de comandos, rate limiter,
  auto-retry, servidor y capa web.
- **`tests/presentation/web/`:** Autenticación HMAC `initData`, tickets SSE,
  rutas API/SSE/admin, rate limiter y cliente (`render`, `i18n`, `dom`, `api`,
  `main`, `sse`, `playback`).
- **`tests/integration/postgres/`:** Pruebas en PostgreSQL real (operaciones
  atómicas concurrentes de bolas, transacciones, historial, equipos, grupos).
- **`tests/harness/`:** Datasources en memoria, `MockTelegramClient`, fábrica
  del bot y helpers deterministas de Arena.

## Harness de integración

`tests/harness/testHarness.ts` construye un `MainBot` real conectado con:

- Datasources en memoria (`UserDataSource`, `PokemonDataSource`,
  `GroupChatDataSource`, etc.).
- Un `PokeApiService` simulado.
- `RateLimiterService`, `BattleService` y catálogos `i18n` reales
  (`languageCode` configurable por usuario).
- `MockTelegramClient` inyectado mediante `ApiClientOptions.fetch` de grammY.

Las pruebas despachan comandos, callbacks, mensajes y consultas inline sin red y
validan respuestas visibles, teclados inline y formato Markdown.

Para la Arena, `tests/harness/arena.ts` ofrece una fábrica determinista con
relojes `now` y `rng` inyectables para probar orden de turno, timeouts y
ausencias.

## Suite de integración PostgreSQL real

Ejecuta pruebas contra una instancia real de PostgreSQL 18 con migraciones
aplicadas:

```bash
pnpm run test:pg
```

Configurada mediante `vitest.config.ts` (`--mode pg`) y excluida del `pnpm test`
rápido en memoria. Verifica concurrencia en `decrementBall`, `exchangeBalls`,
`claimDaily`, capturas/intercambios/liberaciones por lote/equipos en
transacción, historial `BattleMatch` y estadísticas de `GroupChat`.

## CI y hooks de Git

`.github/workflows/ci.yml` ejecuta tres jobs en cada push a `main` y PR (Node
26):

1. **`check`:** `pnpm install --frozen-lockfile` → `prisma validate` →
   `prisma:generate` → `typecheck` → `lint` → `format:check` → `pnpm run build`
   → `pnpm run test:coverage`.
2. **`postgres-integration`:** levanta `postgres:18`, aplica migraciones y
   ejecuta `pnpm run test:pg`.
3. **`security-and-docker`:** ejecuta `pnpm audit --audit-level=high` y verifica
   `docker build`.

Husky ejecuta `lint-staged` en `pre-commit`, `@commitlint` en `commit-msg` y
typecheck + tests en `pre-push`.

## Cómo escribir pruebas

- Prefiere `tests/harness/` sobre mocks improvisados para ejercitar el cableado
  real.
- Inyecta `rng` determinista y relojes controlados para tiempos de Arena y
  torneos.
- Verifica comportamiento visible (mensajes, botones, DTOs) en lugar de detalles
  privados de implementación.
- Agrega una prueba de regresión por cada bug corregido.
