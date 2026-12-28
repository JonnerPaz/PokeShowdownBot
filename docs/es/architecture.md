# Arquitectura

> Leer en [English](/docs/en/architecture.md) ·
> [Inicio de Docs](/docs/es/README.md)

PokeBotShowdown expone dos superficies de usuario que comparten el mismo proceso
de Node.js, los mismos servicios de dominio y la misma base de datos PostgreSQL:

1. **Un bot de Telegram** construido con [grammY](https://grammy.dev/).
2. **Una Telegram Mini App** (Arena de Combate + Panel Web de Administración)
   construida con TypeScript puro y Vite, servida por el mismo servidor
   Express 5.

**La capa web es opcional.** Solo se activa cuando `WEBAPP_URL` apunta a un
origen `https://` válido. Sin ella, el bot sigue ejecutando con normalidad las
capturas, economía, intercambios, regalos, Pokédex, perfiles y funciones de
grupo.

## Topología en ejecución

```text
Clientes Telegram
  ├── Chats ─ grammY ─ composers ─ servicios ─ Prisma ─ PostgreSQL
  └── Mini App ─ Express /api ─ Arena / Torneos ─ Prisma ─ PostgreSQL

PokeAPI ◀── PokeApiService (caché acotada en memoria)
```

Express también expone `/health`, sirve los archivos compilados de la Mini App
desde `dist/web` y recibe actualizaciones de Telegram cuando corre en modo
webhook. Express configura `trust proxy = 1` para que el rate limiting por IP
lea la IP real del cliente detrás de proxies inversos (Render, Fly.io,
Cloudflare, Nginx).

## Capas

- **Dominio (`src/domain/`):** Entidades, contratos de datasource, BattleEngine
  v2 (`engine/`), fórmulas de captura, constantes y errores. Sin E/S.
- **Infraestructura (`src/infrastructure/`):** Implementaciones Prisma de los
  datasources y `mappers.ts` centralizado que traduce filas a entidades.
- **Features (`src/features/`):** Cortes verticales con comandos, handlers
  inline, conversaciones, servicios de feature y factorías de composers.
- **Presentación (`src/presentation/`):** `MainBot`, `botMiddleware`,
  `tournamentWiring`, `Server`, `createWebApp`, metadatos de comandos y cliente
  web.
- **Cliente de BD (`src/data/postgres/`):** Única instancia compartida de
  `PrismaClient` respaldada por `@prisma/adapter-pg`.
- **Esquema y migraciones (`prisma/`):** Modelos Prisma, índices y migraciones
  SQL (también ejecutables mediante `scripts/migrate-sql.mjs`).
- **Pruebas (`tests/`):** Suites de dominio, features, presentación, cliente web
  e integración PostgreSQL + harness en memoria.

Las dependencias apuntan hacia adentro: features y presentación dependen de los
contratos de dominio; infraestructura los implementa; el dominio nunca importa
Prisma ni Express.

## Secuencia de arranque

1. `src/index.ts` carga `.env` y valida `API_KEY`.
2. Se resuelve el modo de ejecución:
   - `BOT_MODE=webhook` o tener `WEBHOOK_URL` configurado selecciona webhook.
   - En caso contrario, el proceso corre en modo polling.
3. `MainBot` instancia el bot de grammY, instala `autoRetry`, el middleware
   (`src/presentation/botMiddleware.ts`), los plugins de comandos y
   conversaciones, y la frontera global de errores.
4. `createAppDeps()` construye los servicios de larga vida: datasources Prisma,
   `PokeApiService`, `RateLimiterService`, `BattleService`,
   `GroupEncounterService`, `ScheduledSpawnService`, `RoomAuditService` y
   (cuando `WEBAPP_URL` es válido) `ArenaService` + `TournamentService`.
5. Se montan todos los feature composers (`system`, `auth`, `battle`,
   `tournament`, `pokemon`, `pokedex`, `inventory`, `profile`, `settings`,
   `donate`, `admin` e `inline`).
6. `registerControllers()` inicializa el bot y registra los menús de comandos en
   inglés y español para chats privados, grupos y el chat opcional del
   desarrollador.
7. Cuando `WEBAPP_URL` es válido (`https://`), `createWebApp()` monta los
   archivos estáticos de la Mini App, las rutas `/api`, el panel `/admin` y los
   limitadores de tráfico web.
8. `Server.setup()` monta el parser JSON, `/health`, la app web y el endpoint de
   webhook (si corresponde), y escucha en `PORT`.
9. En modo polling, el bot elimina cualquier webhook previo e inicia long
   polling. En modo webhook, registra el webhook con `WEBHOOK_SECRET`.
10. Cuando la capa web está activa, el bot registra el botón de menú **Open
    Arena**.

## Cortes verticales (Features)

Cada feature vive en `src/features/<nombre>/` y exporta una función fábrica de
composer (por ejemplo, `createPokemonFeature(deps)`). No hay clases de
controladores ni decoradores.

- **`system`:** `/start`, `/help`, `/delete_account` y la guía interactiva de
  inicio rápido.
- **`auth`:** Registro (`/register`) y elección de Pokémon inicial.
- **`battle`:** Creación de salas `/battle` y anuncios de resultados en grupos.
- **`tournament`:** Torneos grupales de 4/8 jugadores (`tournament.service.ts`,
  `tournament.dm.handlers.ts`, `tournament.rewards.ts`).
- **`pokemon`:** Encuentros, capturas, carrusel de equipo, `/box`, `/team`,
  `/release`, `/evolve`, `/shiny`, `/trade`, `/gift` y `/nickname`.
- **`pokedex`:** Consultas a la Pokédex Nacional (Gen 1–9), arte oficial, lore,
  stats base y estado de posesión.
- **`inventory`:** `/bag`, rachas de `/daily`, `/shop` y `/use` (Caramelo Raro e
  Incienso).
- **`profile`:** Tarjeta de Entrenador (`/profile`), `/leaderboard` por grupo y
  `/buddy`.
- **`settings`:** Panel con pestañas `/settings` (solo admins) y `/spawns`.
- **`donate`:** Flujo voluntario `/donate` (Stars, PayPal, Ko-fi, Binance Pay)
  con redirección de grupo a privado.
- **`admin`:** Comandos restringidos de operador controlados por
  `GENERATE_ALLOWED_USERNAME`.
- **`inline`:** Consultas inline (`@bot <pokemon>`, `@bot buddy`, `@bot team`).
- **`arena`:** Salas en memoria (`arena.service.ts`), matchmaking
  (`arena.matchmaking.ts`), liquidación (`arena.settlement.ts`), SSE y
  `RoomAuditService`.
- **`common`:** Utilidades compartidas: `i18n/` (catálogos EN/ES), `guards.ts`,
  `menuLifecycle.ts`, `pokemonFormat.ts`, escape Markdown y errores.

## Flujos de interacción

### Callbacks sin estado vs. conversaciones

La mayoría de los flujos interactivos —`/evolve`, `/shiny`, `/release`,
`/trade`, `/gift`, `/team`, `/shop`, `/settings`, `/box`, `/pokemons` y
`/tournament`— usan **callbacks inline sin estado o respaldados por sesiones en
memoria** (`src/features/pokemon/handlers/`). Esto permite que varios
entrenadores interactúen en paralelo dentro del mismo grupo sin bloquearse por
el estado por chat de las conversaciones.

Los flujos multipaso restantes (como registro o encuentros admin en solitario)
usan conversaciones de grammY con timeouts explícitos
(`CONVERSATION_TIMEOUT_MS`), guardas anti-secuestro `.andFrom(...)` y limpieza
de mensajes temporales.

### Encuentros salvajes

- **Encuentros por actividad grupal (`GroupEncounterService`):** Rastrea la
  actividad del grupo con reglas anti-farm (al menos 2 humanos distintos por
  ciclo y cooldown global de 5 segundos por remitente), un mapa
  `activeEncounterByChat` de acceso `O(1)` y un mutex atómico por encuentro para
  evitar cobros duplicados o capturas simultáneas.
- **Apariciones periódicas (`ScheduledSpawnService`):** Genera encuentros en
  grupos activos (requiere `>= 2` miembros humanos) a intervalos configurables y
  se pausa automáticamente tras apariciones consecutivas sin atención.
- **Encuentros admin (`/generate_pokemon`):** Locales a la conversación en chat
  privado; no existe mapa global de encuentros en solitario.

### Localización (`i18n`)

`src/features/common/i18n.ts` y los catálogos modulares en
`src/features/common/i18n/` (`core`, `economy`, `battle`, `pokemon`, `admin`)
ofrecen traducción completa EN/ES con paridad de claves verificada en
compilación. El idioma se resuelve según `/settings` del grupo, alias de
comandos en español (p. ej. `/tienda`, `/caja`) o `ctx.from?.language_code`, con
inglés como respaldo.

### Backend de la Mini App y Panel Admin

`createWebApp()` construye un router de Express con cuatro pilares:

1. **Shell público y estáticos.** `express.static` sirve `dist/web`, con
   fallback SPA a `index.html`.
2. **Autenticación.** Las rutas `/api` usan `requireTelegramUser()`, que valida
   la firma HMAC-SHA256 del encabezado `X-Telegram-Init-Data` (derivada de
   `API_KEY`, antigüedad máxima `WEBAPP_AUTH_MAX_AGE_SEC`, por defecto 24h). Sin
   cookies ni sesiones de servidor. Los Pokémon del usuario se cargan bajo
   demanda (`loadFullUser()`) solo en rutas que los necesitan.
3. **Rate limiting y auditoría.** `createWebRateLimiter` aplica cuotas con
   ventana deslizante acotada en `/api` y límites más estrictos para creación de
   salas, tickets SSE y reacciones. `RoomAuditService` registra anomalías y
   cierres forzados.
4. **API de Arena, SSE y Panel Admin.** `/api/battles` gestiona PvP, CPU, Quick
   Match, espectadores, reacciones y salas de torneo. `/api/me` sirve perfil,
   historial y equipos guardados. `/api/admin` respalda el panel `/admin`
   (restringido a `ADMIN_IDS` / `GENERATE_ALLOWED_USERNAME`).

Los encabezados de seguridad incluyen `Cache-Control: no-store`,
`X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y una CSP con
`frame-ancestors https://web.telegram.org https://*.telegram.org`.

## Modelo de datos

El esquema Prisma (`prisma/schema.prisma`) define **6 modelos**:

- **`User`:** Identidad de Telegram (`BigInt`), username, bolas, `rareCandies`,
  `incenses`, racha diaria, W/L y buddy.
- **`Pokemon`:** Especie, tipos, habilidad, JSON de sprites, shiny,
  `timesCaught`, apodo, `isInParty` y dueño.
- **`GroupChat`:** Configuración por grupo: idioma, spawns, timeouts, reglas de
  combate/intercambio/torneo y costos.
- **`BattleMatch`:** Historial persistido de combates: código, formato, CPU,
  equipos, ganador, motivo de cierre y turnos.
- **`TeamPreset`:** Hasta 3 equipos de combate guardados por entrenador (nombre,
  formato y `pokemonIds` ordenados).
- **`GroupMember`:** Membresía de grupo (`chatId`, `telegramId`, `lastSeenAt`)
  para rankings locales por grupo.

Todas las mutaciones relacionales (capturas, intercambios, regalos, evoluciones,
liberaciones por lote y equipos) se ejecutan en transacciones Prisma. Los IDs de
Telegram y chats usan `BigInt` en el dominio y strings en los DTO JSON.

## Motor de combate v2 y ranking

`src/domain/battle/battleEngine.ts` (apoyado por `src/domain/battle/engine/`:
`helpers.ts`, `switchEffects.ts`, `moveEffects.ts`) es una máquina de estados
pura e inmutable para Singles (`3v3` o `6v6`):

- Selección simultánea y secreta de **movimiento** (`0..3`) o **cambio**.
- Orden determinista: Cambio → Prioridad del movimiento → Velocidad efectiva →
  desempate.
- Stats base canónicos (`statDerivation.ts`), objetos equipados
  (`heldItems.ts`), clima, trampas de entrada, habilidades (`abilities.ts`),
  estados alterados, niveles de estadísticas (`-6..+6`), retroceso, confusión,
  movimientos multigolpe y movimientos característicos — todo con **cero
  llamadas a PokéAPI durante el combate**.
- `BattleService.recordBattleOutcome()` es el único escritor de victorias,
  derrotas y `+1 timesCaught` del Pokémon ganador en partidas clasificatorias.

## Aspectos transversales

### Errores

- Las actualizaciones del bot pasan por una frontera de errores en middleware y
  `bot.catch`, registrando contexto estructurado y respondiendo `200 OK` a
  Telegram para evitar bucles de reintento en webhooks.
- Las rutas web devuelven `{ "error": { "code": "...", "message": "..." } }`.
- Nunca se exponen stack traces ni secretos a los usuarios.

### Estado y escalado

- **Estado persistente (PostgreSQL):** Usuarios, Pokémon, inventario, ajustes de
  grupo, miembros de grupo, equipos guardados e historial de combates.
- **Estado en memoria:** Salas de Arena, listeners SSE, cola de Quick Match,
  torneos activos, encuentros grupales, ventanas de rate limiting y caché de
  metadatos de PokéAPI.
- Ejecuta **una sola réplica**. El escalado horizontal divide el estado en
  memoria y entra en conflicto con el modelo de instancia única de Telegram.

## Mapa del código fuente

- `src/index.ts` — Punto de entrada, validación de entorno, modo y apagado.
- `src/presentation/mainbot.ts` — Construcción del bot, cableado y comandos.
- `src/presentation/botMiddleware.ts` — Errores, rate limit y actividad grupal.
- `src/presentation/tournamentWiring.ts` — Puente entre Arena y torneos.
- `src/presentation/server.ts` — Express (`trust proxy`), `/health` y modos.
- `src/presentation/web/` — Router Mini App (`app.ts`), `routes/` y `client/`.
- `src/features/pokemon/handlers/` — Handlers modulares (`groupSpawns`, `box`,
  `carousel`, `release`, `upgrade`, `tradeGift`, `team`).
- `src/features/arena/` — `arena.service.ts`, `arena.matchmaking.ts`,
  `arena.settlement.ts`, `roomAudit.service.ts`.
- `src/features/tournament/` — `tournament.service.ts`, `tournament.feature.ts`,
  `tournament.dm.handlers.ts`, `tournament.rewards.ts`.
- `src/domain/battle/` — BattleEngine v2, `engine/`, movimientos, habilidades,
  objetos y CPU AI.
- `src/infrastructure/datasource/` — Datasources Prisma y `mappers.ts`.
- `prisma/schema.prisma` — Modelos, relaciones e índices de base de datos.
- `tests/harness/` — Datasources en memoria y cliente mock de Telegram.
