# Gameplay

> Read this in [Español](/docs/es/gameplay.md) · [Docs Home](/docs/en/README.md)

PokeBotShowdown is designed with a **group-first philosophy**: catching wild
Pokémon, evolving, converting shinies, trading, gifting, climbing the
leaderboard, and competing in tournaments happen together inside Telegram
groups. Private chat focuses on onboarding, the interactive Team Builder
(`/team`), private tournament team locking, Pokédex/profile/bag/shop lookups,
and voluntary donations (`/donate`).

## Wild encounters and catching

### Group encounters (Activity & Scheduled)

Wild Pokémon appear in Telegram groups in two ways:

1. **Activity spawns:** As group members chat, a randomized threshold of
   messages triggers a wild encounter.
   - **Anti-farm protection:** At least **2 distinct human users** must
     participate in a spawn cycle, and each sender has a **5-second** global
     cooldown between counted messages.
   - Multiple trainers can throw balls at the same wild Pokémon; an atomic
     reservation mutex ensures no double-spending or duplicate catches.
   - A failed throw can make the Pokémon break free or flee; if it stays, other
     members can try.
   - Activity spawn rate (`normal`, `fast`, `slow`) and encounter timeout are
     configurable per group by admins in `/settings`.
2. **Periodic scheduled spawns:** Even when a group is quiet, a wild Pokémon
   wanders in roughly every **6 hours** (`GROUP_SPAWN_INTERVAL_HOURS`, set `0`
   to disable globally), staying catchable for **20 minutes**
   (`GROUP_SCHEDULED_TIMEOUT_MIN`).
   - Requires at least **2 human members** in the group (at least 3 total
     members including the bot).
   - Automatically pauses after **3 consecutive unattended spawns**
     (`GROUP_SCHEDULED_MAX_MISSED`) and resumes as soon as someone chats or
     throws a ball.
   - Group admins can toggle periodic spawns with `/spawns on|off` or inside
     `/settings`.

### Pokéball tiers and catch rates

| Ball        | Multiplier | Notes                                 |
| :---------- | :--------- | :------------------------------------ |
| Pokéball    | 1.0×       | Standard ball (`15%–80%` by species). |
| Great Ball  | 1.5×       | Improved rate (`22.5%–90%`).          |
| Ultra Ball  | 2.0×       | High-performance (`35%–100%`).        |
| Master Ball | Guaranteed | `100%` catch without a roll.          |

### Collection cap (100 unique Pokémon)

Each trainer can hold up to **100 unique Pokémon** (species + shiny variant)
across their party and PC Box:

- At `100/100`, catching a **new** species or shiny variant is blocked before
  spending a Pokéball, prompting you to `/release` first.
- Catching a **duplicate** you already own is always allowed—it stacks
  `timesCaught` so you can keep leveling, evolving, and unlocking shinies.

## Inventory, daily rewards, shop, and items

- `/bag` (`/mochila`): view your Pokéballs, Rare Candies, and Incenses.
- `/daily` (`/diario`): claim **5 Pokéballs + 2 Great Balls** every **20
  hours**. Claiming within 48 hours extends your streak, unlocking bonus Ultra
  Balls and Master Balls at milestones.
- `/shop` (`/tienda`): exchange balls for higher tiers or utility items using
  the interactive menu (silently cleans up after 2 minutes of inactivity) or
  one-shot commands like `/shop great 2` or `/shop candy 1`:

| Item        | Cost                     | Higher-tier balls?              |
| :---------- | :----------------------- | :------------------------------ |
| Great Ball  | 5 Pokéballs              | No                              |
| Ultra Ball  | 5 Great Balls            | No                              |
| Master Ball | 20 Ultra Balls           | No                              |
| Rare Candy  | 10 Pokéballs (or equiv.) | Yes (`1 Great=5`, `1 Ultra=25`) |
| Incense     | 15 Pokéballs (or equiv.) | Yes (`1 Great=5`, `1 Ultra=25`) |

- `/use` (`/usar`):
  - `/use candy`: feeds a Rare Candy to one of your Pokémon, incrementing its
    `timesCaught` (+1) toward level, evolution, or shiny thresholds.
  - `/use incense`: summons an immediate wild Pokémon encounter in a group chat.

## Party, PC Box, Team Builder, and Release

- **Active party (`/pokemons`):** holds up to **6 Pokémon**, displayed in an
  interactive carousel with level, types, ability, evolution progress, and
  one-tap buddy assignment. New catches fill the party first; the 7th+ goes to
  the PC Box.
- **PC Storage Box (`/box`):** browse stored Pokémon, withdraw/deposit/swap with
  your party, and filter by type, `shiny`/`nonshiny`, or partial name/nickname
  (e.g. `/box fire shiny` or `/box char`).
- **Team Builder (`/team`):** opens a clean, photo-free interactive Team Builder
  in **private chat** (if run in a group, the bot redirects you to DM). Manage
  your **Active Party** and up to **3 saved Battle Teams** (default `6v6`),
  picking Pokémon from both your party and PC Box via a text slider. Saved teams
  can be loaded directly inside the Battle Arena lobby.
- **Release (`/release`):** transfer single Pokémon or run
  `/release batch [filters]` (or **Batch Release** inside `/box`) for dynamic
  Pokéball rewards from Professor Oak:

