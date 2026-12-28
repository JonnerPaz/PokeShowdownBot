export const EN_CORE_MESSAGES = {
  // Common
  "common.genericError": "There was an error during request. Please report it",
  "common.notRegistered": "You are not registered! Use /register to get started.",
  "common.notRegisteredShort": "You are not registered!",
  "common.cancel": "Cancel",
  "common.yes": "Yes",
  "common.no": "No",
  "common.close": "Close",
  "common.none": "None",
  "common.later": "later",
  "common.rateLimitedCommand":
    "⏳ Slow down! You're sending commands too fast. Try again in {seconds}s.",
  "common.rateLimitedCallback": "⏳ Too fast! Please wait {seconds}s before tapping again.",

  // System (/help)
  "system.helpHeader": "📖 <b>Commands for @{botUsername}</b>\n",
  "system.englishCommands": "🇬🇧 <b>English Commands</b>",
  "system.spanishCommands": "🇪🇸 <b>Spanish Commands</b>",
  "system.adminNote": "\n🛡️ <i>Admin commands (private): /adminhelp (/ayuda_admin)</i>\n",
  "system.helpFooter":
    "\n🚀 <i>New here? Send /start</i>\n" +
    "💖 <i>Enjoying PokeBotShowdown? Support hosting with /donate (/donar).</i>",

  // Auth (/start, /register, /delete_account)
  "auth.startAvailableCommands": "Available commands for @{botUsername}:",
  "auth.startWelcomeLegacy":
    "Welcome to PokeBotShowdown. This is a bot for pokemon battle and trade. For more information, type /help",
  "auth.usernameRequired":
    "To use this bot, you need to have a Telegram username. Please set one in your Telegram settings and try again.",
  "auth.alreadyRegistered": "You are already registered!",
  "auth.welcomeSelectStarter": "Welcome to ShowdownBot!. Please select your starter!",
  "auth.selectOneFollowing": "Please select one of the following:",
  "auth.starterFallback": "Starter {index}",
  "auth.registrationCancelled": "Registration cancelled!",
  "auth.registrationComplete":
    "You're now registered as @{username}! You received 10 🔴 Pokéballs and 2 🔵 Great Balls to begin your journey. Check your /bag or claim /daily rewards!",
  "auth.deleteConfirmPrompt": "Are you sure you want to delete your account?",
  "auth.deleteCancelled": "Account was not deleted",
  "auth.deleteComplete": "Your account was deleted",
} as const;

export type CoreMessageKey = keyof typeof EN_CORE_MESSAGES;

export const ES_CORE_MESSAGES: Record<CoreMessageKey, string> = {
  // Common
  "common.genericError": "Hubo un error al procesar tu solicitud. Por favor, repórtalo.",
  "common.notRegistered": "¡No estás registrado! Usa /registrarse para comenzar.",
  "common.notRegisteredShort": "¡No estás registrado!",
  "common.cancel": "Cancelar",
  "common.yes": "Sí",
  "common.no": "No",
  "common.close": "Cerrar",
  "common.none": "Ninguno",
  "common.later": "más tarde",
  "common.rateLimitedCommand":
    "⏳ ¡Más despacio! Estás enviando comandos muy rápido. Inténtalo de nuevo en {seconds}s.",
  "common.rateLimitedCallback": "⏳ ¡Demasiado rápido! Espera {seconds}s antes de tocar de nuevo.",

  // System (/help)
  "system.helpHeader": "📖 <b>Comandos de @{botUsername}</b>\n",
  "system.englishCommands": "🇬🇧 <b>Comandos en inglés</b>",
  "system.spanishCommands": "🇪🇸 <b>Comandos en español</b>",
  "system.adminNote": "\n🛡️ <i>Comandos de admin (privado): /ayuda_admin (/adminhelp)</i>\n",
  "system.helpFooter":
    "\n🚀 <i>¿Nuevo aquí? Escribe /comenzar</i>\n" +
    "💖 <i>¿Disfrutas PokeBotShowdown? Apoya los servidores con /donar (/donate).</i>",

  // Auth (/start, /register, /delete_account)
  "auth.startAvailableCommands": "Comandos disponibles de @{botUsername}:",
  "auth.startWelcomeLegacy":
    "Bienvenido a PokeBotShowdown. Este es un bot para combatir e intercambiar Pokémon. Para más información, escribe /ayuda",
  "auth.usernameRequired":
    "Para usar este bot necesitas tener un nombre de usuario (@username) en Telegram. Configúralo en los ajustes de Telegram e inténtalo de nuevo.",
  "auth.alreadyRegistered": "¡Ya estás registrado!",
  "auth.welcomeSelectStarter": "¡Bienvenido a ShowdownBot! Por favor, elige tu Pokémon inicial.",
  "auth.selectOneFollowing": "Por favor, selecciona uno de los siguientes:",
  "auth.starterFallback": "Inicial {index}",
  "auth.registrationCancelled": "¡Registro cancelado!",
  "auth.registrationComplete":
    "¡Ahora estás registrado como @{username}! Recibiste 10 🔴 Pokéballs y 2 🔵 Great Balls para empezar tu aventura. Revisa tu /mochila o reclama recompensas con /diario.",
  "auth.deleteConfirmPrompt": "¿Seguro que quieres eliminar tu cuenta?",
  "auth.deleteCancelled": "La cuenta no fue eliminada.",
  "auth.deleteComplete": "Tu cuenta fue eliminada.",
};
