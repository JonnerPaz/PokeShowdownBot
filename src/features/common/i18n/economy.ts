export const EN_ECONOMY_MESSAGES = {
  // Inventory (/bag, /daily, /shop)
  "inventory.dailyReady": "Ready to claim! (/daily)",
  "inventory.dailyClaimedCooldown": "Claimed (next in {remaining})",
  "inventory.bagMessage":
    "🎒 <b>Trainer's Bag</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>🔴 Pokéball: <b>{pokeballs}</b>\n" +
    "🔵 Great Ball: <b>{greatballs}</b>\n" +
    "🟡 Ultra Ball: <b>{ultraballs}</b>\n" +
    "🟣 Master Ball: <b>{masterballs}</b>\n\n" +
    "🍬 Rare Candy: <b>{rareCandies}</b>\n" +
    "🌿 Incense: <b>{incenses}</b></blockquote>\n\n" +
    "🎁 <b>Daily:</b> {dailyStatus}\n" +
    "🔥 <b>Streak:</b> {streak} day(s)",
  "inventory.dailyInFlight": "⏳ Your daily reward claim is already being processed.",
  "inventory.dailyCooldownAlert": "⏳ Next daily claim in {remaining}.",
  "inventory.dailyAlreadyClaimedAlert": "⏳ You've already claimed your daily bonus today!",
  "inventory.dailyAlreadyClaimedMsg":
    "⏳ You've already claimed your daily bonus today! Next claim available in {remaining}.",
  "inventory.dailyClaimedAlert": "🎁 Daily reward claimed!",
  "inventory.dailyUltraBonus": "+{count} 🟡 Ultra Ball(s) (Streak Bonus!)",
  "inventory.dailyMasterBonus": "+{count} 🟣 Master Ball! (Milestone Reward!)",
  "inventory.dailyClaimedMessage":
    "🎁 <b>Daily Reward Claimed!</b>\n" +
    "🔥 <b>Streak:</b> {streak} day(s)\n\n" +
    "<blockquote>+{pokeballs} 🔴 Pokéballs\n" +
    "+{greatballs} 🔵 Great Balls{bonusText}</blockquote>\n\n" +
    "<i>Come back tomorrow to keep your streak going!</i>",
  "inventory.shopUnknownItemArg":
    "Unknown shop item. Available items: great, ultra, master, candy, incense. Use /shop to view prices.",
  "inventory.shopQtyNotNumber": "Quantity must be a positive whole number (1–{max}).",
  "inventory.shopQtyOutOfRange": "Quantity must be between 1 and {max}.",
  "inventory.shopCanBuy": "<i>(max {count})</i>",
  "inventory.shopNeedBalls": "<i>(need {amount} {emoji})</i>",
  "inventory.shopTabBalls": "🔴 Pokéballs",
  "inventory.shopTabItems": "🎒 Items",
  "inventory.shopSectionBalls": "💱 <b>Pokéballs</b>",
  "inventory.shopSectionItems": "🎒 <b>Items</b>",
  "inventory.shopMessage":
    "🏪 <b>Poké Mart</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>🔴 <b>{pokeballs}</b>   🔵 <b>{greatballs}</b>   🟡 <b>{ultraballs}</b>   🟣 <b>{masterballs}</b>\n" +
    "🍬 <b>{rareCandies}</b>   🌿 <b>{incenses}</b></blockquote>\n\n" +
    "{catalogLines}" +
    "{statusBlock}\n" +
    "<i>Higher-tier balls (🔵=5🔴, 🟡=25🔴) can pay for items.</i>\n" +
    "💡 <code>/shop &lt;item&gt; [qty]</code>",
  "inventory.shopReceipt":
    "✅ <b>Purchase Complete!</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>Exchanged <b>{paymentText} → {rewardAmount} {rewardEmoji} {itemLabel}</b>\n\n" +
    "🔴 <b>{pokeballs}</b>   🔵 <b>{greatballs}</b>   🟡 <b>{ultraballs}</b>   🟣 <b>{masterballs}</b>\n" +
    "🍬 <b>{rareCandies}</b>   🌿 <b>{incenses}</b></blockquote>",
  "inventory.shopChangeSuffix": " (change: {change})",
  "inventory.shopCloseBtn": "❌ Close",
  "inventory.bagBtnUseCandy": "🍬 Use Rare Candy ({count})",
  "inventory.bagBtnUseIncense": "🌿 Use Incense ({count})",
  "inventory.useUsage":
    "🎒 <b>Use Items</b>\n\n" +
    "<blockquote><code>/use candy &lt;pokemon&gt;</code> — +1 catch &amp; level boost\n" +
    "<code>/use incense</code> — Attract a wild Pokémon in a group</blockquote>",
  "inventory.useNotYoursAlert": "This item menu belongs to another trainer!",
  "inventory.useNoCandy": "❌ You don't have any 🍬 Rare Candies! Buy some in /shop.",
  "inventory.useNoIncense": "❌ You don't have any 🌿 Incenses! Buy some in /shop.",
  "inventory.useIncenseGroupOnly": "🌿 Incenses can only be used inside a Telegram group chat!",
  "inventory.useIncenseActiveEncounter":
    "⚠️ There is already a wild Pokémon active in this group! Catch or wait for it first.",
  "inventory.useIncenseCooldown":
    "⏳ Incense is on cooldown in this group! Try again in <b>{remaining}</b>.",
  "inventory.useIncenseSuccess": "🌿 You lit an Incense! A wild Pokémon is approaching...",
  "inventory.useCandyNoPokemon": "You don't own any Pokémon yet!",
  "inventory.useCandyPickPrompt":
    "🍬 <b>Use Rare Candy</b> ({count} left)\nSelect a Pokémon to grant +1 catch (<code>timesCaught</code>) and boost its level:",
  "inventory.useCandyNotFound":
    '❌ You don\'t own any Pokémon named "{query}". Check /pokemons or /box.',
  "inventory.useCandySuccess":
    "🍬 <b>{name}</b> ate a Rare Candy!\n" +
    "📈 <b>Lv. {level}</b> ({timesCaught}x catches){evolveNote}",
  "inventory.useCandyEvolveNote": "\n🧬 Ready to evolve with /evolve or turn shiny with /shiny!",
  "inventory.useCandyCancelBtn": "❌ Cancel",
  "inventory.useCandyCancelled": "🍬 Rare Candy use cancelled.",
  "inventory.shopNotEnoughCmd":
    "❌ Not enough {emoji} {name}s! You need {costAmount}, but you have {current}.",
  "inventory.shopNotEnoughEquivCmd":
    "❌ Not enough Pokéball value! You need {costAmount} 🔴 equiv., but you have {current} 🔴 equiv. (🔵=5🔴, 🟡=25🔴).",
  "inventory.shopNotYoursAlert":
    "This shop menu belongs to another trainer! Use /shop to open your own.",
  "inventory.shopUnknownItemAlert": "Unknown shop item.",
  "inventory.shopInvalidQtyAlert": "Invalid quantity.",
  "inventory.shopNotEnoughAlert": "Not enough {name}s! You need {costAmount} {emoji}.",
  "inventory.shopNotEnoughEquivAlert":
    "Not enough Pokéball value! Need {costAmount} 🔴 equiv. (have {current}).",
  "inventory.shopPurchasedAlert": "Purchased {rewardAmount} {itemName}!",
  "inventory.shopExchangedStatus":
    "✅ Exchanged <b>{paymentText} → {rewardAmount} {rewardEmoji} {itemLabel}</b>!",
  "inventory.shopClosedAlert": "Shop closed.",
  "inventory.shopClosedMsg": "🏪 <b>Poké Mart closed.</b>",

  // Profile (/profile, /leaderboard, /buddy)
  "profile.rankChampion": "👑 Champion",
  "profile.rankMaster": "⭐ Pokémon Master",
  "profile.rankAce": "🥇 Ace Trainer",
  "profile.rankGym": "🥈 Gym Challenger",
  "profile.rankRookie": "🥉 Rookie Trainer",
  "profile.noBuddySection": "<i>No buddy assigned. Set one with /buddy &lt;name&gt;</i>",
  "profile.buddySection":
    "⭐ <b>Buddy:</b> {buddyName}{shinyMarker}\nLv. {level} ({timesCaught}x caught)",
  "profile.card":
    "🪪 <b>Trainer Card</b> — @{username}\n" +
    "{title}\n\n" +
    "<blockquote>⚔️ <b>Battles:</b> {totalBattles}\n" +
    "🏆 <b>Record:</b> {wins}W - {losses}L ({winRate}%)\n" +
    "🎒 <b>Collection:</b> {owned}/{max} ({unique} unique)\n" +
    "✨ <b>Shinies:</b> {shinies}</blockquote>\n\n" +
    "{buddySection}",
  "profile.leaderboardGroupOnly":
    "🏆 The battle leaderboard is <b>per group</b>! Run <code>/leaderboard</code> inside a Telegram group chat to see that group's Top 10.",
  "profile.leaderboardEmpty":
    "🏆 <b>Battle Leaderboard</b>\n<i>{groupTitle}</i>\n\n" +
    "No battles recorded in this group yet! Challenge a friend with /battle to claim #1.",
  "profile.leaderboardLine":
    "{rankLabel} <b>@{username}</b> — {wins}W/{losses}L ({winRate}%){buddyStr}",
  "profile.leaderboardFooter": "\n\n📍 <b>Your Position:</b> #{rank} (@{username})",
  "profile.leaderboard":
    "🏆 <b>Battle Leaderboard</b>\n<i>{groupTitle}</i>\n\n" +
    "<blockquote>{lines}</blockquote>{footer}",
  "profile.buddyPromptEmpty":
    "Please provide the name or nickname of the Pokémon you want as buddy!",
  "profile.buddyNotFound": 'You don\'t own any Pokémon named "{query}". Check your /pokemons bag!',
  "profile.buddyCurrent":
    "⭐ <b>Current buddy:</b> {buddyInfo}\n\nTo set or change your buddy, use:\n<code>/buddy &lt;pokemon_name&gt;</code>",
  "profile.buddySetSuccess":
    "⭐ Great choice! You set <b>{displayName}</b>{shinyStr} as your buddy Pokémon!",

  // Pokedex (/pokedex)
  "pokedex.askPrompt": "Which Pokemon do you want to look up? Send its name or Pokédex number:",
  "pokedex.cancelled": "Pokédex search cancelled.",
  "pokedex.notFound":
    '❌ Could not find Pokédex data for "{target}". Check the spelling and try again!',
  "pokedex.ownedStatus": "✅ In your bag (Caught: {timesCaught}x{shinyTag})",
  "pokedex.shinyTag": " ✨Shiny",
  "pokedex.notOwnedStatus": "⚪ Not yet in your collection",
  "pokedex.entryTitle": "📖 <b>Pokédex #{id}</b>",
  "pokedex.typeLabel": "<b>Type:</b> {types}",
  "pokedex.heightWeightLabel": "<b>Size:</b> {height}m | {weight}kg",
  "pokedex.abilityLabel": "<b>Ability:</b> {ability}",
  "pokedex.statusLabel": "<b>Status:</b> {status}",
  "pokedex.baseStatsHeader": "📊 <b>Base Stats</b>",
  "pokedex.statHp": "HP",
  "pokedex.statAttack": "Attack",
  "pokedex.statDefense": "Defense",
  "pokedex.statSpAtk": "Sp.Atk",
  "pokedex.statSpDef": "Sp.Def",
  "pokedex.statSpeed": "Speed",
  "pokedex.totalLabel": "<b>Total:</b> {total}",

  // Inline (@bot queries)
  "inline.noFlavorText": "No Pokédex description available.",
  "inline.pokedexCard":
    "📖 <b>Pokédex #{id}: {titleName}</b>\n\n" +
    "<blockquote>🏷️ <b>Type:</b> {types}\n" +
    "🛡️ <b>Ability:</b> {ability}\n" +
    "📏 <b>Size:</b> {height} m | {weight} kg</blockquote>\n\n" +
    "📊 <b>Base Stats</b>\n" +
    "<blockquote>HP <code>{hp}</code>  Atk <code>{atk}</code>  Def <code>{def}</code>\n" +
    "SpA <code>{spa}</code>  SpD <code>{spd}</code>  Spe <code>{spe}</code></blockquote>\n\n" +
    "<blockquote expandable><i>{flavorText}</i></blockquote>\n\n" +
    "🎮 <i>Play on @PokeShowdownBot</i>",
  "inline.winRateNone": "N/A (0 battles)",
  "inline.buddyCard":
    "⭐ <b>{username}'s Companion Buddy</b>\n\n" +
    "<blockquote>🐾 <b>{displayName}</b>{shinyBadge} (Lv. {level})\n" +
    "🏷️ <b>Type:</b> {types}\n" +
    "🛡️ <b>Ability:</b> {ability}\n" +
    "🎯 <b>Caught:</b> {timesCaught}x</blockquote>\n\n" +
    "⚔️ <b>Battle Record</b>\n" +
    "<blockquote>🏆 <code>{wins}</code>W  ❌ <code>{losses}</code>L  📈 <code>{winRate}</code></blockquote>\n\n" +
    "🎮 <i>Play on @PokeShowdownBot</i>",
  "inline.teamEmpty": "🎒 <b>{username}'s Party</b>\n\n<i>No Pokémon caught yet!</i>",
  "inline.teamNoActive":
    "🎒 <b>{username}'s Party</b>\n\n<i>No active Pokémon in battle party!</i>",
  "inline.teamCard":
    "🎒 <b>{username}'s Active Party</b> ({owned} owned)\n\n" +
    "<blockquote>{lines}</blockquote>\n\n" +
    "🎮 <i>Play on @PokeShowdownBot</i>",
  "inline.unregisteredTitle": "⚠️ You are not registered yet!",
  "inline.unregisteredDesc": "Start your adventure with @PokeShowdownBot first.",
  "inline.unregisteredText":
    "Please open @PokeShowdownBot and use /register to choose your starter Pokémon!",
  "inline.noBuddyTitle": "⭐ No Companion Buddy Selected",
  "inline.noBuddyDesc": "Use /buddy inside the bot to set your active companion.",
  "inline.noBuddyText":
    "You don't have an active companion buddy yet! Use /buddy in chat to pick your favorite Pokémon.",
  "inline.buddyResultDesc": "{username}'s active companion buddy",
  "inline.teamResultTitle": "🎒 {username}'s Pokémon Party",
  "inline.teamResultDesc": "View full roster ({owned} Pokémon owned)",
  "inline.pokedexResultDesc": "{types} | Ability: {ability}",
  "inline.notFoundTitle": '🔍 No Pokémon found for "{query}"',
  "inline.notFoundDesc": "Try searching by exact name (e.g. 'pikachu') or national ID (e.g. '25').",
  "inline.notFoundText":
    'Could not find a Pokémon matching "<b>{escapedQuery}</b>".\nTry searching for names like <code>pikachu</code>, <code>charizard</code>, or ID numbers like <code>25</code>.',
  "inline.quickBuddyTitle": "⭐ Share Companion: {name}",
  "inline.quickBuddyDesc": "Lv. {level} — Tap to share into chat",
  "inline.quickTeamTitle": "🎒 Share Party ({owned} Pokémon)",
  "inline.quickTeamDesc": "Tap to share your Pokémon roster in this chat",
  "inline.guideTitle": "🔍 Search Any Pokémon in Pokédex",
  "inline.guideDesc": "Type '@PokeShowdownBot <name>' (e.g. @PokeShowdownBot pikachu)",
  "inline.guideText":
    "💡 <b>How to use Pokédex Inline Search</b>\n\n" +
    "Type <code>@PokeShowdownBot &lt;name&gt;</code> in any chat to preview and share stats!\n\n" +
    "<blockquote><code>@PokeShowdownBot pikachu</code>\n" +
    "<code>@PokeShowdownBot charizard</code>\n" +
    "<code>@PokeShowdownBot buddy</code></blockquote>",
} as const;

