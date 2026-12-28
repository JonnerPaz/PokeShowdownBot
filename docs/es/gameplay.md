# Jugabilidad

> Leer en [English](/docs/en/gameplay.md) · [Inicio de Docs](/docs/es/README.md)

PokeBotShowdown está diseñado con una **filosofía centrada en grupos**: capturar
Pokémon salvajes, evolucionar, convertir a shiny, intercambiar, regalar, subir
en el ranking y competir en torneos ocurre en comunidad dentro de grupos de
Telegram. El chat privado se enfoca en el inicio rápido, el Constructor de
Equipos interactivo (`/team`), el bloqueo privado de equipo en torneos,
consultas de Pokédex/perfil/mochila/tienda y donaciones voluntarias (`/donate`).

## Encuentros salvajes y captura

### Encuentros grupales (Actividad y Programados)

Los Pokémon salvajes aparecen en grupos de dos formas:

1. **Apariciones por actividad:** A medida que los miembros conversan, un umbral
   aleatorio de mensajes dispara un encuentro salvaje.
   - **Protección anti-farm:** Deben participar al menos **2 usuarios humanos
     distintos** en cada ciclo de aparición, y cada remitente tiene un cooldown
     global de **5 segundos** entre mensajes contabilizados.
   - Varios entrenadores pueden lanzar Pokéballs al mismo Pokémon; un mutex
     atómico evita cobros duplicados o capturas simultáneas.
   - Un lanzamiento fallido puede hacer que el Pokémon escape o permanezca para
     que otros intenten atraparlo.
   - La frecuencia (`normal`, `fast`, `slow`) y el tiempo límite del encuentro
     son configurables por admins en `/settings`.
2. **Apariciones periódicas programadas:** Incluso si el grupo está tranquilo,
   un Pokémon salvaje aparece aproximadamente cada **6 horas**
   (`GROUP_SPAWN_INTERVAL_HOURS`; `0` lo desactiva globalmente) y permanece
   capturable durante **20 minutos** (`GROUP_SCHEDULED_TIMEOUT_MIN`).
   - Requiere al menos **2 miembros humanos** en el grupo (3 miembros totales
     incluyendo el bot).
   - Se pausa automáticamente tras **3 apariciones consecutivas sin atención**
     (`GROUP_SCHEDULED_MAX_MISSED`) y se reanuda en cuanto alguien escribe o
     lanza una Pokéball.
   - Los admins pueden activarlo o pausarlo con `/spawns on|off` o en
     `/settings`.

### Tipos de Pokéballs y tasas de captura

| Pokéball    | Multiplicador | Notas                                    |
| :---------- | :------------ | :--------------------------------------- |
| Pokéball    | 1.0×          | Bola estándar (`15%–80%` según especie). |
| Great Ball  | 1.5×          | Tasa mejorada (`22.5%–90%`).             |
| Ultra Ball  | 2.0×          | Alto rendimiento (`35%–100%`).           |
| Master Ball | Garantizada   | `100%` de captura sin tirada.            |

### Límite de colección (100 Pokémon únicos)

Cada entrenador puede almacenar hasta **100 Pokémon únicos** (especie + variante
shiny) entre su equipo activo y la Caja PC:

- Al llegar a `100/100`, capturar una especie o variante shiny **nueva** se
  bloquea antes de gastar la Pokéball, pidiéndote usar `/release` primero.
- Capturar un **duplicado** que ya posees siempre está permitido: acumula
  `timesCaught` para seguir subiendo de nivel, evolucionando y desbloqueando
  shinies.

## Inventario, recompensa diaria, tienda y objetos

- `/bag` (`/mochila`): muestra tus Pokéballs, Caramelos Raros e Inciensos.
- `/daily` (`/diario`): otorga **5 Pokéballs + 2 Great Balls** cada **20
  horas**. Reclamar dentro de 48 horas mantiene tu racha y desbloquea Ultra
  Balls y Master Balls en hitos.
- `/shop` (`/tienda`): intercambia bolas por niveles superiores u objetos usando
  el menú interactivo (se limpia silenciosamente tras 2 minutos de inactividad)
  o compras directas como `/shop great 2` o `/shop candy 1`:

