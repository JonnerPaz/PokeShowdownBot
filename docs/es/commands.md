# Comandos

> Leer en [English](/docs/en/commands.md) · [Inicio de Docs](/docs/es/README.md)

Los menús de comandos de Telegram se registran en inglés por defecto y en
español para clientes con `language_code=es`. Toda la definición vive en
`src/presentation/controllers/commands.ts`.

## Cuenta y configuración inicial

- **`/comenzar` (`/start`)** — Inicia el bot y muestra la guía interactiva de
  inicio rápido.
- **`/registrarse` (`/register`)** — Registra un entrenador y permite elegir tu
  Pokémon inicial.
- **`/ayuda` (`/help`)** — Muestra la lista de comandos y ayuda en tu idioma.
- **`/donar` (`/donate`)** — Apoya los servidores con una donación voluntaria
  (redirige a chat privado).
- **`/borrar_cuenta` (`/delete_account`)** — Elimina permanentemente tu cuenta
  de entrenador y tus Pokémon.

## Encuentros, ajustes de grupo, mochila y economía

- **`/configuracion` (`/settings`)** — Abre el panel con pestañas del grupo
  (solo admins: idioma, spawns, reglas y costos).
- **`/apariciones` (`/spawns`)** — Consulta o alterna las apariciones periódicas
  en un grupo (`on` / `off`, sincronizado con `/configuracion`).
- **`/mochila` (`/bag`)** — Consulta tus Pokéballs, Caramelos Raros e Inciensos.
- **`/diario` (`/daily`)** — Reclama tus Pokéballs diarias y construye tu bono
  de racha (cooldown de 20h).
- **`/tienda` (`/shop`)** — Abre la tienda o compra directo
  (`/tienda <item> [cant]`) Bolas, Caramelos Raros o Incienso.
- **`/usar` (`/use`)** — Usa un Caramelo Raro (`/usar candy`) o Incienso
  (`/usar incense` en grupos) de tu mochila.

## Colección y progresión

- **`/pokemons`** — Abre el carrusel interactivo de tu equipo activo de 6
  Pokémon.
- **`/resumen_pokemon` (`/pokemonsummary`)** — Muestra estadísticas detalladas,
  BST y apodo de uno de tus Pokémon.
- **`/caja` (`/box`)** — Explora la Caja PC (filtros por tipo,
  `shiny`/`nonshiny` y nombre) e intercambia con tu equipo.
- **`/equipo` (`/team`)** — Abre el Constructor de Equipos sin fotos en chat
  privado (Equipo Activo + hasta 3 Equipos de Combate).
- **`/liberar` (`/release`)** — Libera Pokémon (individual o `batch [filtros]`)
  a cambio de Pokéballs dinámicas.
- **`/evolucionar` (`/evolve`)** — Evoluciona un Pokémon en un grupo al alcanzar
  el umbral de capturas (selector sin fotos).
- **`/brillante` (`/shiny`)** — Convierte un Pokémon calificado a su forma shiny
  en un grupo (selector sin fotos).
- **`/nickname`** — Asigna un apodo personalizado a uno de tus Pokémon.

## Combates y social

- **`/batalla` (`/battle`)** — Crea una sala de la Arena de Combate y abre la
  Mini App.
- **`/torneo` (`/tournament`)** — Crea o consulta un torneo grupal de 4/8
  jugadores (`status`, `start`, `cancel` en grupo).
- **`/intercambiar` (`/trade`)** — Propone un intercambio concurrente y sin
  fotos en un grupo (`/intercambiar [@user] [nombre]`).
- **`/regalar` (`/gift`)** — Regala un Pokémon a un miembro del grupo por
  respuesta o `@mención` (doble confirmación, límite 5/24h).

### Comportamiento de `/batalla` (`/battle`)

- **Chat grupal:** Crea una sala y publica un botón con enlace profundo
  `startapp` para que otro entrenador se una.
- **Chat privado:** Crea una sala y muestra un botón `web_app` que abre la Arena
  directamente.
- **Capa web desactivada:** Si `WEBAPP_URL` está vacío o no es válido, responde
  que la Arena no está disponible.
- **Una sala activa:** Un entrenador no puede crear ni unirse a una segunda sala
  mientras ya esté en una.

Consulta [Mini App Arena](/docs/es/mini-app-arena.md) para ver reglas y API
completas.

## Pokédex, perfil y clasificación

- **`/pokedex`** — Consulta cualquier Pokémon (Gen 1–9) por nombre o número
  nacional.
- **`/perfil` (`/profile`)** — Muestra tu Tarjeta de Entrenador, historial W/L,
  rango y compañero.
- **`/ranking` (`/leaderboard`)** — Muestra la tabla de clasificación del grupo
  actual (Top 10).
- **`/companero` (`/buddy`)** — Elige el Pokémon compañero mostrado en tu perfil
  y tarjetas inline.

## Modo inline

Las consultas inline funcionan en cualquier chat donde puedas mencionar al bot:

| Consulta         | Resultado                                             |
| :--------------- | :---------------------------------------------------- |
| `@bot <pokemon>` | Tarjeta de Pokédex con arte oficial, tipos y stats.   |
| `@bot buddy`     | Tu compañero actual, rango y porcentaje de victorias. |
| `@bot team`      | Tu equipo activo de 6 Pokémon.                        |

---

## Comandos restringidos de administración (`GENERATE_ALLOWED_USERNAME`)

Estos comandos están excluidos de los menús públicos y de `/ayuda`. Solo el
usuario de Telegram configurado en `GENERATE_ALLOWED_USERNAME` puede verlos
(`/ayuda_admin` en chat privado) y ejecutarlos (cerrado por defecto):

- **`/ayuda_admin` (`/adminhelp`)** — Muestra comandos exclusivos de
  administrador y su uso (solo chat privado).
- **`/generar_pokemon` (`/generate_pokemon`)** — Genera un encuentro salvaje
  manual.
- **`/regalar_bolas` (`/giveballs`) `<@user|id> <bola|all> <cant>`** — Entrega
  Pokéballs (`pokeball`/`greatball`/`ultraball`/`masterball`/`all`, 1–999) o por
  respuesta.
- **`/regalar_pokemon` (`/givepokemon`) `<@user|id> <especie> [shiny]`** —
  Entrega un Pokémon específico (o suma `timesCaught` si ya lo tiene).
- **`/info_entrenador` (`/userinfo`) `<@user|id>`** — Inspecciona ID, historial
  W/L, mochila, racha y Pokémon de un entrenador.
- **`/reiniciar_diario` (`/resetdaily`) `<@user|id>`** — Reinicia inmediatamente
  el cooldown de `/diario` de un entrenador.
- **`/estadisticas_admin` (`/adminstats`)** — Muestra totales de entrenadores,
  Pokémon, grupos y Arenas activas.
