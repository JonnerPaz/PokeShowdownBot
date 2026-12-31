<div align="center">

<img
  src="/docs/assets/banner.webp"
  alt="PokeBotShowdown — Competitive Pokémon inside Telegram"
  width="100%"
/>

<h1>PokeBotShowdown</h1>

[![CI](https://github.com/JonnerPaz/pokeshowdown_bot/actions/workflows/ci.yml/badge.svg)](https://github.com/JonnerPaz/pokeshowdown_bot/actions/workflows/ci.yml)
[![Release Please](https://github.com/JonnerPaz/pokeshowdown_bot/actions/workflows/release-please.yml/badge.svg)](https://github.com/JonnerPaz/pokeshowdown_bot/actions/workflows/release-please.yml)
![Node.js Version](https://img.shields.io/badge/node-%3E%3D22.12.0-339933?logo=node.js&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-10.x-F69220?logo=pnpm&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-ESM-3178C6?logo=typescript&logoColor=white)
[![code style: biome](https://img.shields.io/badge/code_style-biome-60a5fa?logo=biome&logoColor=white)](https://biomejs.dev)
![License](https://img.shields.io/badge/license-MIT-blue.svg)

**A competitive Pokémon experience inside Telegram.**

Catch, evolve, trade, gift, and battle other trainers together in Telegram groups.

📖 **Documentation:** [English](/docs/en/README.md) · [Español](/docs/es/README.md)

</div>

---

## Table of contents

- [What you can do](#what-you-can-do)
- [Quickstart](#quickstart)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [Acknowledgements](#acknowledgements)

## What you can do

<div align="center">
  <img
    src="/docs/assets/arena-demo.gif"
    alt="PokeBotShowdown Mini App Battle Arena gameplay sequence: VS CPU, team selection, 3v3 battle, and victory"
    width="480"
  >
</div>

- **Catch and collect in groups** through activity-triggered and periodic wild
  encounters, authentic Pokéball tiers, anti-farm rules, and a 100-unique
  Pokémon collection cap.
- **Battle in the Mini App Arena** with Singles `3v3`/`6v6` duels, Quick Match,
  Practice vs CPU, live spectators & reactions, visual VFX/SFX, and automatic
  group announcements.
- **Host 4/8-player group tournaments** with private DM team locking, automated
  brackets, check-in timers, and champion rewards.
- **Build your team** with a six-member party, filterable PC Storage Box,
  private-chat interactive Team Builder (`/team`), and dynamic Pokéball rewards
  on `/release`.
- **Complete the Pokédex** with all 1025 species (Gen 1–9), lore, artwork, and
  stat breakdowns.
- **Climb group leaderboards** through trainer profiles, win rates, rank titles,
  and group-scoped Top 10 rankings.
- **Trade, gift, shop, and customize** with concurrent photo-free `/trade` and
  `/gift`, `/shop` (Balls, Rare Candies, Incense), evolutions, shiny forms,
  nicknames, and admin `/settings`.
- **Share anywhere** with inline Pokédex cards, buddy showcases, and team cards.

## Quickstart

**Requirements:**

- Node.js 22.12+
- pnpm 10
- Docker
- Telegram bot token from [@BotFather](https://t.me/botfather).

for a local development setup, you only need to use this commands on a terminal:

```bash
corepack enable pnpm
pnpm install
cp env-sample.env .env
# Edit .env: set API_KEY and DATABASE_URL.

docker compose up -d db
pnpm prisma:generate
pnpm prisma:deploy
pnpm dev
```

`pnpm dev` starts the bot and the Vite Mini App watcher. The web layer is
optional: set `WEBAPP_URL` to a public HTTPS origin to enable the Arena. See
[Local development](/docs/en/local-development.md) ([Español](/docs/es/local-development.md))
for the full setup, including the optional HTTPS setup and troubleshooting.

> [!IMPORTANT]
> **Arena state lives in memory.** Run one replica while using the Arena; a
> restart or deploy drops active rooms.

## Documentation

Full documentation is available in **[English](/docs/en/README.md)** and
**[Español](/docs/es/README.md)** (see [docs/README.md](/docs/README.md)).

| Guide                                              | Español                                           | What it covers                                                    |
| :------------------------------------------------- | :------------------------------------------------ | :---------------------------------------------------------------- |
| [Architecture](/docs/en/architecture.md)           | [Arquitectura](/docs/es/architecture.md)          | Layers, runtime flow, services, data model, and Arena internals   |
| [Local development](/docs/en/local-development.md) | [Desarrollo local](/docs/es/local-development.md) | Environment, database, dev server, Mini App, and troubleshooting  |
| [Gameplay](/docs/en/gameplay.md)                   | [Jugabilidad](/docs/es/gameplay.md)               | Encounters, catching, party/box, progression, and social features |
| [Commands](/docs/en/commands.md)                   | [Comandos](/docs/es/commands.md)                  | Every bot command in English and Spanish                          |
| [Mini App Arena](/docs/en/mini-app-arena.md)       | [Mini App Arena](/docs/es/mini-app-arena.md)      | Rules, REST API, SSE, authentication, and limits                  |
| [Testing](/docs/en/testing.md)                     | [Pruebas](/docs/es/testing.md)                    | Vitest suites, harness, CI gates, and test-writing guidance       |
| [Operations](/docs/en/operations.md)               | [Operaciones](/docs/es/operations.md)             | Runtime modes, environment variables, health, and shutdown        |
| [Contributing](/CONTRIBUTING.md)                   | —                                                 | Workflow, commit conventions, and quality gates                   |

## Tech stack

- **Runtime:** Node.js 22.12+ with strict ESM and TypeScript.
- **Bot framework:** [grammY](https://grammy.dev/) with commands, conversations,
  and auto-retry.
- **Database:** PostgreSQL with [Prisma](https://www.prisma.io/).
- **Web:** Express 5, Vite, and native `EventSource`.
- **External data:** [pokenode-ts](https://github.com/Gabb-c/pokenode-ts) with
  in-memory caching.
- **Testing:** [Vitest](https://vitest.dev/) with in-memory datasources and a
  mocked Bot API.

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](/CONTRIBUTING.md) for the
branching model, commit conventions, architecture guidelines, and required
checks.

## License

This project is licensed under the MIT License. See [LICENSE](/LICENSE).

## Acknowledgements

This project relies heavily on
[pokenode-ts](https://github.com/Gabb-c/pokenode-ts) for access to PokéAPI.
Thanks to [Gabb-c](https://github.com/Gabb-c) for creating and maintaining the
library, the PokéAPI team for the data, and the
[Grammy team](https://grammy.dev/) for making Telegram bots enjoyable to build.