| Artículo    | Costo                   | ¿Bolas superiores?             |
| :---------- | :---------------------- | :----------------------------- |
| Great Ball  | 5 Pokéballs             | No                             |
| Ultra Ball  | 5 Great Balls           | No                             |
| Master Ball | 20 Ultra Balls          | No                             |
| Rare Candy  | 10 Pokéballs (o equiv.) | Sí (`1 Great=5`, `1 Ultra=25`) |
| Incense     | 15 Pokéballs (o equiv.) | Sí (`1 Great=5`, `1 Ultra=25`) |

- `/use` (`/usar`):
  - `/use candy`: usa un Caramelo Raro en uno de tus Pokémon, sumando `+1` a su
    `timesCaught` para nivel, evolución o shiny.
  - `/use incense`: invoca de inmediato un encuentro salvaje en un grupo.

## Equipo activo, Caja PC, Constructor de Equipos y Liberación

- **Equipo activo (`/pokemons`):** almacena hasta **6 Pokémon** en un carrusel
  interactivo con nivel, tipos, habilidad, progreso de evolución y asignación
  rápida de compañero. Las nuevas capturas llenan primero el equipo; a partir
  del 7.º van a la Caja PC.
- **Caja PC (`/box`):** explora Pokémon guardados, retira, deposita o cambia con
  tu equipo y filtra por tipo, `shiny`/`nonshiny` o nombre/apodo parcial (p. ej.
  `/box fire shiny` o `/box char`).
- **Constructor de Equipos (`/team`):** abre un selector interactivo **sin
  fotos** en **chat privado** (si lo ejecutas en un grupo, el bot te redirige al
  privado). Permite gestionar tu **Equipo Activo** y hasta **3 Equipos de
  Combate** (`6v6` por defecto) eligiendo Pokémon tanto de tu equipo como de la
  Caja PC. Los equipos guardados se cargan directo en el lobby de la Arena.
- **Liberación (`/release`):** libera un Pokémon individual o en lote
  (`/release batch [filtros]` o **Batch Release** desde `/box`) para recibir
  recompensas dinámicas del Profesor Oak:

| Categoría           | Recompensa base        | Shiny (`+2 Poké, +1 Great`)   |
| :------------------ | :--------------------- | :---------------------------- |
| Base / Etapa 0      | `+3` Poké              | `+5` Poké, `+1` Great         |
| Etapa 1 (1.ª evo)   | `+7` Poké              | `+9` Poké, `+1` Great         |
| Etapa 2 (evo final) | `+2` Great             | `+2` Poké, `+3` Great         |
| Legendario / Mítico | `+1` Great, `+2` Ultra | `+2` Poké, `+2` Great, `+2` U |

Tu compañero activo y tu último Pokémon restante están siempre protegidos, y los
Pokémon shiny requieren confirmación explícita en liberaciones por lote.

## Evolución, conversión a Shiny y Apodos

- **Evolución (`/evolve`):** disponible en grupos mediante un selector sin fotos
  cuando un Pokémon alcanza el umbral del grupo (por defecto **`3` capturas**,
  configurable por admins entre `3` y `10`). Conserva el estado shiny, fusiona
  duplicados acumulando `timesCaught` y migra tu compañero si corresponde.
- **Conversión a Shiny (`/shiny`):** convierte un Pokémon calificado a su forma
  shiny al alcanzar el umbral del grupo (por defecto **`10` capturas**,
  configurable entre `5` y `30`). Las apariciones salvajes también tienen una
  probabilidad natural de ser shiny (`1/512` por defecto vía `SHINY_ODDS`).
- **Apodos (`/nickname`):** define un nombre personalizado visible en tarjetas,
  carruseles y combates.

## Intercambios y Regalos

- **Intercambio (`/trade`):** intercambio concurrente y sin fotos entre dos
  jugadores en un grupo (acepta atajos como `/trade @usuario pikachu`). Ambos
  entrenadores eligen su Pokémon y confirman con botones bloqueados por usuario.
  Si intercambias a tu compañero, se desasigna automáticamente.