export type EconomyMessageKey = keyof typeof EN_ECONOMY_MESSAGES;

export const ES_ECONOMY_MESSAGES: Record<EconomyMessageKey, string> = {
  // Inventory (/bag, /daily, /shop)
  "inventory.dailyReady": "¡Lista para reclamar! (/diario)",
  "inventory.dailyClaimedCooldown": "Reclamada (siguiente en {remaining})",
  "inventory.bagMessage":
    "🎒 <b>Mochila de Entrenador</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>🔴 Pokéball: <b>{pokeballs}</b>\n" +
    "🔵 Great Ball: <b>{greatballs}</b>\n" +
    "🟡 Ultra Ball: <b>{ultraballs}</b>\n" +
    "🟣 Master Ball: <b>{masterballs}</b>\n\n" +
    "🍬 Caramelo Raro: <b>{rareCandies}</b>\n" +
    "🌿 Incienso: <b>{incenses}</b></blockquote>\n\n" +
    "🎁 <b>Diario:</b> {dailyStatus}\n" +
    "🔥 <b>Racha:</b> {streak} día(s)",
  "inventory.dailyInFlight": "⏳ Tu recompensa diaria ya se está procesando.",
  "inventory.dailyCooldownAlert": "⏳ Próxima recompensa diaria en {remaining}.",
  "inventory.dailyAlreadyClaimedAlert": "⏳ ¡Ya reclamaste tu bono diario hoy!",
  "inventory.dailyAlreadyClaimedMsg":
    "⏳ ¡Ya reclamaste tu bono diario hoy! Próximo reclamo disponible en {remaining}.",
  "inventory.dailyClaimedAlert": "🎁 ¡Recompensa diaria reclamada!",
  "inventory.dailyUltraBonus": "+{count} 🟡 Ultra Ball(s) (¡Bono de racha!)",
  "inventory.dailyMasterBonus": "+{count} 🟣 Master Ball! (¡Recompensa de hito!)",
  "inventory.dailyClaimedMessage":
    "🎁 <b>¡Recompensa diaria reclamada!</b>\n" +
    "🔥 <b>Racha:</b> {streak} día(s)\n\n" +
    "<blockquote>+{pokeballs} 🔴 Pokéballs\n" +
    "+{greatballs} 🔵 Great Balls{bonusText}</blockquote>\n\n" +
    "<i>¡Vuelve mañana para mantener tu racha!</i>",
  "inventory.shopUnknownItemArg":
    "Artículo desconocido. Disponibles: great, ultra, master, candy, incense. Usa /tienda para ver precios.",
  "inventory.shopQtyNotNumber": "La cantidad debe ser un número entero positivo (1–{max}).",
  "inventory.shopQtyOutOfRange": "La cantidad debe estar entre 1 y {max}.",
  "inventory.shopCanBuy": "<i>(máx. {count})</i>",
  "inventory.shopNeedBalls": "<i>(necesitas {amount} {emoji})</i>",
  "inventory.shopTabBalls": "🔴 Pokéballs",
  "inventory.shopTabItems": "🎒 Objetos",
  "inventory.shopSectionBalls": "💱 <b>Pokéballs</b>",
  "inventory.shopSectionItems": "🎒 <b>Objetos</b>",
  "inventory.shopMessage":
    "🏪 <b>Tienda Poké</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>🔴 <b>{pokeballs}</b>   🔵 <b>{greatballs}</b>   🟡 <b>{ultraballs}</b>   🟣 <b>{masterballs}</b>\n" +
    "🍬 <b>{rareCandies}</b>   🌿 <b>{incenses}</b></blockquote>\n\n" +
    "{catalogLines}" +
    "{statusBlock}\n" +
    "<i>Las balls superiores (🔵=5🔴, 🟡=25🔴) sirven para pagar objetos.</i>\n" +
    "💡 <code>/tienda &lt;item&gt; [cant]</code>",
  "inventory.shopReceipt":
    "✅ <b>¡Compra completada!</b>\n" +
    "<i>@{username}</i>\n\n" +
    "<blockquote>Canjeaste <b>{paymentText} → {rewardAmount} {rewardEmoji} {itemLabel}</b>\n\n" +
    "🔴 <b>{pokeballs}</b>   🔵 <b>{greatballs}</b>   🟡 <b>{ultraballs}</b>   🟣 <b>{masterballs}</b>\n" +
    "🍬 <b>{rareCandies}</b>   🌿 <b>{incenses}</b></blockquote>",
  "inventory.shopChangeSuffix": " (cambio: {change})",
  "inventory.shopCloseBtn": "❌ Cerrar",
  "inventory.bagBtnUseCandy": "🍬 Usar Caramelo Raro ({count})",
  "inventory.bagBtnUseIncense": "🌿 Usar Incienso ({count})",
  "inventory.useUsage":
    "🎒 <b>Usar Objetos</b>\n\n" +
    "<blockquote><code>/usar caramelo &lt;pokemon&gt;</code> — +1 captura y nivel\n" +
    "<code>/usar incienso</code> — Atrae un Pokémon salvaje en un grupo</blockquote>",
  "inventory.useNotYoursAlert": "¡Este menú de objetos pertenece a otro entrenador!",
  "inventory.useNoCandy": "❌ ¡No tienes 🍬 Caramelos Raros! Cómpralos en /tienda.",
  "inventory.useNoIncense": "❌ ¡No tienes 🌿 Inciensos! Cómpralos en /tienda.",
  "inventory.useIncenseGroupOnly":
    "🌿 ¡El Incienso solo se puede usar dentro de un chat grupal de Telegram!",
  "inventory.useIncenseActiveEncounter":
    "⚠️ ¡Ya hay un Pokémon salvaje activo en este grupo! Atrápalo o espera primero.",
  "inventory.useIncenseCooldown":
    "⏳ ¡El Incienso está en enfriamiento en este grupo! Inténtalo de nuevo en <b>{remaining}</b>.",
  "inventory.useIncenseSuccess": "🌿 ¡Encendiste un Incienso! Un Pokémon salvaje se acerca...",
  "inventory.useCandyNoPokemon": "¡Todavía no tienes ningún Pokémon!",
  "inventory.useCandyPickPrompt":
    "🍬 <b>Usar Caramelo Raro</b> ({count} disponibles)\nElige un Pokémon para darle +1 captura (<code>timesCaught</code>) y subir su nivel:",
  "inventory.useCandyNotFound":
    '❌ No tienes ningún Pokémon llamado "{query}". Revisa /pokemons o /caja.',
  "inventory.useCandySuccess":
    "🍬 ¡<b>{name}</b> comió un Caramelo Raro!\n" +
    "📈 <b>Nv. {level}</b> ({timesCaught}x capturas){evolveNote}",
  "inventory.useCandyEvolveNote":
    "\n🧬 ¡Listo para evolucionar con /evolucionar o hacerlo shiny con /brillante!",
  "inventory.useCandyCancelBtn": "❌ Cancelar",
  "inventory.useCandyCancelled": "🍬 Uso de Caramelo Raro cancelado.",
  "inventory.shopNotEnoughCmd":
    "❌ ¡No tienes suficientes {emoji} {name}s! Necesitas {costAmount}, pero tienes {current}.",
  "inventory.shopNotEnoughEquivCmd":
    "❌ ¡No tienes suficiente saldo equivalente! Necesitas {costAmount} 🔴 equiv., pero tienes {current} 🔴 equiv. (🔵=5🔴, 🟡=25🔴).",
  "inventory.shopNotYoursAlert":
    "¡Este menú de tienda pertenece a otro entrenador! Usa /tienda para abrir el tuyo.",
  "inventory.shopUnknownItemAlert": "Artículo de tienda desconocido.",
  "inventory.shopInvalidQtyAlert": "Cantidad inválida.",
  "inventory.shopNotEnoughAlert": "¡No tienes suficientes {name}s! Necesitas {costAmount} {emoji}.",
  "inventory.shopNotEnoughEquivAlert":
    "¡Saldo equivalente insuficiente! Necesitas {costAmount} 🔴 equiv. (tienes {current}).",
  "inventory.shopPurchasedAlert": "¡Compraste {rewardAmount} {itemName}!",
  "inventory.shopExchangedStatus":
    "✅ ¡Canjeaste <b>{paymentText} → {rewardAmount} {rewardEmoji} {itemLabel}</b>!",
  "inventory.shopClosedAlert": "Tienda cerrada.",
  "inventory.shopClosedMsg": "🏪 <b>Tienda Poké cerrada.</b>",

  // Profile (/profile, /leaderboard, /buddy)
  "profile.rankChampion": "👑 Campeón",
  "profile.rankMaster": "⭐ Maestro Pokémon",
  "profile.rankAce": "🥇 Entrenador Guay",
  "profile.rankGym": "🥈 Retador de Gimnasio",
  "profile.rankRookie": "🥉 Entrenador Novato",
  "profile.noBuddySection":
    "<i>Sin compañero asignado. Asigna uno con /companero &lt;nombre&gt;</i>",
  "profile.buddySection":
    "⭐ <b>Compañero:</b> {buddyName}{shinyMarker}\nNv. {level} ({timesCaught}x capturado)",
  "profile.card":
    "🪪 <b>Tarjeta de Entrenador</b> — @{username}\n" +
    "{title}\n\n" +
    "<blockquote>⚔️ <b>Combates:</b> {totalBattles}\n" +
    "🏆 <b>Récord:</b> {wins}V - {losses}D ({winRate}%)\n" +
    "🎒 <b>Colección:</b> {owned}/{max} ({unique} únicos)\n" +
    "✨ <b>Shinies:</b> {shinies}</blockquote>\n\n" +
    "{buddySection}",
  "profile.leaderboardGroupOnly":
    "🏆 ¡La tabla de clasificación es <b>por grupo</b>! Ejecuta <code>/ranking</code> dentro de un grupo de Telegram para ver el Top 10 de ese grupo.",
  "profile.leaderboardEmpty":
    "🏆 <b>Clasificación</b>\n<i>{groupTitle}</i>\n\n" +
    "¡Aún no hay combates registrados en este grupo! Reta a un amigo con /batalla para tomar el puesto #1.",
  "profile.leaderboardLine":
    "{rankLabel} <b>@{username}</b> — {wins}V/{losses}D ({winRate}%){buddyStr}",
  "profile.leaderboardFooter": "\n\n📍 <b>Tu posición:</b> #{rank} (@{username})",
  "profile.leaderboard":
    "🏆 <b>Clasificación</b>\n<i>{groupTitle}</i>\n\n" + "<blockquote>{lines}</blockquote>{footer}",
  "profile.buddyPromptEmpty":
    "¡Por favor indica el nombre o apodo del Pokémon que quieres como compañero!",
  "profile.buddyNotFound":
    'No tienes ningún Pokémon llamado "{query}". ¡Revisa tu equipo en /pokemons!',
  "profile.buddyCurrent":
    "⭐ <b>Compañero actual:</b> {buddyInfo}\n\nPara asignar o cambiar tu compañero, usa:\n<code>/companero &lt;nombre_pokemon&gt;</code>",
  "profile.buddySetSuccess":
    "⭐ ¡Gran elección! Has elegido a <b>{displayName}</b>{shinyStr} como tu Pokémon compañero.",

  // Pokedex (/pokedex)
  "pokedex.askPrompt": "¿Qué Pokémon quieres consultar? Envía su nombre o número de Pokédex:",
  "pokedex.cancelled": "Búsqueda en la Pokédex cancelada.",
  "pokedex.notFound":
    '❌ No se encontraron datos de Pokédex para "{target}". ¡Revisa el nombre e inténtalo de nuevo!',
  "pokedex.ownedStatus": "✅ En tu colección (Capturado: {timesCaught}x{shinyTag})",
  "pokedex.shinyTag": " ✨Shiny",
  "pokedex.notOwnedStatus": "⚪ Aún no está en tu colección",
  "pokedex.entryTitle": "📖 <b>Pokédex #{id}</b>",
  "pokedex.typeLabel": "<b>Tipo:</b> {types}",
  "pokedex.heightWeightLabel": "<b>Tamaño:</b> {height}m | {weight}kg",
  "pokedex.abilityLabel": "<b>Habilidad:</b> {ability}",
  "pokedex.statusLabel": "<b>Estado:</b> {status}",
  "pokedex.baseStatsHeader": "📊 <b>Estadísticas base</b>",
  "pokedex.statHp": "PS",
  "pokedex.statAttack": "Ataque",
  "pokedex.statDefense": "Defensa",
  "pokedex.statSpAtk": "At.Esp",
  "pokedex.statSpDef": "Def.Esp",
  "pokedex.statSpeed": "Veloc.",
  "pokedex.totalLabel": "<b>Total:</b> {total}",

  // Inline (@bot queries)
  "inline.noFlavorText": "No hay descripción de Pokédex disponible.",
  "inline.pokedexCard":
    "📖 <b>Pokédex #{id}: {titleName}</b>\n\n" +
    "<blockquote>🏷️ <b>Tipo:</b> {types}\n" +
    "🛡️ <b>Habilidad:</b> {ability}\n" +
    "📏 <b>Tamaño:</b> {height} m | {weight} kg</blockquote>\n\n" +
    "📊 <b>Estadísticas base</b>\n" +
    "<blockquote>PS <code>{hp}</code>  Atq <code>{atk}</code>  Def <code>{def}</code>\n" +
    "AtE <code>{spa}</code>  DfE <code>{spd}</code>  Vel <code>{spe}</code></blockquote>\n\n" +
    "<blockquote expandable><i>{flavorText}</i></blockquote>\n\n" +
    "🎮 <i>Juega en @PokeShowdownBot</i>",
  "inline.winRateNone": "N/D (0 combates)",
  "inline.buddyCard":
    "⭐ <b>Compañero de {username}</b>\n\n" +
    "<blockquote>🐾 <b>{displayName}</b>{shinyBadge} (Nv. {level})\n" +
    "🏷️ <b>Tipo:</b> {types}\n" +
    "🛡️ <b>Habilidad:</b> {ability}\n" +
    "🎯 <b>Capturado:</b> {timesCaught}x</blockquote>\n\n" +
    "⚔️ <b>Historial de Combates</b>\n" +
    "<blockquote>🏆 <code>{wins}</code>V  ❌ <code>{losses}</code>D  📈 <code>{winRate}</code></blockquote>\n\n" +
    "🎮 <i>Juega en @PokeShowdownBot</i>",
  "inline.teamEmpty": "🎒 <b>Equipo de {username}</b>\n\n<i>¡Aún no ha capturado Pokémon!</i>",
  "inline.teamNoActive":
    "🎒 <b>Equipo de {username}</b>\n\n<i>¡Sin Pokémon activos en el equipo de combate!</i>",
  "inline.teamCard":
    "🎒 <b>Equipo activo de {username}</b> ({owned} obtenidos)\n\n" +
    "<blockquote>{lines}</blockquote>\n\n" +
    "🎮 <i>Juega en @PokeShowdownBot</i>",
  "inline.unregisteredTitle": "⚠️ ¡Aún no estás registrado!",
  "inline.unregisteredDesc": "Comienza tu aventura con @PokeShowdownBot primero.",
  "inline.unregisteredText":
    "¡Abre @PokeShowdownBot y usa /registrarse para elegir tu Pokémon inicial!",
  "inline.noBuddyTitle": "⭐ Sin Pokémon compañero seleccionado",
  "inline.noBuddyDesc": "Usa /companero dentro del bot para elegir tu compañero activo.",
  "inline.noBuddyText":
    "¡Todavía no tienes un Pokémon compañero activo! Usa /companero en el chat para elegir tu favorito.",
  "inline.buddyResultDesc": "Compañero activo de {username}",
  "inline.teamResultTitle": "🎒 Equipo Pokémon de {username}",
  "inline.teamResultDesc": "Ver equipo completo ({owned} Pokémon obtenidos)",
  "inline.pokedexResultDesc": "{types} | Habilidad: {ability}",
  "inline.notFoundTitle": '🔍 No se encontró Pokémon para "{query}"',
  "inline.notFoundDesc":
    "Prueba buscando por nombre exacto (ej. 'pikachu') o ID nacional (ej. '25').",
  "inline.notFoundText":
    'No se encontró ningún Pokémon para "<b>{escapedQuery}</b>".\nPrueba buscando nombres como <code>pikachu</code>, <code>charizard</code>, o números de ID como <code>25</code>.',
  "inline.quickBuddyTitle": "⭐ Compartir compañero: {name}",
  "inline.quickBuddyDesc": "Nv. {level} — Toca para compartir en el chat",
  "inline.quickTeamTitle": "🎒 Compartir equipo ({owned} Pokémon)",
  "inline.quickTeamDesc": "Toca para compartir tu equipo Pokémon en este chat",
  "inline.guideTitle": "🔍 Buscar cualquier Pokémon en la Pokédex",
  "inline.guideDesc": "Escribe '@PokeShowdownBot <nombre>' (ej. @PokeShowdownBot pikachu)",
  "inline.guideText":
    "💡 <b>Cómo usar la Pokédex Inline</b>\n\n" +
    "Escribe <code>@PokeShowdownBot &lt;nombre&gt;</code> en cualquier chat para ver y compartir estadísticas.\n\n" +
    "<blockquote><code>@PokeShowdownBot pikachu</code>\n" +
    "<code>@PokeShowdownBot charizard</code>\n" +
    "<code>@PokeShowdownBot companero</code></blockquote>",
};
