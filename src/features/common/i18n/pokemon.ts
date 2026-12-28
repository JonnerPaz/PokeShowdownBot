export const EN_POKEMON_MESSAGES = {
  // Team Builder (/team)
  "team.nameTooLong": "Team name must be {max} characters or fewer.",
  "team.renameArrowUsage":
    "Usage: <code>/team rename &lt;old_name|#&gt; -&gt; &lt;new_name&gt;</code>",
  "team.renameUsage": "Usage: <code>/team rename &lt;old_name|#&gt; &lt;new_name&gt;</code>",
  "team.noAvailablePokemon": "<i>No available Pokémon</i>",
  "team.empty": "Empty",
  "team.emptySlot": "<i>Empty slot</i>",
  "team.activePartyTitle": "Active Party",
  "team.trainerFallback": "Trainer",
  "team.groupDmSent":
    "📩 {mention}, I sent the <b>Team Builder</b> to your private chat so you can edit your teams privately!",
  "team.groupDmFailed":
    "🔒 {mention}, I couldn't message you privately. Tap the button below to open our private chat and launch <code>/team</code>:",
  "team.btnOpenDm": "💬 Open Private Chat",
  "team.hubMessage":
    "⚔️ <b>Team Builder</b>\n" +
    "<i>@{username}</i>\n\n" +
    "🎒 <b>Active Party</b> ({partyCount}/{maxParty})\n" +
    "<blockquote>{partyLines}</blockquote>\n\n" +
    "📋 <b>Battle Teams</b> ({count}/{maxPresets})\n" +
    "<blockquote>{teamLines}</blockquote>\n" +
    "{statusBlock}" +
    "<i>Select a team to edit its Pokémon, or edit your Active Party:</i>",
  "team.editorEmptySelection": "<i>No Pokémon selected yet.</i>",
  "team.editorMessage":
    "🛠️ <b>Editing: {title}</b> ({selected}/{max})\n\n" +
    "<b>Selected Lineup</b> <i>(lead first)</i>\n" +
    "<blockquote>{selectedLines}</blockquote>\n\n" +
    "📦 <b>Collection</b> ({filterLabel}, Page {page}/{totalPages})\n" +
    "<i>Tap any Pokémon below to add or remove it:</i>{renameNotice}{statusBlock}",
  "team.renamePrompt":
    "✏️ <b>Send a message with the new name for this team</b> (max {max} chars), or tap any button to cancel.",
  "team.filterAll": "All",
  "team.filterParty": "Party",
  "team.filterBox": "Box",
  "team.filterShiny": "Shiny",
  "team.btnEditParty": "✏️ Edit Active Party ({count}/{max})",
  "team.btnUse": "⚡ Use",
  "team.btnNewTeam": "➕ New Team",
  "team.btnRename": "✏️ Rename",
  "team.btnClear": "🧹 Clear",
  "team.btnSave": "💾 Save",
  "team.btnBack": "⬅️ Back",
  "team.btnClose": "❌ Close",
  "team.notConfigured": "Team builder is not configured on this server.",
  "team.needOnePokemon": "Select at least 1 Pokémon before saving!",
  "team.maxReached": "🚫 You already have {max}/{max} Battle Teams. Edit or delete one first.",
  "team.savedStatus": "✅ Saved team <b>{name}</b> ({count} Pokémon)!",
  "team.partySavedStatus": "✅ Updated <b>Active Party</b> ({count} Pokémon)!",
  "team.notFound": "❌ Team not found. Use <code>/team</code> to view your saved teams.",
  "team.noneInCollection":
    "⚠️ None of the Pokémon in that team are still in your collection! Edit or delete it.",
  "team.loadedStatus": "⚡ Activated <b>{name}</b> as your Active Party ({count} Pokémon)!",
  "team.nameConflict": "🚫 You already have another team with that name.",
  "team.renamedStatus": "✏️ Renamed team to <b>{name}</b>!",
  "team.renameFailed": "❌ Failed to rename team.",
  "team.deletedStatus": "🗑️ Deleted team <b>{name}</b>.",
  "team.privateOnlyAlert": "🔒 Please edit teams in private chat with /team.",
  "team.sessionExpiredAlert": "⌛ Team editor session expired. Reopening Team Builder…",
  "team.fullTeamAlert": "🚫 Team is full ({max}/{max})! Tap a selected Pokémon to remove it first.",
  "team.unavailableAlert": "Team builder unavailable.",
  "team.notFoundAlert": "Team not found.",
  "team.noValidLeftAlert": "No valid Pokémon left in this team!",
  "team.loadedAlert": "Activated {name}!",
  "team.deletedAlert": "Deleted {name}!",
  "team.closedAlert": "Team Builder closed.",
  "team.closedMsg": "⚔️ <b>Team Builder closed.</b>",

  // Keyboards & Carousel
  "pokemon.btnRun": "🏃 Run",
  "pokemon.btnAccept": "Accept",
  "pokemon.btnReject": "Reject",
  "pokemon.btnPrev": "◀ Prev",
  "pokemon.btnNext": "Next ▶",
  "pokemon.btnActiveBuddy": "⭐ Active Buddy",
  "pokemon.btnSetBuddy": "⭐ Set Buddy",
  "pokemon.btnSendToBox": "⬇️ To Box",
  "pokemon.btnMoveToParty": "⬆️ To Party",
  "pokemon.btnSwapParty": "🔄 Swap",
  "pokemon.btnRelease": "👋 Release",
  "pokemon.btnViewBox": "📦 Storage Box ({count})",
  "pokemon.btnViewRoster": "📋 Party Roster",
  "pokemon.btnViewParty": "🎒 Party ({count}/{max})",
  "pokemon.btnShinyOn": "✨ Shiny: ON",
  "pokemon.btnShinyOnly": "✨ Shiny",
  "pokemon.btnFilterType": "🏷️ Type",
  "pokemon.btnReset": "🔄 Reset",
  "pokemon.btnBatchRelease": "🧹 Batch Release ({count})",
  "pokemon.btnBackCarousel": "🖼️ Back to Carousel",
  "pokemon.btnCancelEmoji": "❌ Cancel",
  "pokemon.boxTag": " [Box]",
  "pokemon.btnConfirmRelease": "✅ Confirm Release",
  "pokemon.btnAllTypes": "🌐 All Types",
  "pokemon.btnBackBox": "⬅️ Back to Box",
  "pokemon.btnConfirmBatchRelease": "✅ Confirm ({count})",
  "pokemon.btnIncludeShinies": "✨ Include Shinies (+{count})",
  "pokemon.btnResetFilters": "🔄 Reset Filters",

  // Cards, Summary, Swap, Release & Filters
  "pokemon.evolutionReady": "🧬 <b>Evolution:</b> Ready! (/evolve)",
  "pokemon.evolutionProgress": "🧬 <b>Evolution:</b> {caught}/{cap} ({remaining} more)",
  "pokemon.headerBox": "📦 <b>PC Storage Box</b>",
  "pokemon.headerParty": "🎒 <b>Pokémon Party</b>",
  "pokemon.statusBuddyBoxed": "⭐ Buddy (Boxed)",
  "pokemon.statusBuddy": "⭐ Active Buddy",
  "pokemon.statusBoxed": "📦 Stored in Box",
  "pokemon.statusParty": "🎒 Battle Party",
  "pokemon.carouselCard":
    "{headerTitle} ({pos}/{total})\n" +
    "{buddyPrefix}<b>{displayName}</b>{shinyBadge} ({lvLabel} {level})\n\n" +
    "<blockquote>🏷️ <b>Type:</b> {types}\n" +
    "🛡️ <b>Ability:</b> {ability}\n" +
    "🎯 <b>Catches:</b> {timesCaught}x\n" +
    "{evolutionSection}\n" +
    "📌 <b>Status:</b> {statusDisplay}</blockquote>",
  "pokemon.swapPrompt":
    "🔄 <b>Swap with Battle Party</b>\n\n" +
    "Your party is full (6/6). Choose who to move to your <b>PC Storage Box</b> to make room for <b>{name}</b>:",
  "pokemon.rosterHeader": "🎒 <b>@{username}'s Party</b> ({total}/6)\n\n",
  "pokemon.rosterEvolveBadge": " 🧬",
  "pokemon.rosterCaught": "{count}x caught",
  "pokemon.rosterBoxNotice": "\n📦 <b>PC Box:</b> {count} stored (/box)",
  "pokemon.rosterFooter":
    "<blockquote>⭐ <b>Buddy:</b> {buddyName}\n🏆 <b>Record:</b> {wins}W - {losses}L{boxNotice}</blockquote>",
  "pokemon.summaryTitle": "📊 <b>POKÉMON SUMMARY</b>",
  "pokemon.summaryName": "<b>Name:</b> {name}",
  "pokemon.summaryNickname": "<b>Nickname:</b> {nickname}",
  "pokemon.summaryShiny": "<b>Shiny:</b> {value}",
  "pokemon.summaryShinyYes": "✨ Yes",
  "pokemon.summaryShinyNo": "No",
  "pokemon.summaryType": "<b>Type:</b> {types}",
  "pokemon.summaryAbility": "<b>Ability:</b> {ability}",
  "pokemon.summaryCaught": "<b>Caught:</b> {count}x",
  "pokemon.summaryLevel": "<b>Level:</b> {level}",
  "pokemon.summaryBaseStats": "📈 <b>Base Stats</b>",
  "pokemon.summaryTotal": "<b>Total:</b> {total}",
  "pokemon.releaseRewardShiny": "+5 🔴 Pokéballs &amp; +1 🔵 Great Ball ✨",
  "pokemon.releaseRewardNormal": "+3 🔴 Pokéballs",
  "pokemon.releaseTierStage1": "🧬 Stage 1",
  "pokemon.releaseTierStage2": "🧬 Stage 2",
  "pokemon.releaseTierLegendary": "👑 Legendary",
  "pokemon.releaseTierMythical": "🌟 Mythical",
  "pokemon.releaseConfirmPrompt":
    "👋 <b>Release Confirmation</b>\n\n" +
    "<blockquote>Release <b>{name}</b>{shinyMark} ({lvLabel} {level})?\n" +
    "🎁 <b>Reward:</b> {rewardText}</blockquote>\n\n" +
    "⚠️ <i>This action is irreversible!</i>",
  "pokemon.releasePickPrompt":
    "👋 <b>Release Pokémon</b>\n\n" +
    "Select a Pokémon to transfer to Professor Oak.\n" +
    "🎁 <i>Rewards scale by evolution stage, Legendary/Mythical tier, and Shiny bonus ✨.</i>",
  "pokemon.filterType": "Type: {type}",
  "pokemon.filterShiny": "✨ Shiny",
  "pokemon.filterNonShiny": "Non-Shiny",
  "pokemon.filterSearch": 'Search: "{query}"',
  "pokemon.filterPrefix": "🔍 <b>Filter:</b> {summary}\n\n{base}",
  "pokemon.batchScopeFilter": "🔍 <b>Filter:</b> {filterLabel}\n",
  "pokemon.batchScopeAll": "📦 <b>Scope:</b> All Storage Box\n",
  "pokemon.batchAndMore": "• <i>...and {count} more</i>",
  "pokemon.batchProtectedBuddy": "⭐ Active Buddy protected",
  "pokemon.batchProtectedShinies": "✨ {count} Shiny Pokémon protected",
  "pokemon.batchProtectedLast": "🛡️ Kept 1 Pokémon as your companion",
  "pokemon.batchProtectedLine": "🛡️ <b>Protected:</b> {notes}\n",
  "pokemon.batchShinyWarning": "\n✨ <b>SHINY WARNING:</b> This batch includes Shiny Pokémon!",
  "pokemon.batchPreview":
    "🧹 <b>Batch Release Preview ({count})</b>\n\n" +
    "{filterLine}" +
    "<blockquote>{previewNames}</blockquote>\n\n" +
    "{protectedLine}" +
    "🎁 <b>Total Reward:</b> {rewards}\n" +
    "⚠️ <i>Releasing {count} Pokémon is irreversible!</i>{shinyWarning}",

  // Feature callbacks & commands
  "pokemon.notYourStorageBox": "🚫 This is not your Pokémon storage! Use /box to view your own.",
  "pokemon.notYourStorage": "🚫 This is not your Pokémon storage!",
  "pokemon.notYourStorageBoth":
    "🚫 This is not your Pokémon storage! Use /pokemons or /box to view your own.",
  "pokemon.notYourPartyBoth":
    "🚫 This is not your Pokémon party! Use /pokemons or /box to view your own.",
  "pokemon.notYourPartyPokemons":
    "🚫 This is not your Pokémon party! Use /pokemons to view your own.",
  "pokemon.notYourParty": "🚫 This is not your Pokémon party!",
  "pokemon.notYourBox": "🚫 This is not your Pokémon box!",
  "pokemon.noMatchFilterAlert": "📦 No Pokémon match the active filter.",
  "pokemon.noShinyMatchAlert": "✨ No Shiny Pokémon in your Box match the current filter!",
  "pokemon.selectTypeCaption": "🏷️ <b>Select a Type to filter your Storage Box:</b>",
  "pokemon.noTypeMatchAlert": "🏷️ No Pokémon match that type + filter combination!",
  "pokemon.boxEmptyAlert": "📦 Your Storage Box is empty!",
  "pokemon.boxEmptyShortAlert": "📦 Storage Box is empty!",
  "pokemon.boxEmptyCurrentlyAlert": "📦 Storage Box is currently empty!",
  "pokemon.partyEmptyAlert": "🎒 Party is empty!",
  "pokemon.filtersClearedAlert": "🔄 Filters cleared!",
  "pokemon.batchNoneEligibleAlert":
    "🛡️ No eligible Pokémon to release (Buddy and last Pokémon are protected).",
  "pokemon.batchNoneLeftAlert": "🛡️ No eligible Pokémon left to release.",
  "pokemon.alreadyReleasedAlert": "Pokémon already released or not found!",
  "pokemon.batchCompleteText":
    "👋 <b>Batch Release Complete!</b>\n\n" +
    "<blockquote>Released <b>{count}</b> Pokémon from your Storage Box.\n" +
    "🎁 <b>Grant:</b> {rewards}</blockquote>",
  "pokemon.batchCompleteAlert": "Released {count} Pokémon!",
  "pokemon.userNotRegisteredAlert": "User not registered!",
  "pokemon.notInCollectionAlert": "Pokémon not found in your collection!",
  "pokemon.buddyNowAlert": "⭐ {name} is now your active companion buddy!",
  "pokemon.notInPartyAlert": "Pokémon not found in your battle party!",
  "pokemon.cannotDepositLastAlert":
    "🚫 You cannot deposit your last party Pokémon! Keep at least 1 in your party.",
  "pokemon.depositedAlert": "⬇️ Pokémon sent to your PC Storage Box! 📦",
  "pokemon.boxedNotFoundAlert": "Boxed Pokémon not found!",
  "pokemon.notInBoxAlert": "Pokémon not found in your Storage Box!",
  "pokemon.partyFullSwapAlert": "🚫 Your battle party is already full (6/6)! Use Swap instead.",
  "pokemon.withdrawnAlert": "⬆️ Pokémon moved into your active Battle Party! ✨",
  "pokemon.swapSlotsChangedAlert":
    "Selected Pokémon are no longer in the expected party/box slots!",
  "pokemon.swappedAlert": "🔄 Successfully swapped Pokémon! ✨",
  "pokemon.releaseCancelledAlert": "Release cancelled.",
  "pokemon.releaseCancelledMsg": "👋 Release cancelled.",
  "pokemon.cannotReleaseOnlyAlert":
    "🚫 You cannot release your only Pokémon! You must keep at least 1 companion with you.",
  "pokemon.cannotReleaseOnlyShortAlert": "🚫 You cannot release your only Pokémon!",
  "pokemon.releasedAlert": "👋 Bye-bye, {name}! Professor Oak rewarded you with {rewardText}! 🎒",
  "pokemon.releasedEditMsg":
    "👋 Released <b>{name}</b>! Professor Oak rewarded you with {rewardText}.",
  "pokemon.catchExpiredAlert":
    "💨 This wild Pokémon has already fled! Use /generate_pokemon to find another.",
  "pokemon.tradeExpiredAlert":
    "⌛ This trade button has expired or is not meant for you. Use /trade to start a new trade.",
  "pokemon.notRegisteredJourney":
    "You are not registered! Use /start or /register to begin your journey.",
  "pokemon.noPokemonsYetGenerate":
    "You don't have any pokemon yet! Use /generate_pokemon to find wild pokemon.",
  "pokemon.boxEmptyMsg":
    "📦 <b>Your PC Storage Box is empty!</b>\n\nWhen your battle party is full (6/6), newly caught Pokémon are automatically sent here. You can also send party members to your box using /pokemons.",
  "pokemon.boxNoFilterMatchMsg":
    "🔍 <b>No Pokémon in your Storage Box match that filter.</b>\n\nActive filter: {filterLabel}",
  "pokemon.cannotReleaseOnlyMsg":
    "🚫 <b>You cannot release your only Pokémon!</b>\nYou must always keep at least 1 companion with you on your journey.",
  "pokemon.batchBoxEmptyMsg":
    "📦 <b>Your PC Storage Box is empty!</b> Batch release only targets boxed Pokémon.",
  "pokemon.batchNoMatchMsg":
    "🛡️ <b>No eligible Pokémon in your Storage Box match that filter.</b>\n<i>(Active Buddy and your last Pokémon are always protected.)</i>",

  // Spawns (/spawns)
  "pokemon.spawnsGroupOnly":
    "🌿 Periodic wild spawns only apply to group chats. Use /spawns inside a group to check or configure them.",
  "pokemon.spawnsNotConfigured": "Periodic group spawns are not configured on this server.",
  "pokemon.spawnsDisabled": "🔴 Disabled",
  "pokemon.spawnsPaused": "⏸️ Paused (inactive group — send a message or run /spawns on)",
  "pokemon.spawnsActive": "🟢 Active",
  "pokemon.spawnsStatus":
    "🌿 <b>Group Periodic Spawns</b>\n\n" +
    "<blockquote>Status: {statusLabel}\n" +
    "Interval: every ~{hours}h\n" +
    "Unattended streak: {missed}/{maxMissed}</blockquote>\n\n" +
    "<i>Admins can toggle with <code>/spawns on</code> or <code>/spawns off</code>.</i>",
  "pokemon.spawnsUsage":
    "Usage: <code>/spawns</code>, <code>/spawns on</code>, or <code>/spawns off</code>.",
  "pokemon.spawnsAdminOnly": "🚫 Only group administrators can change periodic spawn settings.",
  "pokemon.spawnsEnabledMsg":
    "🟢 Periodic wild Pokémon spawns are now <b>enabled</b> for this group!",
  "pokemon.spawnsDisabledMsg":
    "🔴 Periodic wild Pokémon spawns are now <b>disabled</b> for this group. Message-triggered spawns remain active.",

  // Conversations
  "pokemon.generateRestricted":
    "This command is only available for developers. Please avoid using it",
  "pokemon.yourPokemonsAre": "Your pokemons are:",
  "pokemon.summaryAsk":
    "Which pokemon do you want a summary of? Send its name or nickname.\nYour pokemons: {roster}",
  "pokemon.summaryCancelled": "Pokemon summary cancelled.",
  "pokemon.summaryNotOwned": 'You don\'t have a pokemon named "{target}".',
  "pokemon.spawnRateLimited": "Slow down! You're spawning too many pokemon.",
  "pokemon.wildAppearedSolo":
    "A wild <b>{name}</b> appeared! Choose a Pokéball to throw (⏳ {timeoutSec}s):",
  "pokemon.fledSafelyAlert": "You fled safely!",
  "pokemon.ranAwayMsg": "🏃 You ran away safely from the wild {name}!",
  "pokemon.noBallsLeftAlert": "You don't have any {ballName}s left!",
  "pokemon.catchRateLimitedAlert":
    "Slow down! You're throwing balls too quickly. Try again in a moment.",
  "pokemon.storageFullAlert":
    "📦 Your collection is full ({max}/{max})! Use /release to free space before catching new species.",
  "pokemon.shinyAdjective": "a shiny ",
  "pokemon.caughtStackedMsg":
    "🎉 Gotcha! @{username} caught {shinyPrefix}{name} using a {ballName}! (Catches: {timesCaught})",
  "pokemon.caughtPartyMsg":
    "🎉 Gotcha! @{username} caught {shinyPrefix}{name} using a {ballName}! Added to your battle party ({partySize}/{maxParty})! ✨",
  "pokemon.caughtBoxMsg":
    "🎉 Gotcha! @{username} caught {shinyPrefix}{name} using a {ballName}!\n\n📦 Your battle party is full ({maxParty}/{maxParty}), so {name} was safely sent to your PC Storage Box! Use /box to view and manage your storage.",
  "pokemon.fledSoloMsg":
    "💥 Oh no! The wild {name} broke free from the {ballName} and fled into the wild! 💨",
  "pokemon.brokeFreeSoloMsg":
    "💥 The wild <b>{name}</b> broke free! It's watching you cautiously.\nChoose another Pokéball to throw (⏳ {timeoutSec}s):",
  "pokemon.evolveAsk":
    "Which pokemon do you want to evolve? send a message with the name of the pokemon you want to evolve. Your pokemons: {names}",
  "pokemon.evolveFailed":
    "Unsuccessful evolution. Wether you haven't caught that pokemon or you haven't caught it enough times, you can't evolve it now.",
  "pokemon.evolveMaxed": "Your pokemon can't evolve anymore",
  "pokemon.evolveSuccess": "Your {from} evolved to {to}",
  "pokemon.shinyAsk":
    "Which pokemon do you want to make shiny? send a message with the name of the pokemon. Your pokemons: {names}",
  "pokemon.dontHavePokemon": "You don't have that pokemon",
  "pokemon.alreadyShiny": "{name} is already shiny.",
  "pokemon.shinyNeedMore": "You need at least {cap} catches to make {name} shiny.",
  "pokemon.shinySuccess": "✨ {name} is now shiny!",
  "pokemon.noPokemonsYet": "You don't have any pokemon yet!",
  "pokemon.tradeAsk":
    "@{username}, which Pokémon do you want to trade? Send its name or nickname (use /pokemons or /box to check your collection).",
  "pokemon.tradeConfirmPrompt":
    "@{username}, would you like to trade your {myLabel} for @{partner}'s {partnerLabel}?",
  "pokemon.tradeCancelled": "Trade cancelled!",
  "pokemon.tradeGroupOnly":
    "🔄 Trades need a group chat! Invite a friend and send /trade from a group to trade Pokemon.",
  "pokemon.tradeOffer":
    "@{username} wants to trade {label}. Click the button below to accept the trade.",
  "pokemon.tradeSelfError": "You can't trade with yourself!",
  "pokemon.tradePreview":
    "🔄 <b>Trade Preview</b>\n" +
    "<blockquote>@{reqUser} offers <b>{reqLabel}</b>\n" +
    "@{resUser} offers <b>{resLabel}</b></blockquote>",
  "pokemon.tradeSuccess": "Trade successful!",
  "pokemon.nicknameAsk": "Which pokemon do you want to give a nickname? ({names}):",
  "pokemon.nicknameEnter": "Enter the nickname you want to give to {name} (max 20 characters):",
  "pokemon.nicknameInvalid": "Invalid nickname! It must be between 1 and 20 characters.",
  "pokemon.nicknameConfirm":
    'Are you sure you want to give {name} the nickname "{nick}"? (yes/no):',
  "pokemon.nicknameNotChanged": "Nickname not changed!",
  "pokemon.nicknameSuccess": "Success! {name} is now known as {nick}.",

  // Group encounter per-user callback alerts
  "pokemon.groupAlreadyCaughtAlert": "This Pokémon was already caught or fled!",
  "pokemon.groupBusyAlert": "Someone is already throwing a Pokéball — try again in a moment!",
  "pokemon.groupRegisterFirstAlert": "You must register first with /register to catch Pokémon!",
  "pokemon.groupTooLateAlert": "Too late! Someone else just caught or scared it away!",
  "pokemon.groupNoBallsAlert": "You don't have any {ballName}s left! Check /bag or /daily.",
  "pokemon.groupDestParty": " (Added to party: {partySize}/{maxParty})",
  "pokemon.groupDestBox": " (Sent to PC Storage Box 📦)",
  "pokemon.groupCaughtAlert": "🎉 Gotcha! You caught {name}!{destination}",
  "pokemon.groupFledAlert": "💥 It broke free and fled into the wild! 💨",
  "pokemon.groupMissedAlert": "💥 Oh no! {name} broke free from the {ballName}! Throw again!",

  // Stateless /trade & /gift
  "trade.pickInitiatorHeader":
    "🔄 <b>New Pokémon Trade</b> — @{username}\nPick the Pokémon you want to offer:",
  "trade.pickPartnerHeader":
    "🔄 <b>Accept Trade</b> — @{username}\n@{initiator} offered <b>{initiatorPokemon}</b>.\nPick the Pokémon you want to offer in return:",
  "trade.pageIndicator": "📦 <i>Page {page}/{totalPages}</i>",
  "trade.offerTargetLine": "\n🎯 Reserved for: <b>@{target}</b>",
  "trade.offerMessage":
    "🔄 <b>Trade Offer</b> — @{username}\n\n" +
    "<blockquote>Offers: <b>{label}</b> ({lvLabel} {level}){targetLine}</blockquote>\n\n" +
    "<i>Tap Accept below to pick your Pokémon:</i>",
  "trade.btnAcceptOffer": "🤝 Accept Trade",
  "trade.statusReady": "✅ Ready",
  "trade.statusWaiting": "⏳ Waiting",
  "trade.confirmMessage":
    "🔄 <b>Confirm Pokémon Trade</b>\n\n" +
    "<blockquote>@{reqUser}: <b>{reqLabel}</b> ({lvLabel} {reqLevel}) — {reqStatus}\n" +
    "@{resUser}: <b>{resLabel}</b> ({lvLabel} {resLevel}) — {resStatus}</blockquote>\n\n" +
    "<i>Both trainers must confirm to complete the trade:</i>",
  "trade.completedMsg":
    "🎉 <b>Trade Complete!</b>\n" +
    "<blockquote>@{reqUser} sent <b>{reqLabel}</b> ⇄ @{resUser} sent <b>{resLabel}</b></blockquote>",
  "trade.cancelledMsg": "❌ <b>Trade cancelled.</b>",
  "trade.expiredAlert": "⌛ This trade has expired or already finished.",
  "trade.notYoursAlert": "🚫 This button belongs to another trainer!",
  "trade.reservedAlert": "🔒 This trade is reserved for @{target}.",
  "trade.selfErrorAlert": "🚫 You cannot trade with yourself!",
  "trade.failedMsg": "⚠️ Trade could not be completed because one Pokémon is no longer available.",
  "trade.alreadyBusyAlert": "⏳ Processing trade, please wait…",
  "trade.cancelledAlert": "Trade cancelled.",

  "gift.groupOnly":
    "🎁 Gifts need a group chat! Use <code>/gift @user</code> or reply to a friend with <code>/gift</code>.",
  "gift.usage":
    "🎁 <b>Gift a Pokémon</b>\nReply to a trainer's message with <code>/gift [pokemon]</code>, or use <code>/gift @username [pokemon]</code>.",
  "gift.cannotSelf": "🚫 You cannot gift a Pokémon to yourself!",
  "gift.cannotBot": "🚫 You cannot gift a Pokémon to a bot!",
  "gift.recipientNotRegistered":
    "❌ <b>@{username}</b> is not registered yet! They need to use /register first.",
  "gift.lonePokemonGuard":
    "🚫 You cannot gift your only Pokémon! You must keep at least 1 companion.",
  "gift.dailyLimitReached":
    "⏳ You've reached the daily gift limit ({limit}/24h). Try again tomorrow!",
  "gift.pickMessage":
    "🎁 <b>Gift a Pokémon</b> — @{donor} → @{recipient}\n" +
    "Select a Pokémon to give away <i>({remaining}/{limit} daily gifts left)</i>:\n" +
    "📦 <i>Page {page}/{totalPages}</i>",
  "gift.confirmMessage":
    "🎁 <b>Confirm Pokémon Gift</b>\n\n" +
    "<blockquote>From: <b>@{donor}</b>\n" +
    "To: <b>@{recipient}</b>\n" +
    "Pokémon: <b>{label}</b> ({lvLabel} {level})\n\n" +
    "Donor: {donorStatus}\n" +
    "Recipient: {recipientStatus}</blockquote>\n\n" +
    "⚠️ <i>Both must confirm. This action is irreversible!</i>",
  "gift.btnSend": "Send",
  "gift.btnAccept": "Accept",
  "gift.completedMsg":
    "🎁 <b>Gift Complete!</b>\n@{donor} gifted <b>{label}</b> to @{recipient}!{note}",
  "gift.stackedNote": "\n<i>Stacked into existing Pokémon ({count}x)!</i>",
  "gift.cancelledMsg": "❌ <b>Gift cancelled.</b>",
  "gift.expiredAlert": "⌛ This gift has expired or already finished.",
  "gift.notYoursAlert": "🚫 This button is not meant for you!",
  "gift.failedMsg": "⚠️ Gift could not be completed. Please try again.",
  "gift.alreadyBusyAlert": "⏳ Processing gift, please wait…",
  "gift.cancelledAlert": "Gift cancelled.",
} as const;