- **Regalo (`/gift`):** regala un Pokémon a otro miembro del grupo respondiendo
  a su mensaje o con `@mención` (`/gift @usuario`). Requiere **doble
  confirmación** (donante y receptor), respeta el límite de 100 Pokémon del
  receptor, protege tu último Pokémon y tiene un límite de **5 regalos cada 24
  horas** por donante.

## Arena de Combate y Torneos Grupales

- **Arena de Combate (`/battle`):** duelos visuales por turnos en formato
  Singles (`3v3` / `6v6`) dentro de la Mini App de Telegram, con PvP, Quick
  Match, práctica contra CPU, espectadores en vivo y reacciones. Consulta
  [Mini App Arena](/docs/es/mini-app-arena.md) para reglas y recompensas
  completas.
- **Torneos Grupales (`/tournament`):** los administradores de grupo pueden
  organizar llaves de eliminación simple de **4 u 8 jugadores** (`3v3` o `6v6`,
  máximo 1 torneo activo por grupo):
  - **Registro de 5 minutos:** los jugadores se inscriben con botones inline y
    bloquean su equipo en privado por DM (equipo activo, `/team` guardado o
    selección manual).
  - **Inicio y check-in:** el admin creador puede iniciar antes con 4+ equipos
    listos; si no, el torneo arranca automáticamente al terminar el tiempo
    (ajustando lobbies de 8 con 4–7 listos a una llave de 4). Cada partida tiene
    3 minutos de check-in con walkover automático o intervención del admin.
  - **Notificaciones dobles y premios:** avisos en grupo y DM cuando el combate
    está listo o al avanzar de ronda, más premios configurables para el campeón
    (`tournament.rewards.ts`, ajustables por grupo en `/settings`).

## Configuración de Grupo (`/settings`)

Los administradores pueden abrir `/settings` (`/configuracion`) para ajustar el
bot en su grupo mediante pestañas:

- **Idioma:** Auto, English o Español.
- **Apariciones:** activar/desactivar spawns por mensajes y periódicos, tasa de
  aparición, intervalo y timeout de encuentro.
- **Jugabilidad y Módulos:** activar/desactivar combates, torneos, intercambios,
  recompensas de combate, anuncios de resultados, formato por defecto de torneo,
  nivel de premios, **costo de Evolución** (`3–10`) y **costo de Shiny**
  (`5–30`).

## Pokédex, Perfil, Ranking y Modo Inline

- **`/pokedex <nombre|id>`:** Pokédex Nacional (Gen 1–9, 1025 especies) con arte
  oficial, tipos, descripción, stats base e indicador de posesión.
- **`/profile`:** Tarjeta de Entrenador con título de rango, historial W/L,
  porcentaje de victorias, tamaño de colección y sprite de compañero.
- **`/leaderboard`:** **Top 10 local del grupo actual** (más tu posición si
  estás fuera del Top 10).
- **`/buddy`:** elige tu Pokémon compañero para tu perfil y tarjetas inline.
- **Modo inline:** escribe `@bot <pokemon>`, `@bot buddy` o `@bot team` en
  cualquier chat para compartir tarjetas.

## Donaciones voluntarias (`/donate`)

`/donate` (`/donar`) permite apoyar de forma voluntaria el alojamiento y
mantenimiento del bot mediante **Telegram Stars**, **PayPal**, **Ko-fi** o
**Binance Pay** (solo aparecen los métodos configurados). Las donaciones **no
otorgan objetos ni ventajas competitivas**. Al usarse en un grupo, el bot envía
el menú de donación por mensaje privado (o indica abrir el chat privado si los
DM están bloqueados).

## Progresión en resumen

- **Nivel de combate:** `min(100, 20 + timesCaught × 5)`
- **Umbral de evolución:** por defecto `timesCaught >= 3` (configurable por
  grupo)
- **Umbral de shiny:** por defecto `timesCaught >= 10` (configurable por grupo)
- **Victorias clasificatorias en Arena:** incrementan `wins`/`losses`, otorgan
  `+1 timesCaught` al Pokémon ganador y entregan Pokéballs de victoria (con
  límites diarios y protección anti-farm).
