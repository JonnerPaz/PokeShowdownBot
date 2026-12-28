# Mini App Arena

> Leer en [English](/docs/en/mini-app-arena.md) ·
> [Inicio de Docs](/docs/es/README.md)

La Arena es una Telegram Mini App para duelos visuales por turnos en formato
Singles (`3v3` o `6v6`) entre dos entrenadores (o contra la CPU integrada). Se
sirve desde el mismo proceso Express que el bot y es el único sistema de
combate.

## Cómo abrir la Arena

- **Chat grupal:** `/battle` (`/batalla`) crea una sala y publica un enlace
  profundo `startapp` para que un segundo entrenador se una (y el resto del
  grupo pueda entrar como espectador).
- **Chat privado:** `/battle` crea una sala y publica un botón `web_app` que
  abre la Arena directamente.
- **Botón de menú:** cuando `WEBAPP_URL` está configurado, el bot registra el
  botón de menú **Open Arena**.
- **Enlaces profundos:** `https://t.me/<bot>?startapp=<CODIGO>` abre el cliente
  directamente en la sala `<CODIGO>`.

`WEBAPP_URL` debe ser un origen `https://` público sin barra final. Si está
vacío o no usa HTTPS, `/api`, `/admin` y el botón de menú quedan desactivados.

## Ciclo de vida de una sala

| Estado     | Qué ocurre                                                 |
| :--------- | :--------------------------------------------------------- |
| `open`     | Espera al segundo jugador y la selección ordenada.         |
| `battle`   | Ambos confirmaron equipo; inician las rondas simultáneas.  |
| `finished` | Ganador o empate registrado; puede anunciarse en el grupo. |

Las salas usan un código de 6 caracteres que excluye `0`, `O`, `1` e `I` para
evitar confusiones.

## Reglas

### Selección, formatos y salas de torneo

- Las salas usan reglas **Singles** (1 Pokémon activo por lado) en formato
  **`3v3`** (hasta 3 Pokémon) o **`6v6`** (hasta 6 Pokémon).
- Ambos entrenadores deben tener al menos un Pokémon en su equipo activo.
- Cada entrenador elige un equipo ordenado (el primero sale al frente). Stats,
  movimientos, objetos y habilidades se derivan únicamente de los datos en base
  de datos con **cero llamadas a PokéAPI durante el combate**.
- **Salas de torneo:** cuando las crea `TournamentService`, los equipos quedan
  pre-bloqueados desde la declaración privada en DM y no pueden editarse en el
  lobby. Salir de una sala abierta de torneo no destruye la sala mientras la
  ronda sigue activa.

### Rondas simultáneas, movimientos y cambios

- En cada ronda ambos jugadores envían su decisión en secreto:
  - **Movimiento:** `{ "type": "move", "moveIndex": 0..3 }`
  - **Cambio voluntario:** `{ "type": "switch", "targetIndex": <índice> }`
- Cuando ambos eligen, `BattleEngine.resolveRound` resuelve en orden **Cambio →
  Prioridad → Velocidad efectiva → desempate**, incluyendo precisión, PP
  (respaldo `Struggle`), decaimiento de `Protect`, estados alterados (`burn`,
  `paralysis`, `poison`, `sleep`, `freeze`), niveles de stats (`-6..+6`), clima,
  trampas (`Stealth Rock`, `Spikes`, `Rapid Spin`), objetos equipados,
  retroceso, confusión, movimientos multigolpe y habilidades.
- Cuando un Pokémon cae debilitado y quedan compañeros sanos, se exige un cambio
  forzado antes de la siguiente ronda.
- Cada fase tiene un límite de **90 segundos** por defecto
  (`ARENA_TURN_TIMEOUT_SEC`).
- El combate tiene un tope de **99 rondas**; superarlo termina en empate.

### Ausencias y rendiciones

- Perder un turno ejecuta una acción de respaldo automática.
- Dos ausencias consecutivas finalizan el combate por `abandoned`.
- Salir durante `open` retira al invitado (o cierra un lobby normal si sale el
  creador).
