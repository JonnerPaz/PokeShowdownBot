export const EN_SETTINGS_MESSAGES = {
  // Guards & errors
  "settings.groupOnly":
    "⚙️ Group settings can only be configured inside a Telegram group chat.\nAdd me to a group and have a group admin run <code>/settings</code>.",
  "settings.adminOnly": "🚫 Only Telegram group administrators can view or change group settings.",
  "settings.notConfigured": "⚙️ Group settings are not available on this server.",
  "settings.savedAlert": "✅ Settings updated!",
  "settings.resetDoneAlert": "🔄 Group settings restored to defaults!",
  "settings.closedAlert": "Settings closed.",
  "settings.closedMsg": "⚙️ <b>Group settings closed.</b>",
  "settings.invalidValueAlert": "❌ Invalid setting value.",

  // Feature-disabled messages (when an admin turns off a module in this group)
  "settings.disabled.battles":
    "🚫 Arena battles (<code>/battle</code>) are disabled by admins in this group.",
  "settings.disabled.trades":
    "🚫 Pokémon trades (<code>/trade</code>) are disabled by admins in this group.",
  "settings.disabled.tournaments":
    "🚫 Group tournaments (<code>/tournament</code>) are disabled by admins in this group.",

  // Localized group spawn captions (used when group language is set)
  "settings.spawn.scheduledHeadline": "🌿 <b>A wild Pokémon wandered into the group!</b>",
  "settings.spawn.messageHeadline": "🌿 <b>A wild Pokémon appeared!</b>",
  "settings.spawn.incenseHeadline":
    "🌿 <b>@{username} lit an Incense and attracted a wild Pokémon!</b>",
  "settings.spawn.body":
    "{headline}\n\nA wild <b>{name}</b>{shinyMark} jumped out of the tall grass!\nAny trainer in this group can throw a Pokéball to catch it!",
  "settings.spawn.unattendedFlee":
    "💨 The wild <b>{name}</b>{shinyMark} got tired of waiting and fled into the wild!",
  "settings.spawn.victory":
    "🎉 <b>Gotcha!</b> @{username} caught the wild <b>{name}</b>{shinyMark} using a {ballName}!{destination}",
  "settings.spawn.fled":
    "💨 <b>Oh no!</b> The wild <b>{name}</b> broke free from @{username}'s throw and fled into the wild!",

  // Labels & value names
  "settings.val.on": "🟢 ON",
  "settings.val.off": "🔴 OFF",
  "settings.val.langAuto": "🌐 Auto (per user)",
  "settings.val.langEn": "🇺🇸 English",
  "settings.val.langEs": "🇪🇸 Español",
  "settings.val.rateNormal": "Normal (20–40 msgs)",
  "settings.val.rateRelaxed": "Relaxed (40–70 msgs)",
  "settings.val.rateQuiet": "Quiet (70–120 msgs)",
  "settings.val.rewardOff": "🔴 Off (Title only)",
  "settings.val.rewardStandard": "🎁 Standard",
  "settings.val.rewardGenerous": "💎 Generous (24h cap)",
  "settings.groupTitleFallback": "This Group",

  // Tab views
  "settings.home":
    "⚙️ <b>Group Settings</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>🌐 Language: <b>{language}</b>\n" +
    "🌿 Periodic: <b>{periodic}</b> ({interval}h)\n" +
    "💬 Activity: <b>{activity}</b> ({rate})\n" +
    "⏱️ Timeout: <b>{timeout}m</b>\n" +
    "🎁 Tournament Prize: <b>{rewardTier}</b>\n" +
    "🏅 Battle Rewards: <b>{battleRewards}</b>\n" +
    "🏟️ Tournaments: <b>{tournaments}</b> ({defaultFormat})\n" +
    "⚔️ Battles: <b>{battles}</b>\n" +
    "📣 Announce: <b>{announce}</b>\n" +
    "🔄 Trades: <b>{trades}</b>\n" +
    "✨ Shiny Cost: <b>{shinyCap}</b>\n" +
    "🧬 Evolve Cost: <b>{evolveCap}</b></blockquote>\n\n" +
    "<i>Select a tab below to customize this group:</i>",

  "settings.tabLang":
    "🌐 <b>Group Language</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Current: <b>{language}</b></blockquote>\n\n" +
    "• <b>Auto:</b> Each member gets replies in their own Telegram language.\n" +
    "• <b>English / Español:</b> All bot messages in this group use the chosen language. Private DMs still follow each trainer's personal language.",

  "settings.tabSpawns":
    "🌿 <b>Wild Spawns</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Periodic Spawns: <b>{periodic}</b>\n" +
    "Interval: <b>every {interval}h</b> <i>(min 3h)</i>\n" +
    "Activity Spawns: <b>{activity}</b>\n" +
    "Activity Pace: <b>{rate}</b>\n" +
    "Despawn Timeout: <b>{timeout} min</b></blockquote>\n\n" +
    "<i>Toggle spawns or open Timing Presets below:</i>",

  "settings.tabSpawnTiming":
    "⏱️ <b>Spawn Timing Presets</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Periodic Interval: <b>every {interval}h</b> <i>(min 3h)</i>\n" +
    "Encounter Despawn: <b>{timeout} min</b></blockquote>\n\n" +
    "<i>Select a periodic interval or despawn timeout:</i>",

  "settings.tabRewards":
    "🎁 <b>Group Rewards</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Tournament Prize: <b>{rewardTier}</b>\n" +
    "Battle Rewards: <b>{battleRewards}</b></blockquote>\n\n" +
    "• <i>Off:</i> Prestige &amp; champion title only\n" +
    "• <i>Standard:</i> 4p <code>5🔴 2🔵 1🟡</code> / 8p <code>10🔴 4🔵 2🟡</code>\n" +
    "• <i>Generous:</i> 4p <code>8🔴 3🔵 2🟡</code> / 8p <code>15🔴 6🔵 3🟡</code> <i>(24h cap)</i>",

  "settings.tabGameplay":
    "⚔️ <b>Gameplay &amp; Modules</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Tournaments (<code>/tournament</code>): <b>{tournaments}</b>\n" +
    "Default Format: <b>{defaultFormat}</b>\n" +
    "Arena Battles (<code>/battle</code>): <b>{battles}</b>\n" +
    "Announce Results: <b>{announce}</b>\n" +
    "Trades (<code>/trade</code>): <b>{trades}</b>\n" +
    "Shiny Cost: <b>{shinyCap}</b> | Evolve Cost: <b>{evolveCap}</b></blockquote>\n\n" +
    "<i>Toggle modules or open Upgrade Costs below:</i>",

  "settings.tabCosts":
    "✨ <b>Upgrade Costs</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>✨ Shiny Cost (<code>/shiny</code>): <b>{shinyCap}</b> catches\n" +
    "🧬 Evolve Cost (<code>/evolve</code>): <b>{evolveCap}</b> catches</blockquote>\n\n" +
    "<i>Select the catches/candies required in this group:</i>",

  "settings.resetConfirm":
    "🔄 <b>Reset Group Settings?</b>\n\n" +
    "This will restore <b>{groupTitle}</b> to all default values (Auto language, 6h periodic spawns, Standard rewards, all modules enabled).",

  // Buttons
  "settings.btnTabLang": "🌐 Language",
  "settings.btnTabSpawns": "🌿 Spawns",
  "settings.btnTabSpawnTiming": "⏱️ Timing Presets",
  "settings.btnTabRewards": "🎁 Rewards",
  "settings.btnTabGameplay": "⚔️ Gameplay",
  "settings.btnTabCosts": "✨ Upgrade Costs",
  "settings.btnReset": "🔄 Reset",
  "settings.btnClose": "❌ Close",
  "settings.btnBack": "⬅️ Back",
  "settings.btnConfirmReset": "✅ Confirm Reset",
  "settings.btnCancel": "❌ Cancel",
  "settings.btnPeriodic": "Periodic: {state}",
  "settings.btnActivity": "Activity: {state}",
  "settings.btnRateNormal": "Normal",
  "settings.btnRateRelaxed": "Relaxed",
  "settings.btnRateQuiet": "Quiet",
  "settings.btnRewardOff": "Off",
  "settings.btnRewardStandard": "Standard",
  "settings.btnRewardGenerous": "Generous",
  "settings.btnBattleRewards": "Battle Rewards: {state}",
  "settings.btnTournaments": "Tournaments: {state}",
  "settings.btnDefaultFormat": "Format: {format}",
  "settings.btnBattles": "Battles: {state}",
  "settings.btnAnnounce": "Announce: {state}",
  "settings.btnTrades": "Trades: {state}",
} as const;

