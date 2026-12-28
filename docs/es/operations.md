# Operaciones

> Leer en [English](/docs/en/operations.md) ·
> [Inicio de Docs](/docs/es/README.md)

Esta guía cubre los modos de ejecución, variables de entorno, health checks,
apagado limpio y restricciones operativas.

## Modos de ejecución

PokeBotShowdown soporta los modos **polling** y **webhook**.

### Modo polling (por defecto)

Recomendado para desarrollo local, homelabs y entornos con IP dinámica:

- Se activa con `BOT_MODE="polling"`, o cuando `BOT_MODE` no está definido y
  `WEBHOOK_URL` está vacío.
- No requiere puertos entrantes ni TLS para recibir actualizaciones del bot
  (solo peticiones HTTPS salientes).
- Elimina cualquier webhook previo al arrancar y respeta `DROP_PENDING_UPDATES`.
- Express sigue escuchando en `PORT` para `/health` y —si `WEBAPP_URL` apunta a
  un origen HTTPS público que reenvía a este servidor— la Mini App Arena también
  funciona en modo polling.

### Modo webhook

Recomendado para despliegues cloud PaaS (Render, Fly.io) con un endpoint HTTPS
público estable:

- Se activa con `BOT_MODE="webhook"` o cuando `WEBHOOK_URL` está definido.
- Requiere tanto `WEBHOOK_URL` como `WEBHOOK_SECRET`.
- Telegram exige que `WEBHOOK_SECRET` contenga únicamente `A-Za-z0-9_-` (1–256
  caracteres). Genéralo con `openssl rand -hex 32` (evita cadenas base64 con
  `+`, `/` o `=`).
- Registra el webhook con `secret_token` y valida el encabezado
  `X-Telegram-Bot-Api-Secret-Token`.
- Usa un timeout de 30 segundos con `onTimeout: "return"` y una frontera raíz de
  errores que responde `200 OK` para evitar bucles de reintento.

## Configuración

Consulta [env-sample.env](/env-sample.env) para ver la plantilla completa. Nunca
subas secretos reales al repositorio.

### Núcleo y Telegram

- **`API_KEY`** _(requerida)_ — Token del bot emitido por `@BotFather`.
- **`PORT`** _(por defecto `5000`)_ — Puerto HTTP para `/health`, Mini App y
  tráfico de webhook.
- **`BOT_MODE`** _(inferido)_ — `polling` o `webhook`.
- **`DROP_PENDING_UPDATES`** _(por defecto `false`)_ — Descarta mensajes en cola
  al iniciar el bot.
- **`WEBHOOK_URL`** _(modo webhook)_ — URL HTTPS pública del webhook (ej.
  `https://app.example.com/webhook`).
- **`WEBHOOK_SECRET`** _(modo webhook)_ — Token secreto (`A-Za-z0-9_-`)
  verificado en cada petición webhook.
- **`TUNNEL_TOKEN`** _(opcional)_ — Token usado solo por el perfil `cloudflared`
  de Compose.

### Mini App y Arena

- **`WEBAPP_URL`** _(opcional)_ — Origen `https://` público sin barra final.
  Vacío desactiva `/api`, `/admin` y el botón de menú.
- **`WEBAPP_AUTH_MAX_AGE_SEC`** _(por defecto `86400`)_ — Antigüedad máxima
  aceptada del `initData` de Telegram (segundos).
- **`ARENA_TURN_TIMEOUT_SEC`** _(por defecto `90`)_ — Tiempo límite por turno
  (segundos).

### Base de datos y migraciones

- **`DATABASE_URL`** _(requerida en host/cloud)_ — Cadena PostgreSQL completa
  (usa Session Pooler puerto `5432` en Supabase).
- **`DIRECT_URL`** _(opcional)_ — URL directa/session usada solo por
  migraciones.
- **`DB_POOL_MAX`** _(por defecto `5`)_ — Máximo de conexiones del pool `pg`
  (mantener `<= 5` en Supabase Free Tier).
- **`DATABASE_SSL_NO_VERIFY`** _(por defecto `false`)_ — Pon `true` si un pooler
  gestionado dispara `SELF_SIGNED_CERT_IN_CHAIN`.
- **`POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB`** _(Compose)_ —
  Credenciales del servicio PostgreSQL incluido (`postgres` / `pokemons`).
