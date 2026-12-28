# Mini App Arena

> Read this in [Español](/docs/es/mini-app-arena.md) ·
> [Docs Home](/docs/en/README.md)

The Arena is a Telegram Mini App for visual, turn-based Singles duels (`3v3` or
`6v6`) between two trainers (or against the built-in CPU trainer). It is served
by the same Express process as the bot and is the only battle system.

## Opening the Arena

- **Group chat:** `/battle` creates a room and posts a `startapp` deep link so a
  second trainer can join (and additional group members can spectate).
- **Private chat:** `/battle` creates a room and posts a `web_app` button that
  opens the Arena directly.
- **Menu button:** when `WEBAPP_URL` is configured, the bot registers an **Open
  Arena** menu button.
- **Deep links:** `https://t.me/<bot>?startapp=<CODE>` opens the client directly
  into room `<CODE>`.

`WEBAPP_URL` must be a public `https://` origin (no trailing slash). If empty or
not HTTPS, `/api`, `/admin`, and the menu button are disabled and `/battle`
replies that the Arena is unavailable.

## Match lifecycle

| State      | What happens                                                 |
| :--------- | :----------------------------------------------------------- |
| `open`     | Waits for a second trainer and both ordered team picks.      |
| `battle`   | Both trainers locked teams; simultaneous rounds start.       |
| `finished` | Winner or draw recorded; results can post to the group chat. |

Rooms use a 6-character code excluding `0`, `O`, `1`, and `I` to avoid
ambiguity.

## Rules

### Picks, Formats, and Tournament Rooms

- Rooms run **Singles** (1 active Pokémon per side) in **`3v3`** (up to 3
  Pokémon) or **`6v6`** (up to 6 Pokémon) format.
- Both trainers must have at least one Pokémon in their active party.
- Each trainer picks an ordered team (the first pick leads). Stats, movesets,
  held items, and abilities are derived strictly from persisted database data
  with **zero PokeAPI calls during battle**.
- **Tournament rooms:** when created by `TournamentService`, both players' teams
  are pre-locked from their private DM declaration and cannot be modified in the
  lobby. Leaving an open tournament room does not close the room while the
  tournament match is active.

### Simultaneous rounds, moves, and switching

- Each round, both trainers submit a secret action:
  - **Move:** `{ "type": "move", "moveIndex": 0..3 }`
  - **Voluntary switch:** `{ "type": "switch", "targetIndex": <index> }`
- Once both lock in, `BattleEngine.resolveRound` resolves actions in **Switch →
  Move Priority → Effective Speed → tie-break** order, including accuracy, PP
  (`Struggle` fallback), `Protect` streak decay, status conditions (`burn`,
  `paralysis`, `poison`, `sleep`, `freeze`), stat stages (`-6..+6`), weather,
  entry hazards (`Stealth Rock`, `Spikes`, `Rapid Spin`), held items, flinching,
  confusion, multi-hit moves, and combat abilities.
- When an active Pokémon faints and healthy teammates remain, a forced switch is
  required before the next round starts.
- Each phase has a **90-second** deadline by default (`ARENA_TURN_TIMEOUT_SEC`).
- Battles are capped at **99 rounds**; exceeding the cap ends in a draw.

### Absences and forfeits

- Missing a turn auto-selects a fallback action for that trainer.
- Two consecutive missed turns end the battle by `abandoned`.
- Leaving during `open` removes the joiner (or closes a non-tournament lobby if
  the creator leaves).
- Leaving during `battle` forfeits the match.

### Ranking & Victory Rewards

`BattleService.recordBattleOutcome()` is the single ranking writer, and
`BattleService.awardBattleBalls()` atomically grants Pokéball rewards:

- **`knockout` / `forfeit` (Ranked):** Winner `wins + 1`, loser `losses + 1`,
  winning Pokémon `timesCaught + 1`.
- **`abandoned` (Ranked\*):** Ranked when one trainer is present and the other
  abandoned; double absences and CPU practice battles are unranked.
- **`turn_limit` (Unranked):** Draw; no win/loss or catch-count changes.

Victory Pokéball payouts (`src/domain/battle/battleRewards.ts`):

| Mode         | `3v3`          | `6v6`                 | Cap/day  |
| :----------- | :------------- | :-------------------- | :------- |
| PvP Private  | +2 P, +1 G     | +3 P, +2 G, +1 U      | 5 (PvP+) |
| Quick Match  | +3 P, +1 G     | +4 P, +2 G, +1 U      | 5 (PvP+) |
| CPU Practice | +1 P (unrank.) | +2 P, +1 G (unranked) | 3        |

_(P = Pokéball, G = Great Ball, U = Ultra Ball; daily caps reset at UTC.)_

- **Ranked win milestones:** `+1` Ultra Ball every **5** total wins and `+1`
  Master Ball every **25** total wins.
- **Anti-farming guards:** no item drops on draws, early forfeits
  (`turnCount < 2`), exceeded daily caps, groups with battle rewards disabled,
  or PvP rematches against the same rival within 10 minutes.

### Timeouts and cleanup

- Open lobbies expire after **15 minutes**.
- Finished rooms expire after **10 minutes**.
- A background sweep runs every 60 seconds.

## Authentication & Rate Limiting

Every authenticated API request sends Telegram's signed `initData` in:

```http
X-Telegram-Init-Data: <initData>
```