| Tier                | Base Reward            | Shiny (`+2 Poké, +1 Great`)   |
| :------------------ | :--------------------- | :---------------------------- |
| Base / Stage 0      | `+3` Poké              | `+5` Poké, `+1` Great         |
| Stage 1 (1st evo)   | `+7` Poké              | `+9` Poké, `+1` Great         |
| Stage 2 (final evo) | `+2` Great             | `+2` Poké, `+3` Great         |
| Legendary/Mythical  | `+1` Great, `+2` Ultra | `+2` Poké, `+2` Great, `+2` U |

Your active buddy and your last remaining Pokémon are always protected from
release, and shiny Pokémon require explicit confirmation in batch releases.

## Evolution, Shiny conversion, and Nicknames

- **Evolution (`/evolve`):** available in groups using a photo-free interactive
  picker once a Pokémon reaches the group's evolution threshold (default **`3`
  catches**, configurable by group admins between `3` and `10`). Evolution
  preserves shiny status, merges into an existing evolved row by stacking
  `timesCaught`, and migrates your buddy if needed.
- **Shiny conversion (`/shiny`):** converts a qualified Pokémon into its shiny
  form once it reaches the group's shiny threshold (default **`10` catches**,
  configurable by group admins between `5` and `30`). Random wild spawns also
  have a natural shiny chance (`1/512` by default via `SHINY_ODDS`).
- **Nicknames (`/nickname`):** set a custom display name shown across cards,
  carousels, and battles.

## Trading and Gifting

- **Trading (`/trade`):** concurrent, photo-free player-to-player trade in group
  chats (supports shortcuts like `/trade @user pikachu`). Both trainers pick
  their Pokémon and confirm via user-locked inline buttons. Buddy assignments
  are cleared if the buddy is traded away.
- **Gifting (`/gift`):** gift a Pokémon to another trainer in the group via
  reply or `@mention` (`/gift @user`). Requires **dual confirmation** (both
  donor and recipient must confirm), respects the recipient's 100-Pokémon cap,
  protects your last Pokémon, and is limited to **5 gifts per 24 hours** per
  donor.

## Battle Arena & Group Tournaments

- **Battle Arena (`/battle`):** visual, turn-based Singles (`3v3` / `6v6`) duels
  in the Telegram Mini App with PvP, Quick Match, Practice vs CPU, live
  spectators, and spectator reactions. See
  [Mini App Arena](/docs/en/mini-app-arena.md) for full rules and rewards.
- **Group Tournaments (`/tournament`):** Telegram group admins can host
  single-elimination **4- or 8-player** brackets (`3v3` or `6v6`, strictly 1
  active tournament per group):
  - **5-minute registration:** trainers join via inline buttons and lock their
    team privately in DM (active party, saved `/team`, or custom pick).
  - **Seeding & check-in:** the creating admin can start early once 4+ teams are
    locked; otherwise the bracket auto-starts at timeout (downscaling 4–7 ready
    players in an 8-player lobby to a 4-player bracket). Each match has a
    3-minute check-in window with automatic walkover or admin override.
  - **Dual notifications & prizes:** group + DM alerts for ready matches and
    advancements, plus configurable champion rewards (`tournament.rewards.ts`,
    tunable per group via `/settings`).

## Group Settings (`/settings`)

Group administrators can open `/settings` (`/configuracion`) to configure their
group through a tabbed panel:

- **Language:** Auto, English, or Español.
- **Spawns:** toggle message spawns and periodic spawns, adjust spawn rate,
  interval, and encounter timeout.
- **Gameplay & Modules:** toggle battles, tournaments, trades, battle rewards,
  battle result announcements, default tournament format, tournament reward
  tier, **Evolve cost** (`3–10`), and **Shiny cost** (`5–30`).

## Pokédex, Profile, Leaderboard, and Inline Mode

- **`/pokedex <name|id>`:** National Pokédex (Gen 1–9, 1025 species) with
  artwork, types, flavor text, base stats, and ownership badge.
- **`/profile`:** Trainer Card showing rank title, W/L record, win rate,
  collection count, and active buddy sprite.
- **`/leaderboard`:** **Group-scoped Top 10** ranking for the current group
  (plus your own rank if outside the Top 10).
- **`/buddy`:** pick your favorite companion Pokémon for your Trainer Card and
  inline showcase.
- **Inline mode:** type `@bot <pokemon>`, `@bot buddy`, or `@bot team` in any
  chat to share cards.

## Voluntary Donations (`/donate`)

`/donate` (`/donar`) lets players voluntarily support server hosting and
maintenance via **Telegram Stars**, **PayPal**, **Ko-fi**, or **Binance Pay**
(only configured methods appear). Donations grant **zero in-game items or
competitive advantages**. When invoked in a group, the bot sends the donation
menu privately via DM (or instructs the user to open a private chat if DMs are
blocked).

## Progression at a glance

- **Battle level:** `min(100, 20 + timesCaught × 5)`
- **Evolution threshold:** default `timesCaught >= 3` (configurable per group)
- **Shiny threshold:** default `timesCaught >= 10` (configurable per group)
- **Ranked Arena wins:** increment `wins` / `losses`, grant `+1 timesCaught` to
  the winning Pokémon, and award victory Pokéballs (with daily caps and
  anti-farm guards).
