export const EN_ADMIN_MESSAGES = {
  "admin.denied": "🚫 This command is restricted to bot administrators.",
  "admin.ballGiftAll":
    "{amount}x of each Pokéball tier (Pokéball, Great Ball, Ultra Ball, Master Ball)",
  "admin.neverReset": "Never / Reset",
  "admin.userInfoCard":
    "🪪 <b>Trainer Info</b>\n\n" +
    "<blockquote>Username: @{username}\n" +
    "DB ID: <code>{dbId}</code>\n" +
    "Telegram ID: <code>{telegramId}</code>\n" +
    "Record: <b>{wins}W / {losses}L</b> ({winRate}%)\n" +
    "Pokémon: <b>{total}</b> (Party {party}, Box {box})\n" +
    "Buddy: {buddyLabel}\n" +
    "Bag: 🔴 {pokeballs}  🔵 {greatballs}  🟡 {ultraballs}  🟣 {masterballs}\n" +
    "Daily Streak: <b>{streak}</b> (Last: <code>{lastDaily}</code>)</blockquote>",
  "admin.arenaRoomsEnabled": "Active Arena Rooms: <b>{count}</b>\n",
  "admin.arenaRoomsDisabled": "Active Arena Rooms: <i>Disabled (no WEBAPP_URL)</i>\n",
  "admin.noneYet": "None yet",
  "admin.telemetrySection":
    "\n📈 <b>Session Telemetry</b> (uptime {uptime})\n" +
    "<blockquote>Commands: <b>{commands}</b> | Errors: <b>{errors}</b>\n" +
    "Top: {topStr}\n" +
    "Catches: <b>{catchOk}</b> ok / {catchMiss} miss / {catchFlee} flee\n" +
    "Spawns: {spawns} | Trades: {trades} | Battles: {battles}</blockquote>",
  "admin.statsCard":
    "📊 <b>Bot Admin Statistics</b>\n\n" +
    "<blockquote>Trainers: <b>{usersCount}</b>\n" +
    "Pokémon Owned: <b>{pokemonsCount}</b>\n" +
    "Groups: <b>{totalGroups}</b> (🟢 {activeGroups} active, ⏸️ {pausedGroups} paused, 🔴 {disabledGroups} off)\n" +
    "Live Encounters: <b>{encounters}</b>\n" +
    "{arenaLine}</blockquote>" +
    "{telemetrySection}",
  "admin.giveBallsUsage":
    "Usage: <code>/giveballs &lt;@user|id&gt; &lt;ball|all&gt; &lt;amount&gt;</code>\n" +
    "Or reply to a trainer's message with: <code>/giveballs &lt;ballType&gt; &lt;amount&gt;</code>",
  "admin.invalidBallType":
    "❌ Invalid ball type. Use <code>pokeball</code>, <code>greatball</code>, <code>ultraball</code>, <code>masterball</code>, or <code>all</code>.",
  "admin.invalidAmount": "❌ Amount must be a whole number between 1 and {max}.",
  "admin.targetNotFound": "❌ Target trainer not found or not registered.",
  "admin.giftedBallsReply":
    "🎁 Gifted <b>{giftLabel}</b> to @{username}!\n\n" +
    "<blockquote>🔴 {pokeballs}  🔵 {greatballs}  🟡 {ultraballs}  🟣 {masterballs}</blockquote>",
  "admin.giftedBallsDm": "🎁 An administrator gifted you <b>{giftLabel}</b>! Check /bag.",
  "admin.givePokemonUsage":
    "Usage: <code>/givepokemon &lt;@user|id&gt; &lt;species|dexId&gt; [shiny]</code>\n" +
    "Or reply to a trainer's message with: <code>/givepokemon &lt;species|dexId&gt; [shiny]</code>",
  "admin.provideSpecies": "❌ Please provide a Pokémon name or Pokédex ID.",
  "admin.speciesNotFound": '❌ Could not find Pokémon "{species}" in PokéAPI.',
  "admin.destParty": "active party",
  "admin.destBox": "PC Storage Box 📦",
  "admin.giftedPokemonStacked":
    "🎁 Gifted <b>{name}</b>{shinyLabel} to @{username}! (Stacked catches: {catches})",
  "admin.giftedPokemonAdded":
    "🎁 Gifted <b>{name}</b>{shinyLabel} to @{username}! (Added to {dest})",
  "admin.giftedPokemonDm":
    "🎁 An administrator gifted you <b>{name}</b>{shinyLabel}! Check /pokemons or /box.",
  "admin.userInfoNotFound":
    "❌ Target trainer not found. Usage: <code>/userinfo &lt;@user|id&gt;</code> (or reply).",
  "admin.resetDailyNotFound":
    "❌ Target trainer not found. Usage: <code>/resetdaily &lt;@user|id&gt;</code> (or reply).",
  "admin.resetDailySuccess":
    "✅ Reset daily claim cooldown for @{username}. They can claim /daily right away.",
  "admin.btnOpenPanel": "🛠️ Open Admin Panel",
  "admin.helpPrivateOnly":
    "🔒 Please use /adminhelp in a private chat with the bot so admin commands are not exposed in groups.",
  "admin.helpCard":
    "🛡️ <b>Admin Commands (Private)</b>\n\n" +
    "<b>English</b>\n<blockquote expandable>{enList}</blockquote>\n\n" +
    "<b>Español</b>\n<blockquote expandable>{esList}</blockquote>\n\n" +
    "<b>Examples</b>\n" +
    "<blockquote><code>/giveballs @ash ultraball 10</code>\n" +
    "<code>/giveballs @ash all 5</code>\n" +
    "<code>/givepokemon @ash pikachu shiny</code>\n" +
    "<code>/userinfo @ash</code>\n" +
    "<code>/resetdaily @ash</code>\n" +
    "<code>/adminstats</code></blockquote>",
} as const;