export type PokemonMessageKey = keyof typeof EN_POKEMON_MESSAGES;

export const ES_POKEMON_MESSAGES: Record<PokemonMessageKey, string> = {
  // Team Builder (/team)
  "team.nameTooLong": "El nombre del equipo debe tener {max} caracteres o menos.",
  "team.renameArrowUsage":
    "Uso: <code>/equipo renombrar &lt;nombre_actual|#&gt; -&gt; &lt;nuevo_nombre&gt;</code>",
  "team.renameUsage":
    "Uso: <code>/equipo renombrar &lt;nombre_actual|#&gt; &lt;nuevo_nombre&gt;</code>",
  "team.noAvailablePokemon": "<i>Sin Pokémon disponibles</i>",
  "team.empty": "Vacío",
  "team.emptySlot": "<i>Espacio libre</i>",
  "team.activePartyTitle": "Equipo Activo",
  "team.trainerFallback": "Entrenador",
  "team.groupDmSent":
    "📩 {mention}, te envié el <b>Editor de Equipos</b> por mensaje privado para que edites tus equipos sin mostrarlos en el grupo.",
  "team.groupDmFailed":
    "🔒 {mention}, no pude escribirte por privado. Toca el botón de abajo para abrir nuestro chat privado y lanzar <code>/equipo</code>:",
  "team.btnOpenDm": "💬 Abrir chat privado",
  "team.hubMessage":
    "⚔️ <b>Editor de Equipos</b>\n" +
    "<i>@{username}</i>\n\n" +
    "🎒 <b>Equipo Activo</b> ({partyCount}/{maxParty})\n" +
    "<blockquote>{partyLines}</blockquote>\n\n" +
    "📋 <b>Equipos de Combate</b> ({count}/{maxPresets})\n" +
    "<blockquote>{teamLines}</blockquote>\n" +
    "{statusBlock}" +
    "<i>Elige un equipo para editar sus Pokémon o edita tu Equipo Activo:</i>",
  "team.editorEmptySelection": "<i>Aún no hay Pokémon seleccionados.</i>",
  "team.editorMessage":
    "🛠️ <b>Editando: {title}</b> ({selected}/{max})\n\n" +
    "<b>Alineación seleccionada</b> <i>(líder primero)</i>\n" +
    "<blockquote>{selectedLines}</blockquote>\n\n" +
    "📦 <b>Colección</b> ({filterLabel}, Pág. {page}/{totalPages})\n" +
    "<i>Toca cualquier Pokémon abajo para añadirlo o quitarlo:</i>{renameNotice}{statusBlock}",
  "team.renamePrompt":
    "✏️ <b>Envía un mensaje con el nuevo nombre para este equipo</b> (máx. {max} caracteres), o toca cualquier botón para cancelar.",
  "team.filterAll": "Todos",
  "team.filterParty": "Equipo",
  "team.filterBox": "Caja",
  "team.filterShiny": "Shiny",
  "team.btnEditParty": "✏️ Editar Equipo Activo ({count}/{max})",
  "team.btnUse": "⚡ Usar",
  "team.btnNewTeam": "➕ Nuevo Equipo",
  "team.btnRename": "✏️ Renombrar",
  "team.btnClear": "🧹 Limpiar",
  "team.btnSave": "💾 Guardar",
  "team.btnBack": "⬅️ Volver",
  "team.btnClose": "❌ Cerrar",
  "team.notConfigured": "El editor de equipos no está configurado en este servidor.",
  "team.needOnePokemon": "¡Selecciona al menos 1 Pokémon antes de guardar!",
  "team.maxReached": "🚫 Ya tienes {max}/{max} Equipos de Combate. Edita o elimina uno primero.",
  "team.savedStatus": "✅ ¡Equipo <b>{name}</b> guardado ({count} Pokémon)!",
  "team.partySavedStatus": "✅ ¡<b>Equipo Activo</b> actualizado ({count} Pokémon)!",
  "team.notFound":
    "❌ Equipo no encontrado. Usa <code>/equipo</code> para ver tus equipos guardados.",
  "team.noneInCollection":
    "⚠️ Ninguno de los Pokémon de ese equipo sigue en tu colección. Edítalo o elimínalo.",
  "team.loadedStatus": "⚡ ¡<b>{name}</b> activado como tu Equipo Activo ({count} Pokémon)!",
  "team.nameConflict": "🚫 Ya tienes otro equipo con ese nombre.",
  "team.renamedStatus": "✏️ ¡Equipo renombrado a <b>{name}</b>!",
  "team.renameFailed": "❌ No se pudo renombrar el equipo.",
  "team.deletedStatus": "🗑️ Equipo <b>{name}</b> eliminado.",
  "team.privateOnlyAlert": "🔒 Edita tus equipos en el chat privado usando /equipo.",
  "team.sessionExpiredAlert": "⌛ La sesión del editor expiró. Reabriendo Editor de Equipos…",
  "team.fullTeamAlert":
    "🚫 ¡El equipo está lleno ({max}/{max})! Toca un Pokémon seleccionado para quitarlo primero.",
  "team.unavailableAlert": "Editor de equipos no disponible.",
  "team.notFoundAlert": "Equipo no encontrado.",
  "team.noValidLeftAlert": "¡No quedan Pokémon válidos en este equipo!",
  "team.loadedAlert": "¡{name} activado!",
  "team.deletedAlert": "¡{name} eliminado!",
  "team.closedAlert": "Editor de equipos cerrado.",
  "team.closedMsg": "⚔️ <b>Editor de equipos cerrado.</b>",

  // Keyboards & Carousel
  "pokemon.btnRun": "🏃 Huir",
  "pokemon.btnAccept": "Aceptar",
  "pokemon.btnReject": "Rechazar",
  "pokemon.btnPrev": "◀ Ant.",
  "pokemon.btnNext": "Sig. ▶",
  "pokemon.btnActiveBuddy": "⭐ Compañero",
  "pokemon.btnSetBuddy": "⭐ Compañero",
  "pokemon.btnSendToBox": "⬇️ A Caja",
  "pokemon.btnMoveToParty": "⬆️ Al Equipo",
  "pokemon.btnSwapParty": "🔄 Cambiar",
  "pokemon.btnRelease": "👋 Liberar",
  "pokemon.btnViewBox": "📦 Caja PC ({count})",
  "pokemon.btnViewRoster": "📋 Lista equipo",
  "pokemon.btnViewParty": "🎒 Equipo ({count}/{max})",
  "pokemon.btnShinyOn": "✨ Shiny: SÍ",
  "pokemon.btnShinyOnly": "✨ Shiny",
  "pokemon.btnFilterType": "🏷️ Tipo",
  "pokemon.btnReset": "🔄 Limpiar",
  "pokemon.btnBatchRelease": "🧹 Liberar lote ({count})",
  "pokemon.btnBackCarousel": "🖼️ Volver al carrusel",
  "pokemon.btnCancelEmoji": "❌ Cancelar",
  "pokemon.boxTag": " [Caja]",
  "pokemon.btnConfirmRelease": "✅ Confirmar",
  "pokemon.btnAllTypes": "🌐 Todos",
  "pokemon.btnBackBox": "⬅️ Volver a Caja",
  "pokemon.btnConfirmBatchRelease": "✅ Confirmar ({count})",
  "pokemon.btnIncludeShinies": "✨ Incluir Shinies (+{count})",
  "pokemon.btnResetFilters": "🔄 Limpiar filtros",

  // Cards, Summary, Swap, Release & Filters
  "pokemon.evolutionReady": "🧬 <b>Evolución:</b> ¡Listo! (/evolucionar)",
  "pokemon.evolutionProgress": "🧬 <b>Evolución:</b> {caught}/{cap} (faltan {remaining})",
  "pokemon.headerBox": "📦 <b>Caja de Almacenamiento PC</b>",
  "pokemon.headerParty": "🎒 <b>Equipo Pokémon</b>",
  "pokemon.statusBuddyBoxed": "⭐ Compañero (en Caja)",
  "pokemon.statusBuddy": "⭐ Compañero activo",
  "pokemon.statusBoxed": "📦 Guardado en Caja",
  "pokemon.statusParty": "🎒 Equipo de combate",
  "pokemon.carouselCard":
    "{headerTitle} ({pos}/{total})\n" +
    "{buddyPrefix}<b>{displayName}</b>{shinyBadge} ({lvLabel} {level})\n\n" +
    "<blockquote>🏷️ <b>Tipo:</b> {types}\n" +
    "🛡️ <b>Habilidad:</b> {ability}\n" +
    "🎯 <b>Capturas:</b> {timesCaught}x\n" +
    "{evolutionSection}\n" +
    "📌 <b>Estado:</b> {statusDisplay}</blockquote>",
  "pokemon.swapPrompt":
    "🔄 <b>Intercambiar con el Equipo</b>\n\n" +
    "Tu equipo está lleno (6/6). Elige a quién enviar a tu <b>Caja PC</b> para hacer espacio a <b>{name}</b>:",
  "pokemon.rosterHeader": "🎒 <b>Equipo de @{username}</b> ({total}/6)\n\n",
  "pokemon.rosterEvolveBadge": " 🧬",
  "pokemon.rosterCaught": "{count}x capturado",
  "pokemon.rosterBoxNotice": "\n📦 <b>Caja PC:</b> {count} guardados (/caja)",
  "pokemon.rosterFooter":
    "<blockquote>⭐ <b>Compañero:</b> {buddyName}\n🏆 <b>Récord:</b> {wins}V - {losses}D{boxNotice}</blockquote>",
  "pokemon.summaryTitle": "📊 <b>RESUMEN DEL POKÉMON</b>",
  "pokemon.summaryName": "<b>Nombre:</b> {name}",
  "pokemon.summaryNickname": "<b>Apodo:</b> {nickname}",
  "pokemon.summaryShiny": "<b>Shiny:</b> {value}",
  "pokemon.summaryShinyYes": "✨ Sí",
  "pokemon.summaryShinyNo": "No",
  "pokemon.summaryType": "<b>Tipo:</b> {types}",
  "pokemon.summaryAbility": "<b>Habilidad:</b> {ability}",
  "pokemon.summaryCaught": "<b>Capturado:</b> {count}x",
  "pokemon.summaryLevel": "<b>Nivel:</b> {level}",
  "pokemon.summaryBaseStats": "📈 <b>Estadísticas base</b>",
  "pokemon.summaryTotal": "<b>Total:</b> {total}",
  "pokemon.releaseRewardShiny": "+5 🔴 Pokéballs y +1 🔵 Great Ball ✨",
  "pokemon.releaseRewardNormal": "+3 🔴 Pokéballs",
  "pokemon.releaseTierStage1": "🧬 Etapa 1",
  "pokemon.releaseTierStage2": "🧬 Etapa 2",
  "pokemon.releaseTierLegendary": "👑 Legendario",
  "pokemon.releaseTierMythical": "🌟 Mítico",
  "pokemon.releaseConfirmPrompt":
    "👋 <b>Confirmación de Liberación</b>\n\n" +
    "<blockquote>¿Liberar a <b>{name}</b>{shinyMark} ({lvLabel} {level})?\n" +
    "🎁 <b>Recompensa:</b> {rewardText}</blockquote>\n\n" +
    "⚠️ <i>¡Esta acción es irreversible!</i>",
  "pokemon.releasePickPrompt":
    "👋 <b>Liberar Pokémon</b>\n\n" +
    "Elige qué Pokémon deseas transferir al Profesor Oak.\n" +
    "🎁 <i>Las recompensas escalan según etapa evolutiva, rareza Legendaria/Mítica y bono Shiny ✨.</i>",
  "pokemon.filterType": "Tipo: {type}",
  "pokemon.filterShiny": "✨ Shiny",
  "pokemon.filterNonShiny": "No Shiny",
  "pokemon.filterSearch": 'Búsqueda: "{query}"',
  "pokemon.filterPrefix": "🔍 <b>Filtro:</b> {summary}\n\n{base}",
  "pokemon.batchScopeFilter": "🔍 <b>Filtro:</b> {filterLabel}\n",
  "pokemon.batchScopeAll": "📦 <b>Alcance:</b> Toda la Caja PC\n",
  "pokemon.batchAndMore": "• <i>...y {count} más</i>",
  "pokemon.batchProtectedBuddy": "⭐ Compañero activo protegido",
  "pokemon.batchProtectedShinies": "✨ {count} Pokémon Shiny protegidos",
  "pokemon.batchProtectedLast": "🛡️ Se conservó 1 Pokémon como tu compañero",
  "pokemon.batchProtectedLine": "🛡️ <b>Protegidos:</b> {notes}\n",
  "pokemon.batchShinyWarning": "\n✨ <b>AVISO SHINY:</b> ¡Este lote incluye Pokémon Shiny!",
  "pokemon.batchPreview":
    "🧹 <b>Vista previa de liberación ({count})</b>\n\n" +
    "{filterLine}" +
    "<blockquote>{previewNames}</blockquote>\n\n" +
    "{protectedLine}" +
    "🎁 <b>Recompensa total:</b> {rewards}\n" +
    "⚠️ <i>¡Liberar {count} Pokémon es irreversible!</i>{shinyWarning}",

  // Feature callbacks & commands
  "pokemon.notYourStorageBox": "🚫 ¡Esta no es tu Caja Pokémon! Usa /caja para ver la tuya.",
  "pokemon.notYourStorage": "🚫 ¡Esta no es tu Caja Pokémon!",
  "pokemon.notYourStorageBoth":
    "🚫 ¡Esta no es tu Caja Pokémon! Usa /pokemons o /caja para ver la tuya.",
  "pokemon.notYourPartyBoth":
    "🚫 ¡Este no es tu equipo Pokémon! Usa /pokemons o /caja para ver el tuyo.",
  "pokemon.notYourPartyPokemons":
    "🚫 ¡Este no es tu equipo Pokémon! Usa /pokemons para ver el tuyo.",
  "pokemon.notYourParty": "🚫 ¡Este no es tu equipo Pokémon!",
  "pokemon.notYourBox": "🚫 ¡Esta no es tu Caja Pokémon!",
  "pokemon.noMatchFilterAlert": "📦 Ningún Pokémon coincide con el filtro activo.",
  "pokemon.noShinyMatchAlert": "✨ ¡Ningún Pokémon Shiny en tu Caja coincide con el filtro actual!",
  "pokemon.selectTypeCaption": "🏷️ <b>Selecciona un Tipo para filtrar tu Caja PC:</b>",
  "pokemon.noTypeMatchAlert": "🏷️ ¡Ningún Pokémon coincide con ese tipo y filtro!",
  "pokemon.boxEmptyAlert": "📦 ¡Tu Caja PC está vacía!",
  "pokemon.boxEmptyShortAlert": "📦 ¡La Caja PC está vacía!",
  "pokemon.boxEmptyCurrentlyAlert": "📦 ¡La Caja PC está vacía en este momento!",
  "pokemon.partyEmptyAlert": "🎒 ¡El equipo está vacío!",
  "pokemon.filtersClearedAlert": "🔄 ¡Filtros limpiados!",
  "pokemon.batchNoneEligibleAlert":
    "🛡️ No hay Pokémon elegibles para liberar (tu compañero y último Pokémon están protegidos).",
  "pokemon.batchNoneLeftAlert": "🛡️ No quedan Pokémon elegibles para liberar.",
  "pokemon.alreadyReleasedAlert": "¡El Pokémon ya fue liberado o no se encontró!",
  "pokemon.batchCompleteText":
    "👋 <b>¡Liberación en lote completada!</b>\n\n" +
    "<blockquote>Se liberaron <b>{count}</b> Pokémon de tu Caja PC.\n" +
    "🎁 <b>Beca:</b> {rewards}</blockquote>",
  "pokemon.batchCompleteAlert": "¡Se liberaron {count} Pokémon!",
  "pokemon.userNotRegisteredAlert": "¡Usuario no registrado!",
  "pokemon.notInCollectionAlert": "¡Pokémon no encontrado en tu colección!",
  "pokemon.buddyNowAlert": "⭐ ¡{name} es ahora tu Pokémon compañero activo!",
  "pokemon.notInPartyAlert": "¡Pokémon no encontrado en tu equipo de combate!",
  "pokemon.cannotDepositLastAlert":
    "🚫 ¡No puedes guardar tu último Pokémon del equipo! Conserva al menos 1 en tu equipo.",
  "pokemon.depositedAlert": "⬇️ ¡Pokémon enviado a tu Caja PC! 📦",
  "pokemon.boxedNotFoundAlert": "¡Pokémon en Caja no encontrado!",
  "pokemon.notInBoxAlert": "¡Pokémon no encontrado en tu Caja PC!",
  "pokemon.partyFullSwapAlert":
    "🚫 ¡Tu equipo de combate está lleno (6/6)! Usa Intercambiar en su lugar.",
  "pokemon.withdrawnAlert": "⬆️ ¡Pokémon movido a tu equipo de combate activo! ✨",
  "pokemon.swapSlotsChangedAlert":
    "¡Los Pokémon seleccionados ya no están en los espacios esperados!",
  "pokemon.swappedAlert": "🔄 ¡Pokémon intercambiados con éxito! ✨",
  "pokemon.releaseCancelledAlert": "Liberación cancelada.",
  "pokemon.releaseCancelledMsg": "👋 Liberación cancelada.",
  "pokemon.cannotReleaseOnlyAlert":
    "🚫 ¡No puedes liberar tu único Pokémon! Debes conservar al menos 1 compañero.",
  "pokemon.cannotReleaseOnlyShortAlert": "🚫 ¡No puedes liberar tu único Pokémon!",
  "pokemon.releasedAlert": "👋 ¡Adiós, {name}! El Profesor Oak te recompensó con {rewardText} 🎒",
  "pokemon.releasedEditMsg":
    "👋 ¡Liberaste a <b>{name}</b>! El Profesor Oak te recompensó con {rewardText}.",
  "pokemon.catchExpiredAlert":
    "💨 ¡Este Pokémon salvaje ya huyó! Usa /generar_pokemon para encontrar otro.",
  "pokemon.tradeExpiredAlert":
    "⌛ Este botón de intercambio expiró o no es para ti. Usa /intercambiar para iniciar uno nuevo.",
  "pokemon.notRegisteredJourney":
    "¡No estás registrado! Usa /comenzar o /registrarse para empezar tu aventura.",
  "pokemon.noPokemonsYetGenerate":
    "¡Aún no tienes Pokémon! Captura en grupos o usa /generar_pokemon.",
  "pokemon.boxEmptyMsg":
    "📦 <b>¡Tu Caja PC está vacía!</b>\n\nCuando tu equipo de combate está lleno (6/6), los nuevos Pokémon capturados se envían aquí automáticamente. También puedes enviar miembros desde /pokemons.",
  "pokemon.boxNoFilterMatchMsg":
    "🔍 <b>Ningún Pokémon en tu Caja PC coincide con ese filtro.</b>\n\nFiltro activo: {filterLabel}",
  "pokemon.cannotReleaseOnlyMsg":
    "🚫 <b>¡No puedes liberar tu único Pokémon!</b>\nDebes conservar siempre al menos 1 compañero en tu aventura.",
  "pokemon.batchBoxEmptyMsg":
    "📦 <b>¡Tu Caja PC está vacía!</b> La liberación en lote solo aplica a Pokémon en la Caja.",
  "pokemon.batchNoMatchMsg":
    "🛡️ <b>Ningún Pokémon elegible en tu Caja coincide con ese filtro.</b>\n<i>(Tu compañero activo y tu último Pokémon siempre están protegidos.)</i>",

  // Spawns (/spawns)
  "pokemon.spawnsGroupOnly":
    "🌿 Las apariciones periódicas solo aplican a chats grupales. Usa /apariciones dentro de un grupo.",
  "pokemon.spawnsNotConfigured":
    "Las apariciones periódicas en grupos no están configuradas en este servidor.",
  "pokemon.spawnsDisabled": "🔴 Desactivadas",
  "pokemon.spawnsPaused": "⏸️ En pausa (grupo inactivo — envía un mensaje o usa /apariciones on)",
  "pokemon.spawnsActive": "🟢 Activas",
  "pokemon.spawnsStatus":
    "🌿 <b>Apariciones Periódicas</b>\n\n" +
    "<blockquote>Estado: {statusLabel}\n" +
    "Intervalo: cada ~{hours}h\n" +
    "Racha sin atención: {missed}/{maxMissed}</blockquote>\n\n" +
    "<i>Los admins pueden cambiarlo con <code>/apariciones on</code> o <code>/apariciones off</code>.</i>",
  "pokemon.spawnsUsage":
    "Uso: <code>/apariciones</code>, <code>/apariciones on</code> o <code>/apariciones off</code>.",
  "pokemon.spawnsAdminOnly":
    "🚫 Solo los administradores del grupo pueden cambiar las apariciones periódicas.",
  "pokemon.spawnsEnabledMsg":
    "🟢 ¡Las apariciones periódicas de Pokémon salvajes están ahora <b>activadas</b> en este grupo!",
  "pokemon.spawnsDisabledMsg":
    "🔴 Las apariciones periódicas de Pokémon salvajes están ahora <b>desactivadas</b> en este grupo. Las apariciones por mensajes siguen activas.",

  // Conversations
  "pokemon.generateRestricted":
    "Este comando solo está disponible para desarrolladores. Por favor evita usarlo.",
  "pokemon.yourPokemonsAre": "Tus Pokémon son:",
  "pokemon.summaryAsk":
    "¿De qué Pokémon quieres ver el resumen? Envía su nombre o apodo.\nTus Pokémon: {roster}",
  "pokemon.summaryCancelled": "Resumen de Pokémon cancelado.",
  "pokemon.summaryNotOwned": 'No tienes ningún Pokémon llamado "{target}".',
  "pokemon.spawnRateLimited": "¡Más despacio! Estás generando demasiados Pokémon.",
  "pokemon.wildAppearedSolo":
    "¡Apareció un <b>{name}</b> salvaje! Elige una Pokéball para lanzar (⏳ {timeoutSec}s):",
  "pokemon.fledSafelyAlert": "¡Huiste a salvo!",
  "pokemon.ranAwayMsg": "🏃 ¡Huiste a salvo del {name} salvaje!",
  "pokemon.noBallsLeftAlert": "¡No te quedan {ballName}s!",
  "pokemon.catchRateLimitedAlert":
    "¡Más despacio! Estás lanzando Pokéballs muy rápido. Inténtalo en un momento.",
  "pokemon.storageFullAlert":
    "📦 ¡Tu colección está llena ({max}/{max})! Usa /liberar para hacer espacio antes de capturar nuevas especies.",
  "pokemon.shinyAdjective": "un shiny ",
  "pokemon.caughtStackedMsg":
    "🎉 ¡Atrapado! @{username} capturó a {shinyPrefix}{name} con una {ballName} (Capturas: {timesCaught})",
  "pokemon.caughtPartyMsg":
    "🎉 ¡Atrapado! @{username} capturó a {shinyPrefix}{name} con una {ballName}. ¡Añadido a tu equipo de combate ({partySize}/{maxParty})! ✨",
  "pokemon.caughtBoxMsg":
    "🎉 ¡Atrapado! @{username} capturó a {shinyPrefix}{name} con una {ballName}.\n\n📦 Tu equipo está lleno ({maxParty}/{maxParty}), así que {name} fue enviado a tu Caja PC. Usa /caja para gestionarla.",
  "pokemon.fledSoloMsg":
    "💥 ¡Oh no! El {name} salvaje escapó de la {ballName} y huyó a la naturaleza. 💨",
  "pokemon.brokeFreeSoloMsg":
    "💥 ¡El <b>{name}</b> salvaje se liberó! Te observa con cautela.\nElige otra Pokéball para lanzar (⏳ {timeoutSec}s):",
  "pokemon.evolveAsk":
    "¿Qué Pokémon quieres evolucionar? Envía un mensaje con su nombre. Tus Pokémon: {names}",
  "pokemon.evolveFailed":
    "Evolución fallida. No tienes ese Pokémon o aún no lo has capturado suficientes veces para evolucionarlo.",
  "pokemon.evolveMaxed": "Tu Pokémon ya no puede evolucionar más.",
  "pokemon.evolveSuccess": "¡Tu {from} evolucionó a {to}!",
  "pokemon.shinyAsk":
    "¿Qué Pokémon quieres hacer shiny? Envía un mensaje con su nombre. Tus Pokémon: {names}",
  "pokemon.dontHavePokemon": "No tienes ese Pokémon.",
  "pokemon.alreadyShiny": "{name} ya es shiny.",
  "pokemon.shinyNeedMore": "Necesitas al menos {cap} capturas para hacer shiny a {name}.",
  "pokemon.shinySuccess": "✨ ¡{name} ahora es shiny!",
  "pokemon.noPokemonsYet": "¡Todavía no tienes ningún Pokémon!",
  "pokemon.tradeAsk":
    "@{username}, ¿qué Pokémon quieres intercambiar? Envía su nombre o apodo (usa /pokemons o /caja para ver tu colección).",
  "pokemon.tradeConfirmPrompt":
    "@{username}, ¿quieres intercambiar tu {myLabel} por el {partnerLabel} de @{partner}?",
  "pokemon.tradeCancelled": "¡Intercambio cancelado!",
  "pokemon.tradeGroupOnly":
    "🔄 ¡Los intercambios requieren un chat grupal! Invita a un amigo y usa /intercambiar en un grupo.",
  "pokemon.tradeOffer":
    "@{username} quiere intercambiar {label}. Pulsa el botón de abajo para aceptar el intercambio.",
  "pokemon.tradeSelfError": "¡No puedes intercambiar contigo mismo!",
  "pokemon.tradePreview":
    "🔄 <b>Vista previa del intercambio</b>\n" +
    "<blockquote>@{reqUser} ofrece <b>{reqLabel}</b>\n" +
    "@{resUser} ofrece <b>{resLabel}</b></blockquote>",
  "pokemon.tradeSuccess": "¡Intercambio realizado con éxito!",
  "pokemon.nicknameAsk": "¿A qué Pokémon quieres ponerle un apodo? ({names}):",
  "pokemon.nicknameEnter": "Escribe el apodo que quieres darle a {name} (máximo 20 caracteres):",
  "pokemon.nicknameInvalid": "¡Apodo inválido! Debe tener entre 1 y 20 caracteres.",
  "pokemon.nicknameConfirm": '¿Seguro que quieres ponerle a {name} el apodo "{nick}"? (sí/no):',
  "pokemon.nicknameNotChanged": "¡El apodo no se cambió!",
  "pokemon.nicknameSuccess": "¡Listo! {name} ahora se llama {nick}.",

  // Group encounter per-user callback alerts
  "pokemon.groupAlreadyCaughtAlert": "¡Este Pokémon ya fue capturado o huyó!",
  "pokemon.groupBusyAlert": "¡Alguien ya está lanzando una Pokéball — inténtalo en un momento!",
  "pokemon.groupRegisterFirstAlert":
    "¡Debes registrarte primero con /registrarse para capturar Pokémon!",
  "pokemon.groupTooLateAlert": "¡Demasiado tarde! ¡Alguien más lo capturó o lo ahuyentó!",
  "pokemon.groupNoBallsAlert": "¡No te quedan {ballName}s! Revisa /mochila o /diario.",
  "pokemon.groupDestParty": " (Añadido al equipo: {partySize}/{maxParty})",
  "pokemon.groupDestBox": " (Enviado a la Caja PC 📦)",
  "pokemon.groupCaughtAlert": "🎉 ¡Atrapado! ¡Capturaste a {name}!{destination}",
  "pokemon.groupFledAlert": "💥 ¡Escapó y huyó a la naturaleza! 💨",
  "pokemon.groupMissedAlert": "💥 ¡Oh no! ¡{name} escapó de la {ballName}! ¡Lanza de nuevo!",

  // Stateless /trade & /gift
  "trade.pickInitiatorHeader":
    "🔄 <b>Nuevo Intercambio</b> — @{username}\nElige el Pokémon que quieres ofrecer:",
  "trade.pickPartnerHeader":
    "🔄 <b>Aceptar Intercambio</b> — @{username}\n@{initiator} ofreció <b>{initiatorPokemon}</b>.\nElige el Pokémon que quieres ofrecer a cambio:",
  "trade.pageIndicator": "📦 <i>Página {page}/{totalPages}</i>",
  "trade.offerTargetLine": "\n🎯 Reservado para: <b>@{target}</b>",
  "trade.offerMessage":
    "🔄 <b>Oferta de Intercambio</b> — @{username}\n\n" +
    "<blockquote>Ofrece: <b>{label}</b> ({lvLabel} {level}){targetLine}</blockquote>\n\n" +
    "<i>Toca Aceptar abajo para elegir tu Pokémon:</i>",
  "trade.btnAcceptOffer": "🤝 Aceptar Intercambio",
  "trade.statusReady": "✅ Listo",
  "trade.statusWaiting": "⏳ Esperando",
  "trade.confirmMessage":
    "🔄 <b>Confirmar Intercambio</b>\n\n" +
    "<blockquote>@{reqUser}: <b>{reqLabel}</b> ({lvLabel} {reqLevel}) — {reqStatus}\n" +
    "@{resUser}: <b>{resLabel}</b> ({lvLabel} {resLevel}) — {resStatus}</blockquote>\n\n" +
    "<i>Ambos entrenadores deben confirmar para completar el intercambio:</i>",
  "trade.completedMsg":
    "🎉 <b>¡Intercambio completado!</b>\n" +
    "<blockquote>@{reqUser} envió <b>{reqLabel}</b> ⇄ @{resUser} envió <b>{resLabel}</b></blockquote>",
  "trade.cancelledMsg": "❌ <b>Intercambio cancelado.</b>",
  "trade.expiredAlert": "⌛ Este intercambio expiró o ya finalizó.",
  "trade.notYoursAlert": "🚫 ¡Este botón pertenece a otro entrenador!",
  "trade.reservedAlert": "🔒 Este intercambio está reservado para @{target}.",
  "trade.selfErrorAlert": "🚫 ¡No puedes intercambiar contigo mismo!",
  "trade.failedMsg":
    "⚠️ No se pudo completar el intercambio porque uno de los Pokémon ya no está disponible.",
  "trade.alreadyBusyAlert": "⏳ Procesando intercambio, espera un momento…",
  "trade.cancelledAlert": "Intercambio cancelado.",

  "gift.groupOnly":
    "🎁 ¡Los regalos requieren un grupo! Usa <code>/regalar @usuario</code> o responde a un amigo con <code>/regalar</code>.",
  "gift.usage":
    "🎁 <b>Regalar un Pokémon</b>\nResponde al mensaje de un entrenador con <code>/regalar [pokemon]</code>, o usa <code>/regalar @usuario [pokemon]</code>.",
  "gift.cannotSelf": "🚫 ¡No puedes regalarte un Pokémon a ti mismo!",
  "gift.cannotBot": "🚫 ¡No puedes regalar un Pokémon a un bot!",
  "gift.recipientNotRegistered":
    "❌ ¡<b>@{username}</b> aún no está registrado! Necesita usar /registrarse primero.",
  "gift.lonePokemonGuard":
    "🚫 ¡No puedes regalar tu único Pokémon! Debes conservar al menos 1 compañero.",
  "gift.dailyLimitReached":
    "⏳ Has alcanzado el límite diario de regalos ({limit}/24h). ¡Inténtalo mañana!",
  "gift.pickMessage":
    "🎁 <b>Regalar un Pokémon</b> — @{donor} → @{recipient}\n" +
    "Elige qué Pokémon deseas regalar <i>({remaining}/{limit} regalos diarios restantes)</i>:\n" +
    "📦 <i>Página {page}/{totalPages}</i>",
  "gift.confirmMessage":
    "🎁 <b>Confirmar Regalo</b>\n\n" +
    "<blockquote>De: <b>@{donor}</b>\n" +
    "Para: <b>@{recipient}</b>\n" +
    "Pokémon: <b>{label}</b> ({lvLabel} {level})\n\n" +
    "Donante: {donorStatus}\n" +
    "Receptor: {recipientStatus}</blockquote>\n\n" +
    "⚠️ <i>Ambos deben confirmar. ¡Esta acción es irreversible!</i>",
  "gift.btnSend": "Enviar",
  "gift.btnAccept": "Aceptar",
  "gift.completedMsg":
    "🎁 <b>¡Regalo completado!</b>\n@{donor} regaló <b>{label}</b> a @{recipient}!{note}",
  "gift.stackedNote": "\n<i>¡Apilado en su Pokémon existente ({count}x)!</i>",
  "gift.cancelledMsg": "❌ <b>Regalo cancelado.</b>",
  "gift.expiredAlert": "⌛ Este regalo expiró o ya finalizó.",
  "gift.notYoursAlert": "🚫 ¡Este botón no es para ti!",
  "gift.failedMsg": "⚠️ No se pudo completar el regalo. Inténtalo de nuevo.",
  "gift.alreadyBusyAlert": "⏳ Procesando regalo, espera un momento…",
  "gift.cancelledAlert": "Regalo cancelado.",
};
