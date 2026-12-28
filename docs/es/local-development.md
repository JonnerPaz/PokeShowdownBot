# Desarrollo Local

> Leer en [English](/docs/en/local-development.md) ·
> [Inicio de Docs](/docs/es/README.md)

Esta guía te lleva desde un clon limpio del repositorio hasta tener el bot y,
opcionalmente, la Telegram Mini App corriendo en tu máquina.

## Requisitos previos

- **Node.js 22.12+** (ESM estricto; CI usa Node 26).
- **pnpm 10** (`corepack enable pnpm`).
- **Docker y Docker Compose** para PostgreSQL 18 local (o un proyecto de
  Supabase).
- Un **token de bot** creado en [@BotFather](https://t.me/botfather).
- Para la Mini App: una URL pública HTTPS (túnel o proxy inverso) apuntando al
  puerto local `5000`.

## 1. Instalar dependencias

```bash
git clone https://github.com/JonnerPaz/pokeshowdown_bot.git
cd pokeshowdown_bot
corepack enable pnpm
pnpm install
```

`pnpm install` también instala los hooks de Husky (`pre-commit`, `commit-msg`,
`pre-push`).

## 2. Configurar el entorno

```bash
cp env-sample.env .env
```

Configuración mínima para polling local:

```env
API_KEY="tu_token_de_telegram"
DATABASE_URL="postgresql://postgres:postgres@localhost:2300/pokemons"
BOT_MODE="polling"
DROP_PENDING_UPDATES="true"
GENERATE_ALLOWED_USERNAME="tu_usuario_telegram"
```

Configurar `GENERATE_ALLOWED_USERNAME` (sin `@`) te permite probar
`/generate_pokemon` y los demás comandos de operador en local. Consulta
[Operaciones](/docs/es/operations.md#configuración) para la tabla completa de
variables.

## 3. Levantar PostgreSQL

Inicia solo el servicio de base de datos desde `compose.yaml` (expuesto en el
puerto `2300` del host, personalizable con `DB_PORT_BIND`):

```bash
docker compose up -d db
docker compose ps
```

Si prefieres correr todo el stack dentro de contenedores:

```bash
docker compose up -d --build
```

No ejecutes `pnpm dev` en el host al mismo tiempo que el contenedor `bot`: ambos
usan el puerto `5000` e intentarían hacer polling a Telegram a la vez.

## 4. Preparar la base de datos y Prisma

```bash
pnpm prisma:generate
pnpm prisma:deploy
```

- `pnpm prisma:generate` regenera `generated/prisma` tras instalar o cambiar el
  esquema.
- `pnpm prisma:deploy` (o `pnpm db:migrate` sin el CLI de Prisma) aplica las
  migraciones SQL existentes.
- Cuando edites `prisma/schema.prisma`, crea una migración de desarrollo:

  ```bash
  pnpm prisma:migrate -- --name describe_el_cambio
  ```

  Incluye el esquema, la carpeta de migración y el cliente regenerado en el
  mismo commit.

## 5. Ejecutar la aplicación

```bash
pnpm dev
```

`pnpm dev` ejecuta `tsx watch src/index.ts` y `vite build --watch` en paralelo.

Comandos útiles:

```bash
pnpm dev:bot        # solo el bot (watch)
pnpm dev:web        # solo el watcher de Vite para la Mini App
pnpm build          # build de producción (esbuild servidor + Vite cliente)
pnpm start          # compila vía prestart y ejecuta node dist/index.js
node dist/index.js  # ejecuta un build existente sin recompilar
```

## 6. Habilitar la Mini App en local (opcional)

Telegram solo abre Mini Apps sobre HTTPS:

1. Expón el puerto local `5000` por HTTPS (por ejemplo, `pnpm tunnel` si tienes
   `cloudflared` instalado).
2. Define `WEBAPP_URL` en `.env` sin barra final:

   ```env
   WEBAPP_URL="https://tu-host-publico.example"
   ```

3. Reinicia `pnpm dev`. El bot montará `/api` y `/admin` y registrará el botón
   de menú **Open Arena**.
4. Envía `/battle` en Telegram para abrir la Arena.

> [!NOTE] El botón de menú **Open Arena** persiste a nivel de bot hasta que se
> cambie; usa un bot de pruebas para experimentos locales.

## 7. Verificaciones rápidas

```bash
curl http://localhost:5000/health
# {"status":"ok"}

curl http://localhost:5000/api/health
# {"status":"ok"} — solo cuando WEBAPP_URL está habilitado
```

En Telegram prueba: `/start` → `/register` → `/generate_pokemon` (requiere
`GENERATE_ALLOWED_USERNAME`) → `/pokemons` → `/battle` (requiere `WEBAPP_URL`).

## 8. Controles de calidad

```bash
pnpm test
pnpm run typecheck
pnpm lint
pnpm format:check
pnpm run build
```

Consulta [Pruebas](/docs/es/testing.md) para ver el harness y la suite de
PostgreSQL.

## Solución de problemas

- **`API_KEY is not defined`:** Configura `API_KEY` en `.env` y reinicia.
- **Prisma no conecta con la base de datos:** Ejecuta `docker compose up -d db`,
  verifica el puerto `2300` y revisa `DATABASE_URL`.
- **`Cannot find module 'generated/prisma'`:** Ejecuta `pnpm prisma:generate`.
- **El puerto `5000` ya está en uso:** Detén el otro bot/contenedor o cambia
  `PORT` en `.env`.
- **`/generate_pokemon` es ignorado o denegado:** Configura
  `GENERATE_ALLOWED_USERNAME` en `.env` con tu usuario de Telegram (sin `@`) y
  reinicia.
- **La Mini App aparece en blanco o da 404:** Ejecuta `pnpm build:web` (o deja
  corriendo `pnpm dev`); verifica `WEBAPP_URL` con `https://` sin `/` final.
- **`/battle` dice que la Arena no está disponible:** Define `WEBAPP_URL` con un
  origen HTTPS válido y reinicia.
- **La API de la Mini App responde `401`:** Abre la app desde Telegram (no en un
  navegador normal) y revisa `API_KEY` / `WEBAPP_AUTH_MAX_AGE_SEC`.