export type SettingsMessageKey = keyof typeof EN_SETTINGS_MESSAGES;

export const ES_SETTINGS_MESSAGES: Record<SettingsMessageKey, string> = {
  // Guards & errors
  "settings.groupOnly":
    "⚙️ La configuración de grupo solo se puede usar dentro de un chat grupal de Telegram.\nAñádeme a un grupo y pide a un administrador que ejecute <code>/configuracion</code>.",
  "settings.adminOnly":
    "🚫 Solo los administradores del grupo de Telegram pueden ver o cambiar la configuración del grupo.",
  "settings.notConfigured": "⚙️ La configuración por grupo no está disponible en este servidor.",
  "settings.savedAlert": "✅ ¡Configuración actualizada!",
  "settings.resetDoneAlert": "🔄 ¡Configuración del grupo restablecida!",
  "settings.closedAlert": "Configuración cerrada.",
  "settings.closedMsg": "⚙️ <b>Configuración del grupo cerrada.</b>",
  "settings.invalidValueAlert": "❌ Valor de configuración inválido.",

  // Feature-disabled messages
  "settings.disabled.battles":
    "🚫 Los combates de Arena (<code>/batalla</code>) están desactivados por los administradores en este grupo.",
  "settings.disabled.trades":
    "🚫 Los intercambios Pokémon (<code>/intercambiar</code>) están desactivados por los administradores en este grupo.",
  "settings.disabled.tournaments":
    "🚫 Los torneos grupales (<code>/torneo</code>) están desactivados por los administradores en este grupo.",

  // Localized group spawn captions
  "settings.spawn.scheduledHeadline": "🌿 <b>¡Un Pokémon salvaje entró al grupo!</b>",
  "settings.spawn.messageHeadline": "🌿 <b>¡Apareció un Pokémon salvaje!</b>",
  "settings.spawn.incenseHeadline":
    "🌿 <b>¡@{username} encendió un Incienso y atrajo a un Pokémon salvaje!</b>",
  "settings.spawn.body":
    "{headline}\n\n¡Un <b>{name}</b>{shinyMark} salvaje saltó de la hierba alta!\n¡Cualquier entrenador de este grupo puede lanzar una Pokéball para atraparlo!",
  "settings.spawn.unattendedFlee":
    "💨 ¡El <b>{name}</b>{shinyMark} salvaje se cansó de esperar y huyó a la naturaleza!",
  "settings.spawn.victory":
    "🎉 <b>¡Atrapado!</b> @{username} capturó al <b>{name}</b>{shinyMark} salvaje usando una {ballName}!{destination}",
  "settings.spawn.fled":
    "💨 <b>¡Oh no!</b> ¡El <b>{name}</b> salvaje escapó del lanzamiento de @{username} y huyó a la naturaleza!",

  // Labels & value names
  "settings.val.on": "🟢 ACTIVADO",
  "settings.val.off": "🔴 DESACTIVADO",
  "settings.val.langAuto": "🌐 Automático (por usuario)",
  "settings.val.langEn": "🇺🇸 English",
  "settings.val.langEs": "🇪🇸 Español",
  "settings.val.rateNormal": "Normal (20–40 msgs)",
  "settings.val.rateRelaxed": "Moderado (40–70 msgs)",
  "settings.val.rateQuiet": "Tranquilo (70–120 msgs)",
  "settings.val.rewardOff": "🔴 Sin premio (solo título)",
  "settings.val.rewardStandard": "🎁 Estándar",
  "settings.val.rewardGenerous": "💎 Generoso (tope 24h)",
  "settings.groupTitleFallback": "Este grupo",

  // Tab views
  "settings.home":
    "⚙️ <b>Configuración del Grupo</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>🌐 Idioma: <b>{language}</b>\n" +
    "🌿 Periódicos: <b>{periodic}</b> ({interval}h)\n" +
    "💬 Actividad: <b>{activity}</b> ({rate})\n" +
    "⏱️ Duración: <b>{timeout}m</b>\n" +
    "🎁 Premio torneo: <b>{rewardTier}</b>\n" +
    "🏅 Premios combate: <b>{battleRewards}</b>\n" +
    "🏟️ Torneos: <b>{tournaments}</b> ({defaultFormat})\n" +
    "⚔️ Combates: <b>{battles}</b>\n" +
    "📣 Anuncios: <b>{announce}</b>\n" +
    "🔄 Intercambios: <b>{trades}</b>\n" +
    "✨ Costo Shiny: <b>{shinyCap}</b>\n" +
    "🧬 Costo Evolución: <b>{evolveCap}</b></blockquote>\n\n" +
    "<i>Selecciona una pestaña abajo para personalizar este grupo:</i>",

  "settings.tabLang":
    "🌐 <b>Idioma del Grupo</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Actual: <b>{language}</b></blockquote>\n\n" +
    "• <b>Automático:</b> Cada miembro recibe respuestas en el idioma de su Telegram.\n" +
    "• <b>English / Español:</b> Todos los mensajes del bot en este grupo usan el idioma elegido. Los mensajes privados (DM) siguen el idioma personal de cada entrenador.",

  "settings.tabSpawns":
    "🌿 <b>Apariciones Salvajes</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Spawns periódicos: <b>{periodic}</b>\n" +
    "Intervalo: <b>cada {interval}h</b> <i>(mín. 3h)</i>\n" +
    "Spawns por mensajes: <b>{activity}</b>\n" +
    "Ritmo: <b>{rate}</b>\n" +
    "Tiempo de huida: <b>{timeout} min</b></blockquote>\n\n" +
    "<i>Activa spawns o abre Tiempos abajo:</i>",

  "settings.tabSpawnTiming":
    "⏱️ <b>Tiempos de Aparición</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Intervalo periódico: <b>cada {interval}h</b> <i>(mín. 3h)</i>\n" +
    "Tiempo de huida: <b>{timeout} min</b></blockquote>\n\n" +
    "<i>Elige el intervalo periódico o el tiempo de huida:</i>",

  "settings.tabRewards":
    "🎁 <b>Recompensas del Grupo</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Premio de torneo: <b>{rewardTier}</b>\n" +
    "Premios en Arena: <b>{battleRewards}</b></blockquote>\n\n" +
    "• <i>Sin premio:</i> Solo título y prestigio\n" +
    "• <i>Estándar:</i> 4p <code>5🔴 2🔵 1🟡</code> / 8p <code>10🔴 4🔵 2🟡</code>\n" +
    "• <i>Generoso:</i> 4p <code>8🔴 3🔵 2🟡</code> / 8p <code>15🔴 6🔵 3🟡</code> <i>(tope 24h)</i>",

  "settings.tabGameplay":
    "⚔️ <b>Reglas y Módulos</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>Torneos (<code>/torneo</code>): <b>{tournaments}</b>\n" +
    "Formato por defecto: <b>{defaultFormat}</b>\n" +
    "Combates Arena (<code>/batalla</code>): <b>{battles}</b>\n" +
    "Anunciar resultados: <b>{announce}</b>\n" +
    "Intercambios (<code>/intercambiar</code>): <b>{trades}</b>\n" +
    "Costo Shiny: <b>{shinyCap}</b> | Evolución: <b>{evolveCap}</b></blockquote>\n\n" +
    "<i>Activa módulos o abre Costos de Mejora abajo:</i>",

  "settings.tabCosts":
    "✨ <b>Costos de Mejora</b>\n" +
    "<i>{groupTitle}</i>\n\n" +
    "<blockquote>✨ Costo Shiny (<code>/brillante</code>): <b>{shinyCap}</b> capturas\n" +
    "🧬 Costo Evolución (<code>/evolucionar</code>): <b>{evolveCap}</b> capturas</blockquote>\n\n" +
    "<i>Elige las capturas/caramelos necesarios en este grupo:</i>",

  "settings.resetConfirm":
    "🔄 <b>¿Restablecer configuración del grupo?</b>\n\n" +
    "Esto restaurará <b>{groupTitle}</b> a los valores por defecto (idioma automático, spawns cada 6h, premios estándar y todos los módulos activados).",

  // Buttons
  "settings.btnTabLang": "🌐 Idioma",
  "settings.btnTabSpawns": "🌿 Spawns",
  "settings.btnTabSpawnTiming": "⏱️ Tiempos",
  "settings.btnTabRewards": "🎁 Recompensas",
  "settings.btnTabGameplay": "⚔️ Reglas",
  "settings.btnTabCosts": "✨ Costos",
  "settings.btnReset": "🔄 Restablecer",
  "settings.btnClose": "❌ Cerrar",
  "settings.btnBack": "⬅️ Volver",
  "settings.btnConfirmReset": "✅ Confirmar",
  "settings.btnCancel": "❌ Cancelar",
  "settings.btnPeriodic": "Periódicos: {state}",
  "settings.btnActivity": "Actividad: {state}",
  "settings.btnRateNormal": "Normal",
  "settings.btnRateRelaxed": "Moderado",
  "settings.btnRateQuiet": "Tranquilo",
  "settings.btnRewardOff": "Sin premio",
  "settings.btnRewardStandard": "Estándar",
  "settings.btnRewardGenerous": "Generoso",
  "settings.btnBattleRewards": "Premios combate: {state}",
  "settings.btnTournaments": "Torneos: {state}",
  "settings.btnDefaultFormat": "Formato: {format}",
  "settings.btnBattles": "Combates: {state}",
  "settings.btnAnnounce": "Anuncios: {state}",
  "settings.btnTrades": "Intercambios: {state}",
};