- Salir durante `battle` cuenta como rendición (`forfeit`).

### Ranking y recompensas de victoria

`BattleService.recordBattleOutcome()` es el único escritor de ranking y
`BattleService.awardBattleBalls()` entrega Pokéballs de forma atómica:

- **`knockout` / `forfeit` (Clasificatoria):** Ganador `wins + 1`, perdedor
  `losses + 1`, Pokémon ganador `timesCaught + 1`.
- **`abandoned` (Clasificatoria\*):** Clasificatoria cuando un entrenador
  permanece y el rival abandona; ausencias dobles y prácticas CPU no puntúan.
- **`turn_limit` (Sin ranking):** Empate; sin cambios en victorias ni capturas.

Recompensas de Pokéballs por victoria (`src/domain/battle/battleRewards.ts`):

| Modo         | `3v3`          | `6v6`                    | Tope/día |
| :----------- | :------------- | :----------------------- | :------- |
| PvP Privado  | +2 P, +1 G     | +3 P, +2 G, +1 U         | 5 (PvP+) |
| Quick Match  | +3 P, +1 G     | +4 P, +2 G, +1 U         | 5 (PvP+) |
| Práctica CPU | +1 P (s/rank.) | +2 P, +1 G (sin ranking) | 3        |

_(P = Pokéball, G = Great Ball, U = Ultra Ball; topes diarios en UTC.)_

- **Hitos clasificatorios:** `+1` Ultra Ball cada **5** victorias totales y `+1`
  Master Ball cada **25** victorias totales.
- **Protección anti-farm:** sin recompensas en empates, rendiciones tempranas
  (`turnCount < 2`), topes diarios alcanzados, grupos con recompensas de combate
  desactivadas o revanchas PvP contra el mismo rival en menos de 10 minutos.

### Expiración y limpieza

- Lobbies abiertos expiran tras **15 minutos**.
- Salas terminadas expiran tras **10 minutos**.
- Una limpieza en segundo plano corre cada 60 segundos.

## Autenticación y Rate Limiting

Cada petición autenticada envía el `initData` firmado por Telegram en:

```http
X-Telegram-Init-Data: <initData>
```

El servidor deriva el secreto HMAC-SHA256 con `WebAppData` + `API_KEY`, valida
la firma y `auth_date` (`WEBAPP_AUTH_MAX_AGE_SEC`, por defecto `86400`), y
resuelve al entrenador registrado. No usa cookies ni sesiones de servidor.

Todas las rutas `/api` están protegidas por un limitador de ventana deslizante
(`createWebRateLimiter`, que responde `429` + `Retry-After`) con cuotas más
estrictas en creación de salas, tickets SSE y reacciones. Express configura
`trust proxy = 1` para medir IPs reales detrás de proxies inversos.

## API REST

Todas las rutas cuelgan de `/api`. Salvo indicación contraria, requieren
`X-Telegram-Init-Data`.

- `GET /health` _(pública)_ — Devuelve `{ "status": "ok" }`.
- `GET /me` — Devuelve `{ user, party, botUsername }`.
- `GET /me/matches?limit=20` — Historial reciente `BattleMatch` (máx. 50).
- `GET /me/presets` — Lista los `TeamPreset` guardados (máx. 3).
- `POST /me/presets` — Crea o actualiza `{ name, format, pokemonIds }`.
- `DELETE /me/presets/:id` — Elimina un equipo guardado (`{ deleted: true }`).
- `POST /battles` — Crea una sala PvP (`{ "format": "3v3" | "6v6" }`).
- `POST /battles/cpu` — Crea una sala de práctica contra CPU (sin ranking).
- `POST /battles/quick-match` — Entra a la cola Quick Match (`3v3` / `6v6`).
- `GET /battles/quick-match` — Consulta estado en la cola Quick Match.
- `DELETE /battles/quick-match` — Sale de la cola Quick Match.
- `GET /battles/current` — Devuelve la sala activa `{ room }` o `null`.
- `POST /battles/:code/join` — Se une a una sala abierta.
- `POST /battles/:code/spectate` — Entra en modo espectador (solo lectura).
- `POST /battles/:code/reactions` — Envía una reacción efímera por SSE
  (`{ "message": "🔥" }`, 1–60 caracteres).
