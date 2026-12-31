# Documentación de PokeBotShowdown (Español)

![PokeBotShowdown](/docs/assets/banner.webp)

> Leer en [English](/docs/en/README.md) · [Todos los idiomas](/docs/README.md)

PokeBotShowdown es un bot de Telegram y Telegram Mini App para capturar,
evolucionar, intercambiar, regalar y combatir con Pokémon en grupos de Telegram.

Elige la guía que mejor se ajuste a lo que necesitas:

- **[Arquitectura](/docs/es/architecture.md)** — Cómo se conectan el bot, la API
  web, los servicios y la base de datos.
- **[Desarrollo Local](/docs/es/local-development.md)** — Ejecuta el bot y la
  Mini App en tu máquina.
- **[Jugabilidad](/docs/es/gameplay.md)** — Sistemas de juego, economía y
  mecánicas para jugadores.
- **[Comandos](/docs/es/commands.md)** — Todos los comandos del bot en inglés y
  español.
- **[Mini App Arena](/docs/es/mini-app-arena.md)** — Juega, integra o depura la
  experiencia de combates web.
- **[Pruebas](/docs/es/testing.md)** — Ejecuta o amplía las suites unitarias, de
  integración y PostgreSQL.
- **[Operaciones](/docs/es/operations.md)** — Modos de ejecución, variables de
  entorno, health checks y apagado limpio.
- **[Contribuir](/CONTRIBUTING.md)** — Flujo de trabajo, convenciones de commits
  y controles de calidad.

## Enlaces rápidos

- [README del proyecto](/README.md)
- [Plantilla de entorno](/env-sample.env)
- [Esquema Prisma](/prisma/schema.prisma)
- [Código fuente (`src/`)](/src)
- [Pruebas (`tests/`)](/tests)

## Convenciones de documentación

- Los comandos, rutas y variables de entorno se escriben en formato `código`.
- Los ejemplos usan valores de muestra como `https://arena.example.com`; nunca
  subas al repositorio tokens reales, URLs de base de datos, túneles ni dominios
  privados.
- Las salas de Arena, los torneos y los encuentros grupales viven en la memoria
  del proceso. Ejecuta siempre una sola réplica a la vez.