export type AdminMessageKey = keyof typeof EN_ADMIN_MESSAGES;

export const ES_ADMIN_MESSAGES: Record<AdminMessageKey, string> = {
  "admin.denied": "🚫 Este comando está restringido a administradores del bot.",
  "admin.ballGiftAll":
    "{amount}x de cada tipo de Pokéball (Pokéball, Great Ball, Ultra Ball, Master Ball)",
  "admin.neverReset": "Nunca / Reiniciado",
  "admin.userInfoCard":
    "🪪 <b>Información de Entrenador</b>\n\n" +
    "<blockquote>Usuario: @{username}\n" +
    "ID DB: <code>{dbId}</code>\n" +
    "Telegram ID: <code>{telegramId}</code>\n" +
    "Récord: <b>{wins}V / {losses}D</b> ({winRate}%)\n" +
    "Pokémon: <b>{total}</b> (Equipo {party}, Caja {box})\n" +
    "Compañero: {buddyLabel}\n" +
    "Mochila: 🔴 {pokeballs}  🔵 {greatballs}  🟡 {ultraballs}  🟣 {masterballs}\n" +
    "Racha diaria: <b>{streak}</b> (Último: <code>{lastDaily}</code>)</blockquote>",
  "admin.arenaRoomsEnabled": "Salas activas de Arena: <b>{count}</b>\n",
  "admin.arenaRoomsDisabled": "Salas activas de Arena: <i>Desactivado (sin WEBAPP_URL)</i>\n",
  "admin.noneYet": "Ninguno aún",
  "admin.telemetrySection":
    "\n📈 <b>Telemetría de Sesión</b> (activo {uptime})\n" +
    "<blockquote>Comandos: <b>{commands}</b> | Errores: <b>{errors}</b>\n" +
    "Top: {topStr}\n" +
    "Capturas: <b>{catchOk}</b> ok / {catchMiss} fallos / {catchFlee} huidas\n" +
    "Apariciones: {spawns} | Intercambios: {trades} | Combates: {battles}</blockquote>",
  "admin.statsCard":
    "📊 <b>Estadísticas de Administración</b>\n\n" +
    "<blockquote>Entrenadores: <b>{usersCount}</b>\n" +
    "Pokémon totales: <b>{pokemonsCount}</b>\n" +
    "Grupos: <b>{totalGroups}</b> (🟢 {activeGroups} activos, ⏸️ {pausedGroups} pausados, 🔴 {disabledGroups} off)\n" +
    "Encuentros activos: <b>{encounters}</b>\n" +
    "{arenaLine}</blockquote>" +
    "{telemetrySection}",
  "admin.giveBallsUsage":
    "Uso: <code>/regalar_bolas &lt;@usuario|id&gt; &lt;bola|all&gt; &lt;cantidad&gt;</code>\n" +
    "O responde al mensaje de un entrenador con: <code>/regalar_bolas &lt;tipo&gt; &lt;cantidad&gt;</code>",
  "admin.invalidBallType":
    "❌ Tipo de Pokéball inválido. Usa <code>pokeball</code>, <code>greatball</code>, <code>ultraball</code>, <code>masterball</code> o <code>all</code>.",
  "admin.invalidAmount": "❌ La cantidad debe ser un número entero entre 1 y {max}.",
  "admin.targetNotFound": "❌ Entrenador objetivo no encontrado o no registrado.",
  "admin.giftedBallsReply":
    "🎁 ¡Regalaste <b>{giftLabel}</b> a @{username}!\n\n" +
    "<blockquote>🔴 {pokeballs}  🔵 {greatballs}  🟡 {ultraballs}  🟣 {masterballs}</blockquote>",
  "admin.giftedBallsDm": "🎁 ¡Un administrador te regaló <b>{giftLabel}</b>! Revisa /mochila.",
  "admin.givePokemonUsage":
    "Uso: <code>/regalar_pokemon &lt;@usuario|id&gt; &lt;especie|id&gt; [shiny]</code>\n" +
    "O responde al mensaje de un entrenador con: <code>/regalar_pokemon &lt;especie|id&gt; [shiny]</code>",
  "admin.provideSpecies": "❌ Por favor indica un nombre de Pokémon o ID de Pokédex.",
  "admin.speciesNotFound": '❌ No se encontró el Pokémon "{species}" en PokéAPI.',
  "admin.destParty": "equipo activo",
  "admin.destBox": "Caja PC 📦",
  "admin.giftedPokemonStacked":
    "🎁 ¡Regalaste <b>{name}</b>{shinyLabel} a @{username}! (Capturas acumuladas: {catches})",
  "admin.giftedPokemonAdded":
    "🎁 ¡Regalaste <b>{name}</b>{shinyLabel} a @{username}! (Añadido a {dest})",
  "admin.giftedPokemonDm":
    "🎁 ¡Un administrador te regaló <b>{name}</b>{shinyLabel}! Revisa /pokemons o /caja.",
  "admin.userInfoNotFound":
    "❌ Entrenador no encontrado. Uso: <code>/info_entrenador &lt;@usuario|id&gt;</code> (o responde).",
  "admin.resetDailyNotFound":
    "❌ Entrenador no encontrado. Uso: <code>/reiniciar_diario &lt;@usuario|id&gt;</code> (o responde).",
  "admin.resetDailySuccess":
    "✅ Se reinició el cooldown diario de @{username}. Ya puede reclamar /diario de inmediato.",
  "admin.btnOpenPanel": "🛠️ Abrir Panel Admin",
  "admin.helpPrivateOnly":
    "🔒 Usa /ayuda_admin en un chat privado con el bot para no exponer los comandos de administrador en grupos.",
  "admin.helpCard":
    "🛡️ <b>Comandos de Administrador (Privado)</b>\n\n" +
    "<b>Español</b>\n<blockquote expandable>{esList}</blockquote>\n\n" +
    "<b>English</b>\n<blockquote expandable>{enList}</blockquote>\n\n" +
    "<b>Ejemplos</b>\n" +
    "<blockquote><code>/regalar_bolas @ash ultraball 10</code>\n" +
    "<code>/regalar_bolas @ash all 5</code>\n" +
    "<code>/regalar_pokemon @ash pikachu shiny</code>\n" +
    "<code>/info_entrenador @ash</code>\n" +
    "<code>/reiniciar_diario @ash</code>\n" +
    "<code>/estadisticas_admin</code></blockquote>",
};