The server derives the HMAC-SHA256 secret from `WebAppData` + `API_KEY`,
validates the signature and `auth_date` (`WEBAPP_AUTH_MAX_AGE_SEC`, default
`86400`), and resolves the registered trainer. There are no cookies or sessions.

All `/api` routes are protected by a sliding-window rate limiter
(`createWebRateLimiter`, returning `429` + `Retry-After`) with stricter limits
on room creation, SSE tickets, and spectator reactions. Express sets
`trust proxy = 1` so per-IP buckets work accurately behind reverse proxies.

## REST API

All routes below are mounted under `/api`. Unless noted, they require
`X-Telegram-Init-Data`.

- `GET /health` _(public)_ — Returns `{ "status": "ok" }`.
- `GET /me` — Returns `{ user, party, botUsername }`.
- `GET /me/matches?limit=20` — Returns recent `BattleMatch` history (max 50).
- `GET /me/presets` — Lists saved `TeamPreset` entries (max 3).
- `POST /me/presets` — Creates/updates `{ name, format, pokemonIds }`.
- `DELETE /me/presets/:id` — Deletes a saved preset (`{ deleted: true }`).
- `POST /battles` — Creates a PvP room (`{ "format": "3v3" | "6v6" }`).
- `POST /battles/cpu` — Creates an unranked CPU practice room.
- `POST /battles/quick-match` — Joins Quick Match (`3v3` / `6v6`).
- `GET /battles/quick-match` — Checks Quick Match queue status.
- `DELETE /battles/quick-match` — Leaves the Quick Match queue.
- `GET /battles/current` — Returns the caller's active `{ room }` or `null`.
- `POST /battles/:code/join` — Joins an open room.
- `POST /battles/:code/spectate` — Joins a room in read-only spectator mode.
- `POST /battles/:code/reactions` — Broadcasts an ephemeral reaction
  (`{ "message": "🔥" }`, 1–60 chars).
- `POST /battles/:code/pokemon` — Locks ordered team (`{ "pokemonIds": [] }`).
- `POST /battles/:code/action` — Submits a `move` or `switch` action.
- `POST /battles/:code/leave` — Leaves an open lobby or forfeits a battle.
- `POST /battles/:code/rematch` — Creates/joins a linked rematch room.
- `POST /battles/:code/ticket` — Issues a 15-minute stateless SSE ticket.
- `GET /battles/:code` — Returns current `{ room }` snapshot.
- `GET /battles/:code/events?ticket=...` — Opens the live SSE stream.
- `GET /admin/overview` _(admin)_ — Totals, rooms, tournaments, and audit log.
- `POST /admin/rooms/:code/close` _(admin)_ — Force-closes a room.

The Admin Web Panel is served at `/admin` and gated by `X-Telegram-Init-Data`
matching `ADMIN_IDS` or `GENERATE_ALLOWED_USERNAME`.

## SSE stream

Native `EventSource` cannot send custom headers, so the client requests a
15-minute stateless HMAC ticket via `POST /api/battles/:code/ticket`, then
connects to `GET /api/battles/:code/events?ticket=...`.

- **`snapshot`:** Full room DTO; always sent as the first frame.
- **`room`:** Updated room DTO (join, pick, leave, rematch).
- **`turn`:** `{ room, result }` after a resolved round or forced switch.
- **`reaction`:** Ephemeral spectator reaction (`1–60` chars, 3s cooldown).
- **`finished`:** Final room DTO; the stream closes afterwards.

Each event includes an SSE `id` matching `room.revision`. A heartbeat comment is
sent every 25 seconds, and each room caps concurrent open streams
(`429 too_many_streams`).

## Errors

All API errors follow a consistent envelope:

```json
{
  "error": {
    "code": "invalid_action",
    "message": "Invalid battle action"
  }
}
```

Common codes:

- `401` — `missing_init_data`, `bad_signature`, `expired`.
- `403` — `not_participant`, `pokemon_not_owned`.
- `404` — `user_not_registered`, `room_not_found`, `not_found`.
- `400` — `invalid_action` (must be valid `move` or `switch`),
  `invalid_pokemon`.
- `409` — `empty_party`, `already_in_room`, `room_full`, `invalid_state`,
  `pokemon_not_in_party`.
- `429` — `rate_limited` (includes `Retry-After`), `too_many_streams`.

## Client

The Mini App client in `src/presentation/web/client/` uses a Retro Handheld RPG
UI with zero framework runtime dependencies and self-hosted fonts
(`@fontsource/silkscreen`, `@fontsource/chakra-petch`,
`@fontsource/jetbrains-mono`):

- `main.ts`: state management, async stale-response guards, playback, actions.
- `render.ts`: pure HTML-escaped templates for Home, Lobby, Battle Stage,
  Spectator HUD, History, and Result screens.
- `playback.ts`: beat-by-beat choreography from `lastRoundEvents`.
- `vfx.ts`, `sound.ts`, `icons.ts`: type-colored VFX, Web Audio chiptune SFX
  (with mute toggle), and inline SVG icons.
- `api.ts`, `sse.ts`, `i18n.ts` (EN/ES), `telegram.ts`: HTTP, native
  `EventSource`, localization, and Telegram theme/BackButton/haptics.

Build with `pnpm build:web` (emits hashed assets into `dist/web/`).