- **`DB_HOST` / `DB_PORT`** _(por defecto `db` / `5432`)_ — Host y puerto de la
  base de datos en Docker Compose.
- **`DB_MAX_ATTEMPTS`** _(por defecto `40`)_ — Reintentos de migración en
  `docker-entrypoint.sh`.

### Jugabilidad, Administración y Donaciones

- **`SHINY_ODDS`** _(por defecto `512`)_ — Probabilidad natural de shiny salvaje
  (`1 / SHINY_ODDS`).
- **`SPAWN_POOL_SIZE`** _(por defecto `1025`)_ — Tamaño del catálogo de especies
  para apariciones aleatorias.
- **`GROUP_SPAWN_INTERVAL_HOURS`** _(por defecto `6`)_ — Horas entre apariciones
  periódicas en grupos (`0` desactiva globalmente).
- **`GROUP_SCHEDULED_TIMEOUT_MIN`** _(por defecto `20`)_ — Minutos que dura
  capturable una aparición programada.
- **`GROUP_SCHEDULED_MAX_MISSED`** _(por defecto `3`)_ — Apariciones sin
  atención antes de pausar en un grupo inactivo.
- **`GENERATE_ALLOWED_USERNAME`** _(opcional)_ — `@username` autorizado para
  comandos admin (cerrado por defecto).
- **`ADMIN_IDS`** _(opcional)_ — IDs numéricos de Telegram separados por coma
  con acceso al panel web `/admin`.
- **`DONATE_STARS_ENABLED`** _(por defecto `true`)_ — Muestra Telegram Stars en
  `/donate` (`false` lo oculta).
- **`DONATE_PAYPAL_URL` / `DONATE_KOFI_URL` / `DONATE_BINANCE_URL`** — Enlaces
  HTTPS opcionales mostrados como botones en `/donate`.
- **`DONATE_BINANCE_PAY_ID`** _(opcional)_ — ID de Binance Pay en `/donate`.

## Health checks

| Endpoint      | Disponibilidad        | Respuesta            |
| :------------ | :-------------------- | :------------------- |
| `/health`     | Siempre               | `{ "status": "ok" }` |
| `/api/health` | Con Mini App activada | `{ "status": "ok" }` |

Las plataformas y monitores deben consultar `GET /health`. Un `200 OK` confirma
que el servidor HTTP está escuchando; revisa los logs de arranque para confirmar
migraciones y registro en Telegram.

## Apagado limpio (Graceful shutdown)

Ante `SIGINT` o `SIGTERM`, el proceso ejecuta una secuencia única protegida
contra invocaciones duplicadas:

1. Detiene el bot (bucle de polling) y los temporizadores de spawns programados.
2. Llama a `TournamentService.destroy()` y `ArenaService.destroy()` para limpiar
   temporizadores, cooldowns y listeners SSE activos.
3. Cierra el servidor HTTP Express y cierra activamente sockets keep-alive/SSE
   para evitar que el proceso quede colgado.
4. Desconecta Prisma (`prisma.$disconnect()`).
5. Finaliza con código `0` (o `1` si hubo error de cierre).

## Estado y restricción de réplica única

| Estado                                      | Almacenamiento | ¿Persiste? |
| :------------------------------------------ | :------------- | :--------- |
| Usuarios, Pokémon, inventario, rachas       | PostgreSQL     | Sí         |
| Ajustes de grupo, miembros, equipos, duelos | PostgreSQL     | Sí         |
| Salas de Arena, listeners SSE, Quick Match  | Memoria        | No         |
| Torneos activos y temporizadores check-in   | Memoria        | No         |
| Encuentros grupales y ventanas rate limit   | Memoria        | No         |

Ejecuta **estrictamente una réplica**. Telegram solo permite un poller activo y
varias instancias dividirían las salas de Arena, torneos y encuentros grupales.

## Notas de seguridad

- Mantén `.env` y secretos fuera de Git; nunca imprimas tokens ni `DATABASE_URL`
  en logs.
- Sirve la Mini App sobre HTTPS con encabezados `X-Telegram-Init-Data` firmados.
- Express activa `trust proxy = 1` para que el rate limiting por IP funcione con
  precisión detrás de proxies inversos.
- No expongas PostgreSQL públicamente sin TLS y credenciales de mínimo
  privilegio.
