# PokeBotShowdown Documentation (English)

![PokeBotShowdown](/docs/assets/banner.webp)

> Read this in [Español](/docs/es/README.md) · [All languages](/docs/README.md)

PokeBotShowdown is a Telegram bot and Telegram Mini App for catching, evolving,
trading, gifting, and battling Pokémon together in Telegram groups.

Start with the guide that matches your goal:

- **[Architecture](/docs/en/architecture.md)** — How the bot, web API, services,
  and database fit together.
- **[Local Development](/docs/en/local-development.md)** — Run the bot and Mini
  App on your machine.
- **[Gameplay](/docs/en/gameplay.md)** — Game systems, economy, and
  player-facing mechanics.
- **[Commands](/docs/en/commands.md)** — Every bot command in English and
  Spanish.
- **[Mini App Arena](/docs/en/mini-app-arena.md)** — Play, integrate with, or
  debug the web battle experience.
- **[Testing](/docs/en/testing.md)** — Run or extend the unit, feature, and
  PostgreSQL test suites.
- **[Operations](/docs/en/operations.md)** — Runtime modes, environment
  variables, health checks, and shutdown.
- **[Contributing](/CONTRIBUTING.md)** — Project workflow, commit conventions,
  and quality gates.

## Quick links

- [Project README](/README.md)
- [Environment sample](/env-sample.env)
- [Prisma schema](/prisma/schema.prisma)
- [Source code (`src/`)](/src)
- [Tests (`tests/`)](/tests)

## Documentation conventions

- Commands, paths, and environment variables are written in `code` style.
- Examples use placeholder values such as `https://arena.example.com`; never
  commit real bot tokens, database URLs, tunnel tokens, or hostnames.
- Arena rooms, tournaments, and group encounters live in process memory. Run a
  single replica at a time.
