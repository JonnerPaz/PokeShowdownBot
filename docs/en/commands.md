# Commands

> Read this in [Español](/docs/es/commands.md) · [Docs Home](/docs/en/README.md)

Telegram command menus are registered in English by default and in Spanish for
clients using `language_code=es`. All command metadata lives in
`src/presentation/controllers/commands.ts`.

## Account and setup

- **`/start` (`/comenzar`)** — Start the bot and view the interactive
  quick-start welcome guide.
- **`/register` (`/registrarse`)** — Register as a trainer and choose your
  starter Pokémon.
- **`/help` (`/ayuda`)** — Show the localized command list and usage overview.
- **`/donate` (`/donar`)** — Support server hosting with a voluntary donation
  (DM-redirected).
- **`/delete_account` (`/borrar_cuenta`)** — Permanently delete your trainer
  account and Pokémon data.

## Encounters, group settings, bag, and economy

- **`/settings` (`/configuracion`)** — Open the admin-only tabbed settings panel
  for this group (language, spawns, rules, costs).
- **`/spawns` (`/apariciones`)** — Check or toggle periodic wild spawns in a
  group (`on` / `off`, synced with `/settings`).
- **`/bag` (`/mochila`)** — View your Pokéballs, Rare Candies, and Incenses.
- **`/daily` (`/diario`)** — Claim daily Pokéballs and build your streak bonus
  (20h cooldown).
- **`/shop` (`/tienda`)** — Open the shop or buy directly (`/shop <item> [qty]`)
  for Balls, Rare Candies, or Incense.
- **`/use` (`/usar`)** — Use a Rare Candy (`/use candy`) or Incense
  (`/use incense` in groups) from your bag.

## Collection and progression

- **`/pokemons`** — Open the interactive carousel for your active 6-Pokémon
  party.
- **`/pokemonsummary` (`/resumen_pokemon`)** — View detailed stats, BST, and
  nickname for one of your Pokémon.
- **`/box` (`/caja`)** — Browse PC storage (type, `shiny`/`nonshiny`, and name
  filters) and swap Pokémon.
- **`/team` (`/equipo`)** — Open the text-only Team Builder in private chat
  (Active Party + up to 3 Battle Teams).
- **`/release` (`/liberar`)** — Release Pokémon (single or `batch [filters]`)
  for dynamic Pokéball rewards.
- **`/evolve` (`/evolucionar`)** — Evolve a Pokémon in a group once its catch
  threshold is met (photo-free picker).
- **`/shiny` (`/brillante`)** — Convert a qualified Pokémon into its shiny form
  in a group (photo-free picker).
- **`/nickname`** — Set a custom nickname for one of your Pokémon.

## Battle and social

- **`/battle` (`/batalla`)** — Create a Battle Arena room and open the Mini App.
- **`/tournament` (`/torneo`)** — Host or view a 4/8-player group bracket
  tournament (`status`, `start`, `cancel` in group).
- **`/trade` (`/intercambiar`)** — Propose a concurrent, photo-free trade in a
  group chat (`/trade [@user] [name]`).
- **`/gift` (`/regalar`)** — Gift a Pokémon to a group member via reply or
  `@mention` (dual confirmation, 5/24h limit).

### `/battle` behavior

- **Group chat:** Creates a room and posts a `startapp` deep-link button so
  another trainer can tap to join.
- **Private chat:** Creates a room and posts a `web_app` button opening the
  Arena directly.
- **Web layer disabled:** If `WEBAPP_URL` is empty or invalid, `/battle` replies
  that the Arena is unavailable.
- **One active room:** A trainer cannot create or join a second room while
  already in one.

See [Mini App Arena](/docs/en/mini-app-arena.md) for the full battle API and
rules.

## Pokédex, profile, and leaderboard

- **`/pokedex`** — Look up any Pokémon (Gen 1–9) by name or National Dex ID.
- **`/profile` (`/perfil`)** — View your Trainer Card, W/L record, rank title,
  and buddy.
- **`/leaderboard` (`/ranking`)** — View the battle leaderboard for the current
  group (Top 10).
- **`/buddy` (`/companero`)** — Choose the companion Pokémon shown on your
  profile and card.

## Inline mode

Inline queries work from any chat where the bot can be mentioned:

| Query            | Result                                               |
| :--------------- | :--------------------------------------------------- |
| `@bot <pokemon>` | Pokédex preview card with artwork, types, and stats. |
| `@bot buddy`     | The caller's buddy, rank, and win rate.              |
| `@bot team`      | The caller's active six-member party.                |

---

## Restricted Admin Commands (`GENERATE_ALLOWED_USERNAME`)

The following operator commands are excluded from public command menus and
`/help`. Only the Telegram username configured in `GENERATE_ALLOWED_USERNAME`
can view (`/adminhelp` in private chat) and execute them (fail-closed when
unset):

- **`/adminhelp` (`/ayuda_admin`)** — Show admin-only commands and usage
  (private chat only).
- **`/generate_pokemon` (`/generar_pokemon`)** — Spawn a wild Pokémon encounter.
- **`/giveballs` (`/regalar_bolas`) `<@user|id> <ball|all> <amount>`** — Gift
  Pokéballs (`pokeball`/`greatball`/`ultraball`/`masterball`/`all`, 1–999) or
  via reply.
- **`/givepokemon` (`/regalar_pokemon`) `<@user|id> <species> [shiny]`** — Gift
  a specific Pokémon (or stack `timesCaught` if owned).
- **`/userinfo` (`/info_entrenador`) `<@user|id>`** — Inspect trainer ID, W/L
  record, bag, streak, and Pokémon.
- **`/resetdaily` (`/reiniciar_diario`) `<@user|id>`** — Reset a trainer's
  `/daily` cooldown immediately.
- **`/adminstats` (`/estadisticas_admin`)** — View total trainers, Pokémon,
  groups, and active Arenas.