- `POST /battles/:code/pokemon` — Confirma equipo (`{ "pokemonIds": [] }`).
- `POST /battles/:code/action` — Envía una acción `move` o `switch`.
- `POST /battles/:code/leave` — Sale del lobby o se rinde en combate.
- `POST /battles/:code/rematch` — Crea o se une a una sala de revancha.
- `POST /battles/:code/ticket` — Emite un ticket SSE sin estado (15 min).
- `GET /battles/:code` — Devuelve el snapshot actual `{ room }`.
- `GET /battles/:code/events?ticket=...` — Abre el flujo SSE en vivo.
- `GET /admin/overview` _(admin)_ — Totales, salas, torneos y auditoría.
- `POST /admin/rooms/:code/close` _(admin)_ — Cierra una sala forzosamente.

El Panel Web de Administración se sirve en `/admin` y se protege mediante
`X-Telegram-Init-Data` contra `ADMIN_IDS` o `GENERATE_ALLOWED_USERNAME`.

## Flujo SSE

Como `EventSource` nativo no admite encabezados personalizados, el cliente pide
un ticket HMAC sin estado (15 min) con `POST /api/battles/:code/ticket` y luego
abre `GET /api/battles/:code/events?ticket=...`.

- **`snapshot`:** DTO completo de la sala; siempre es el primer evento.
- **`room`:** DTO actualizado (unión, selección de equipo, salida, revancha).
- **`turn`:** `{ room, result }` tras resolver una ronda o cambio forzado.
- **`reaction`:** Reacción efímera de espectador (`1–60` chars, cooldown 3s).
- **`finished`:** DTO final de la sala; la conexión se cierra después.

Cada evento incluye un `id` SSE igual a `room.revision`. Se envía un heartbeat
cada 25 segundos y se limita la cantidad de streams abiertos por sala
(`429 too_many_streams`).

## Errores

Todos los errores de la API usan el mismo formato JSON:

```json
{
  "error": {
    "code": "invalid_action",
    "message": "Invalid battle action"
  }
}
```

Códigos frecuentes:

- `401` — `missing_init_data`, `bad_signature`, `expired`.
- `403` — `not_participant`, `pokemon_not_owned`.
- `404` — `user_not_registered`, `room_not_found`, `not_found`.
- `400` — `invalid_action` (debe ser `move` o `switch` válido),
  `invalid_pokemon`.
- `409` — `empty_party`, `already_in_room`, `room_full`, `invalid_state`,
  `pokemon_not_in_party`.
- `429` — `rate_limited` (incluye `Retry-After`), `too_many_streams`.

## Cliente web

El cliente de la Mini App en `src/presentation/web/client/` usa una estética
Retro Handheld RPG sin dependencias de frameworks en tiempo de ejecución y con
fuentes autoalojadas (`@fontsource/silkscreen`, `@fontsource/chakra-petch`,
`@fontsource/jetbrains-mono`):

- `main.ts`: estado, protección contra respuestas asíncronas obsoletas,
  reproducción y acciones.
- `render.ts`: plantillas HTML puras con escape para Inicio, Lobby, Escenario de
  combate, HUD de espectadores, Historial y Resultados.
- `playback.ts`: coreografía paso a paso a partir de `lastRoundEvents`.
- `vfx.ts`, `sound.ts`, `icons.ts`: efectos visuales por tipo, SFX chiptune con
  Web Audio API (con botón de silencio) e íconos SVG inline.
- `api.ts`, `sse.ts`, `i18n.ts` (EN/ES), `telegram.ts`: HTTP, `EventSource`
  nativo, localización y tema/BackButton/háptica de Telegram.

Se compila con `pnpm build:web` (emite archivos con hash en `dist/web/`).
