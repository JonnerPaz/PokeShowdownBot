export const EN_BATTLE_MESSAGES = {
  // Battle (/battle)
  "battle.milestoneNote": "\n🏅 <b>{wins}-Win Milestone!</b>",
  "battle.rewardSummary": "\n🎁 <b>Rewards:</b> {items}{milestoneNote}",
  "battle.resultForfeit":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) defeated <b>{loserName}</b> ({loserPokemon}) by forfeit in Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultAbandoned":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) won against <b>{loserName}</b> ({loserPokemon}) by abandonment in Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultDefault":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) defeated <b>{loserName}</b> ({loserPokemon}) in Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultDraw":
    "🤝 The Arena battle (<code>#{code}</code>) between <b>{nameA}</b> ({pokemonA}) and <b>{nameB}</b> ({pokemonB}) ended in a draw!",
  "battle.btnJoin": "⚔️ Join the battle",
  "battle.btnOpenArena": "⚔️ Open Arena",
  "battle.unavailable": "⚔️ The Battle Arena is not available right now.",
  "battle.notRegistered": "You are not registered! Use /register first.",
  "battle.roomOpened":
    "⚔️ <b>{trainerName}</b> opened a Battle Arena room (<code>#{code}</code>)!\n\nTap below to join and pick your Pokémon:",
  "battle.emptyParty": "Move at least one Pokémon to your active party with /box before battling!",
  "battle.alreadyInRoom":
    "⚔️ You are already in an active Battle Arena room (<code>#{code}</code>). Finish or leave it first:",

  // Tournament (/tournament)
  "tournament.adminOnly": "🚫 Only Telegram group administrators can manage group tournaments.",
  "tournament.creatorOnlyStart":
    "🚫 Only the group admin who created this tournament can start it early.",
  "tournament.trainerFallback": "Trainer #{id}",
  "tournament.tbd": "TBD",
  "tournament.roundFinal": "🏆 Final",
  "tournament.roundSemifinals": "⚔️ Semifinals",
  "tournament.roundQuarterfinals": "🥊 Quarterfinals",
  "tournament.noTrainersYet": "<i>No trainers joined yet.</i>",
  "tournament.statusLocked": "🔒 Team Locked",
  "tournament.statusDeclaring": "⏳ Declaring in DM",
  "tournament.earlyHint8":
    "Admins can start early once 4+ teams are locked (auto-adjusts to 4-player bracket if &lt; 8).",
  "tournament.earlyHint4": "Admins can start once all 4 teams are locked.",
  "tournament.lobby":
    "🏟️ <b>Group Tournament</b> (<code>#{id}</code>)\n\n" +
    "<blockquote>📋 Format: <b>{format}</b>\n" +
    "👥 Slots: <b>{joined}/{maxPlayers}</b> ({locked} locked)\n" +
    "⏳ Time left: <b>{mins}:{secs}</b></blockquote>\n\n" +
    "<b>Registered Trainers</b>\n{playerLines}\n\n" +
    "<i>{earlyHint}</i>",
  "tournament.walkoverTag": " (walkover)",
  "tournament.matchInBattle": "• {a} vs {b} → ⚔️ In Battle (<code>#{code}</code>)",
  "tournament.matchCheckIn": "• {a} vs {b} → ⏳ Check-in (<code>#{code}</code>)",
  "tournament.matchPending": "• {a} vs {b} → ⏳ Pending",
  "tournament.bracketChampionFooter": "\n\n👑 <b>Champion:</b> {champion}!",
  "tournament.bracket":
    "🏆 <b>Tournament Bracket</b> (<code>#{id}</code> {format})\n\n{sections}{footer}",
  "tournament.groupFallback": "the group",
  "tournament.yourGroupFallback": "your group",
  "tournament.dmPresetNote": "\nSaved presets available below ({count}).",
  "tournament.dmNoPresetNote":
    "\nTip: You can also save presets with /team for future tournaments.",
  "tournament.dmDeclarationPrompt":
    "🔒 <b>Declare &amp; Lock Tournament Team</b>\n" +
    "Tournament <code>#{id}</code> in <b>{groupName}</b> ({format})\n\n" +
    "<blockquote>Active Party: {partyPreview}</blockquote>\n\n" +
    "Once locked, your team stays fixed for the entire bracket so rivals cannot scout it in group chat.{presetNote}",
  "tournament.matchReadyGroup":
    "{title} — <b>Match Ready!</b>\n\n" +
    "<blockquote>{a} 🆚 {b}\n" +
    "Room: <code>#{code}</code> ({format})</blockquote>\n\n" +
    "⏳ <i>Both trainers have 3 minutes to open the Arena and check in!</i>",
  "tournament.matchReadyDm":
    "⚔️ <b>Your Tournament Match is Ready!</b>\n\n" +
    "<blockquote>{title} in <b>{groupName}</b> (<code>#{id}</code>)\n" +
    "Opponent: {opponent}\n" +
    "Room: <code>#{code}</code></blockquote>\n\n" +
    "Tap below within 3 minutes to check in and battle!",
  "tournament.noneSelected": "<i>None selected yet.</i>",
  "tournament.leadTag": " (Lead)",
  "tournament.dmCustomPrompt":
    "🎯 <b>Pick Your Tournament Team</b> (<code>#{id}</code> {format})\n" +
    "Tap up to <b>{maxSize}</b> Pokémon from your active party (first picked is your lead):\n\n" +
    "<blockquote>{pickedList}</blockquote>",
  "tournament.upNextDm":
    "🔜 <b>You're Up Next!</b>\n" +
    "You advanced to <b>{title}</b> in <b>{groupName}</b> (<code>#{id}</code>).\n\n" +
    "Stay ready — you'll get your Arena match link here as soon as your opponent finishes their match!",
  "tournament.walkoverSuffix": " by walkover",
  "tournament.matchFinishedGroup": "✅ {title}: <b>{winner}</b> advances{suffix}!",
  "tournament.championPrizeLine": "\n🎁 <b>Champion Prize:</b> {items}\n",
  "tournament.championAnnouncement":
    "👑 <b>TOURNAMENT CHAMPION!</b> 👑\n\n" +
    "Congratulations to {champion} for winning Tournament <code>#{id}</code> ({format})!" +
    "{rewardLine}\n" +
    "{bracket}",
  "tournament.registrationExpired":
    "⌛ Tournament <code>#{id}</code> registration expired without enough locked-in players.",
  "tournament.checkInTimeoutAdmin":
    "⏳ Check-in timed out for match <code>#{code}</code> with no players present. A group admin can award a walkover using the match buttons.",

  // Tournament Keyboards
  "tournament.btnSetupPlayers": "{size} Players ({format})",
  "tournament.btnJoin": "✅ Join",
  "tournament.btnLeave": "🚪 Leave",
  "tournament.btnStartEarly": "🚀 Start Early",
  "tournament.btnCancel": "❌ Cancel",
  "tournament.btnDeclareDm": "🔒 Declare Team in DM",
  "tournament.btnUseActiveParty": "🎒 Use Current Active Party",
  "tournament.btnPickCustom": "🎯 Pick Custom Team",
  "tournament.btnLockTeam": "🔒 Lock Team ({selected}/{maxSize})",
  "tournament.btnBack": "⬅️ Back",
  "tournament.btnOpenMatch": "⚔️ Open Arena Match",
  "tournament.btnWalkover": "🏆 Walkover @{username}",

  // Tournament Command / Callback Feedback
  "tournament.noLongerAccepting": "⌛ That tournament is no longer accepting team declarations.",
  "tournament.joinFailed": "Could not join the tournament.",
  "tournament.requiresMiniApp": "🏟️ Group Tournaments require the Mini App Arena to be enabled.",
  "tournament.groupOnly":
    "🏟️ Tournaments are hosted in Telegram group chats!\nAdd me to a group and have a group admin run <code>/tournament</code>.",
  "tournament.noActiveStatus": "No active tournament in this group right now.",
  "tournament.noActiveCancel": "There is no active tournament to cancel in this group.",
  "tournament.cancelledByAdmin": "❌ Tournament <code>#{id}</code> was cancelled by an admin.",
  "tournament.noActiveStart": "There is no active tournament in registration.",
  "tournament.startFailed": "Failed to start.",
  "tournament.hostPrompt":
    "🏟️ <b>Host a Group Tournament</b>\nSelect the bracket size and battle format:",
  "tournament.usage":
    "Usage: <code>/tournament [4|8] [3v3|6v6]</code> or <code>/tournament status|start|cancel</code>",
  "tournament.createFailed": "Could not create tournament.",
  "tournament.createdAlert": "🏟️ Tournament created!",
  "tournament.registerInDmAlert": "You must register first with /register in DM!",
  "tournament.joinedDmSentAlert": "✅ Joined! Check your DM with me to declare & lock your team.",
  "tournament.joinedDmFallbackAlert":
    "✅ Joined! Tap '🔒 Declare Team in DM' below to lock your team privately.",
  "tournament.leftAlert": "🚪 You left the tournament.",
  "tournament.leaveFailed": "Could not leave tournament.",
  "tournament.startedAlert": "🚀 Tournament started!",
  "tournament.startAlertFailed": "Could not start tournament.",
  "tournament.cancelledAlert": "❌ Tournament cancelled.",
  "tournament.cancelFailed": "Could not cancel tournament.",
  "tournament.notFoundOrExpired": "Tournament not found or expired.",
  "tournament.notRegisteredAlert": "You are not registered.",
  "tournament.labelActiveParty": "Active Party",
  "tournament.labelPreset": "Preset: {name}",
  "tournament.labelCustomSelection": "Custom Selection",
  "tournament.teamLockedAlert": "🔒 Team locked for the tournament!",
  "tournament.presetLockedAlert": '🔒 Preset "{name}" locked!',
  "tournament.customTeamLockedAlert": "🔒 Custom team locked!",
  "tournament.teamLockedMessage":
    "🔒 <b>Team Locked!</b> ({label})\n\nYour {count} Pokémon are frozen for Tournament <code>#{id}</code>. You'll be notified here when your match is ready.",
  "tournament.lockFailed": "Failed to lock team.",
  "tournament.lockPresetFailed": "Failed to lock preset.",
  "tournament.lockCustomFailed": "Failed to lock custom team.",
  "tournament.presetNotFound": "Team preset not found.",
  "tournament.declarationClosed": "Team declaration is closed.",
  "tournament.activePartyEmpty": "Your active party is empty!",
  "tournament.maxPickAlert": "You can pick at most {maxSize} Pokémon for {format}.",
  "tournament.pickAtLeastOne": "Select at least 1 Pokémon first!",
  "tournament.walkoverRecorded": "🏆 Walkover recorded!",
  "tournament.walkoverFailed": "Could not record walkover.",

  // TournamentError codes
  "tournament.err.tournament_exists":
    "This group already has an active tournament in progress or registration.",
  "tournament.err.tournament_not_found": "Tournament not found or expired.",
  "tournament.err.invalid_state": "This action is not valid for the tournament's current state.",
  "tournament.err.invalid_size": "Tournament size must be 4 or 8 players.",
  "tournament.err.invalid_format": "Format must be 3v3 or 6v6.",
  "tournament.err.tournament_full": "This tournament lobby is already full.",
  "tournament.err.already_joined": "You have already joined this tournament.",
  "tournament.err.not_joined": "You are not registered in this tournament.",
  "tournament.err.empty_party": "Move at least one Pokémon to your party first.",
  "tournament.err.not_enough_players":
    "At least 4 players with locked teams are required to start.",
  "tournament.err.invalid_team": "Selected team does not match the tournament format.",
  "tournament.err.pokemon_not_owned": "You do not own all selected Pokémon.",
  "tournament.err.match_not_found": "Tournament match not found.",
  "tournament.err.invalid_winner": "Winner must be one of the scheduled players.",
} as const;

export type BattleMessageKey = keyof typeof EN_BATTLE_MESSAGES;

export const ES_BATTLE_MESSAGES: Record<BattleMessageKey, string> = {
  // Battle (/battle)
  "battle.milestoneNote": "\n🏅 <b>¡Hito de {wins} victorias!</b>",
  "battle.rewardSummary": "\n🎁 <b>Recompensas:</b> {items}{milestoneNote}",
  "battle.resultForfeit":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) derrotó a <b>{loserName}</b> ({loserPokemon}) por rendición en la Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultAbandoned":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) venció a <b>{loserName}</b> ({loserPokemon}) por abandono en la Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultDefault":
    "🏆 <b>{winnerName}</b> ({winnerPokemon}) derrotó a <b>{loserName}</b> ({loserPokemon}) en la Arena <code>#{code}</code>!{rewardLine}",
  "battle.resultDraw":
    "🤝 El combate en la Arena (<code>#{code}</code>) entre <b>{nameA}</b> ({pokemonA}) y <b>{nameB}</b> ({pokemonB}) terminó en empate.",
  "battle.btnJoin": "⚔️ Unirse al combate",
  "battle.btnOpenArena": "⚔️ Abrir Arena",
  "battle.unavailable": "⚔️ La Battle Arena no está disponible en este momento.",
  "battle.notRegistered": "¡No estás registrado! Usa /registrarse primero.",
  "battle.roomOpened":
    "⚔️ <b>{trainerName}</b> abrió una sala de Battle Arena (<code>#{code}</code>)!\n\nToca abajo para unirte y elegir tus Pokémon:",
  "battle.emptyParty": "¡Mueve al menos un Pokémon a tu equipo activo con /caja antes de combatir!",
  "battle.alreadyInRoom":
    "⚔️ Ya estás en una sala activa de Battle Arena (<code>#{code}</code>). Termínala o sal primero:",

  // Tournament (/tournament)
  "tournament.adminOnly":
    "🚫 Solo los administradores del grupo de Telegram pueden gestionar torneos grupales.",
  "tournament.creatorOnlyStart":
    "🚫 Solo el administrador del grupo que creó este torneo puede iniciarlo antes de tiempo.",
  "tournament.trainerFallback": "Entrenador #{id}",
  "tournament.tbd": "Por definir",
  "tournament.roundFinal": "🏆 Final",
  "tournament.roundSemifinals": "⚔️ Semifinales",
  "tournament.roundQuarterfinals": "🥊 Cuartos de final",
  "tournament.noTrainersYet": "<i>Aún no se ha unido ningún entrenador.</i>",
  "tournament.statusLocked": "🔒 Equipo confirmado",
  "tournament.statusDeclaring": "⏳ Declarando en DM",
  "tournament.earlyHint8":
    "El admin creador puede iniciar antes con 4+ equipos confirmados (se ajusta a bracket de 4 si hay &lt; 8).",
  "tournament.earlyHint4": "El admin creador puede iniciar en cuanto haya 4 equipos confirmados.",
  "tournament.lobby":
    "🏟️ <b>Torneo Grupal</b> (<code>#{id}</code>)\n\n" +
    "<blockquote>📋 Formato: <b>{format}</b>\n" +
    "👥 Cupos: <b>{joined}/{maxPlayers}</b> ({locked} confirmados)\n" +
    "⏳ Tiempo restante: <b>{mins}:{secs}</b></blockquote>\n\n" +
    "<b>Entrenadores inscritos</b>\n{playerLines}\n\n" +
    "<i>{earlyHint}</i>",
  "tournament.walkoverTag": " (walkover)",
  "tournament.matchInBattle": "• {a} vs {b} → ⚔️ En combate (<code>#{code}</code>)",
  "tournament.matchCheckIn": "• {a} vs {b} → ⏳ Check-in (<code>#{code}</code>)",
  "tournament.matchPending": "• {a} vs {b} → ⏳ Pendiente",
  "tournament.bracketChampionFooter": "\n\n👑 <b>Campeón:</b> {champion}!",
  "tournament.bracket":
    "🏆 <b>Bracket del Torneo</b> (<code>#{id}</code> {format})\n\n{sections}{footer}",
  "tournament.groupFallback": "el grupo",
  "tournament.yourGroupFallback": "tu grupo",
  "tournament.dmPresetNote": "\nPresets guardados disponibles abajo ({count}).",
  "tournament.dmNoPresetNote":
    "\nConsejo: También puedes guardar presets con /equipo para futuros torneos.",
  "tournament.dmDeclarationPrompt":
    "🔒 <b>Declarar y Bloquear Equipo</b>\n" +
    "Torneo <code>#{id}</code> en <b>{groupName}</b> ({format})\n\n" +
    "<blockquote>Equipo activo: {partyPreview}</blockquote>\n\n" +
    "Al confirmarlo, tu equipo queda fijo para todo el bracket para que tus rivales no puedan verlo en el grupo.{presetNote}",
  "tournament.matchReadyGroup":
    "{title} — <b>¡Combate listo!</b>\n\n" +
    "<blockquote>{a} 🆚 {b}\n" +
    "Sala: <code>#{code}</code> ({format})</blockquote>\n\n" +
    "⏳ <i>¡Ambos entrenadores tienen 3 minutos para abrir la Arena y hacer check-in!</i>",
  "tournament.matchReadyDm":
    "⚔️ <b>¡Tu combate del torneo está listo!</b>\n\n" +
    "<blockquote>{title} en <b>{groupName}</b> (<code>#{id}</code>)\n" +
    "Rival: {opponent}\n" +
    "Sala: <code>#{code}</code></blockquote>\n\n" +
    "¡Toca abajo en los próximos 3 minutos para entrar y combatir!",
  "tournament.noneSelected": "<i>Ninguno seleccionado aún.</i>",
  "tournament.leadTag": " (Líder)",
  "tournament.dmCustomPrompt":
    "🎯 <b>Elige tu equipo del torneo</b> (<code>#{id}</code> {format})\n" +
    "Toca hasta <b>{maxSize}</b> Pokémon de tu equipo activo (el primero será tu líder):\n\n" +
    "<blockquote>{pickedList}</blockquote>",
  "tournament.upNextDm":
    "🔜 <b>¡Te toca pronto!</b>\n" +
    "Avanzaste a <b>{title}</b> en <b>{groupName}</b> (<code>#{id}</code>).\n\n" +
    "Prepárate: recibirás aquí el enlace de la Arena en cuanto tu rival termine su combate.",
  "tournament.walkoverSuffix": " por walkover",
  "tournament.matchFinishedGroup": "✅ {title}: ¡<b>{winner}</b> avanza{suffix}!",
  "tournament.championPrizeLine": "\n🎁 <b>Premio de campeón:</b> {items}\n",
  "tournament.championAnnouncement":
    "👑 <b>¡CAMPEÓN DEL TORNEO!</b> 👑\n\n" +
    "¡Felicidades a {champion} por ganar el Torneo <code>#{id}</code> ({format})!" +
    "{rewardLine}\n" +
    "{bracket}",
  "tournament.registrationExpired":
    "⌛ La inscripción del Torneo <code>#{id}</code> expiró sin suficientes jugadores con equipo confirmado.",
  "tournament.checkInTimeoutAdmin":
    "⏳ Expiró el check-in del combate <code>#{code}</code> sin jugadores presentes. Un administrador del grupo puede otorgar un walkover usando los botones del combate.",

  // Tournament Keyboards
  "tournament.btnSetupPlayers": "{size} Jugadores ({format})",
  "tournament.btnJoin": "✅ Unirse",
  "tournament.btnLeave": "🚪 Salir",
  "tournament.btnStartEarly": "🚀 Iniciar ahora",
  "tournament.btnCancel": "❌ Cancelar",
  "tournament.btnDeclareDm": "🔒 Declarar equipo en DM",
  "tournament.btnUseActiveParty": "🎒 Usar equipo activo actual",
  "tournament.btnPickCustom": "🎯 Elegir equipo personalizado",
  "tournament.btnLockTeam": "🔒 Confirmar equipo ({selected}/{maxSize})",
  "tournament.btnBack": "⬅️ Volver",
  "tournament.btnOpenMatch": "⚔️ Abrir combate en Arena",
  "tournament.btnWalkover": "🏆 Walkover @{username}",

  // Tournament Command / Callback Feedback
  "tournament.noLongerAccepting": "⌛ Ese torneo ya no acepta declaraciones de equipo.",
  "tournament.joinFailed": "No se pudo unir al torneo.",
  "tournament.requiresMiniApp":
    "🏟️ Los torneos grupales requieren tener habilitada la Mini App Arena.",
  "tournament.groupOnly":
    "🏟️ ¡Los torneos se organizan en grupos de Telegram!\nAñádeme a un grupo y pide a un administrador que ejecute <code>/torneo</code>.",
  "tournament.noActiveStatus": "No hay ningún torneo activo en este grupo en este momento.",
  "tournament.noActiveCancel": "No hay ningún torneo activo para cancelar en este grupo.",
  "tournament.cancelledByAdmin":
    "❌ El Torneo <code>#{id}</code> fue cancelado por un administrador.",
  "tournament.noActiveStart": "No hay ningún torneo activo en fase de inscripción.",
  "tournament.startFailed": "No se pudo iniciar el torneo.",
  "tournament.hostPrompt":
    "🏟️ <b>Crear un Torneo Grupal</b>\nSelecciona el tamaño del bracket y el formato de combate:",
  "tournament.usage":
    "Uso: <code>/torneo [4|8] [3v3|6v6]</code> o <code>/torneo estado|iniciar|cancelar</code>",
  "tournament.createFailed": "No se pudo crear el torneo.",
  "tournament.createdAlert": "🏟️ ¡Torneo creado!",
  "tournament.registerInDmAlert": "¡Debes registrarte primero con /registrarse en mensaje privado!",
  "tournament.joinedDmSentAlert":
    "✅ ¡Inscrito! Revisa tu chat privado conmigo para declarar y bloquear tu equipo.",
  "tournament.joinedDmFallbackAlert":
    "✅ ¡Inscrito! Toca '🔒 Declarar equipo en DM' abajo para confirmar tu equipo en privado.",
  "tournament.leftAlert": "🚪 Saliste del torneo.",
  "tournament.leaveFailed": "No se pudo salir del torneo.",
  "tournament.startedAlert": "🚀 ¡Torneo iniciado!",
  "tournament.startAlertFailed": "No se pudo iniciar el torneo.",
  "tournament.cancelledAlert": "❌ Torneo cancelado.",
  "tournament.cancelFailed": "No se pudo cancelar el torneo.",
  "tournament.notFoundOrExpired": "Torneo no encontrado o expirado.",
  "tournament.notRegisteredAlert": "No estás registrado.",
  "tournament.labelActiveParty": "Equipo activo",
  "tournament.labelPreset": "Preset: {name}",
  "tournament.labelCustomSelection": "Selección personalizada",
  "tournament.teamLockedAlert": "🔒 ¡Equipo bloqueado para el torneo!",
  "tournament.presetLockedAlert": '🔒 ¡Preset "{name}" bloqueado!',
  "tournament.customTeamLockedAlert": "🔒 ¡Equipo personalizado bloqueado!",
  "tournament.teamLockedMessage":
    "🔒 <b>¡Equipo confirmado!</b> ({label})\n\nTus {count} Pokémon quedaron fijados para el Torneo <code>#{id}</code>. Te avisaré por aquí cuando tu combate esté listo.",
  "tournament.lockFailed": "No se pudo bloquear el equipo.",
  "tournament.lockPresetFailed": "No se pudo bloquear el preset.",
  "tournament.lockCustomFailed": "No se pudo bloquear el equipo personalizado.",
  "tournament.presetNotFound": "Preset de equipo no encontrado.",
  "tournament.declarationClosed": "La declaración de equipos está cerrada.",
  "tournament.activePartyEmpty": "¡Tu equipo activo está vacío!",
  "tournament.maxPickAlert": "Puedes elegir como máximo {maxSize} Pokémon para {format}.",
  "tournament.pickAtLeastOne": "¡Selecciona al menos 1 Pokémon primero!",
  "tournament.walkoverRecorded": "🏆 ¡Walkover registrado!",
  "tournament.walkoverFailed": "No se pudo registrar el walkover.",

  // TournamentError codes
  "tournament.err.tournament_exists":
    "Este grupo ya tiene un torneo activo en inscripción o en curso.",
  "tournament.err.tournament_not_found": "Torneo no encontrado o expirado.",
  "tournament.err.invalid_state": "Esta acción no es válida en el estado actual del torneo.",
  "tournament.err.invalid_size": "El tamaño del torneo debe ser de 4 u 8 jugadores.",
  "tournament.err.invalid_format": "El formato debe ser 3v3 o 6v6.",
  "tournament.err.tournament_full": "Este torneo ya está lleno.",
  "tournament.err.already_joined": "Ya estás inscrito en este torneo.",
  "tournament.err.not_joined": "No estás registrado en este torneo.",
  "tournament.err.empty_party": "Mueve al menos un Pokémon a tu equipo activo primero.",
  "tournament.err.not_enough_players":
    "Se necesitan al menos 4 jugadores con equipo confirmado para iniciar.",
  "tournament.err.invalid_team": "El equipo seleccionado no coincide con el formato del torneo.",
  "tournament.err.pokemon_not_owned": "No posees todos los Pokémon seleccionados.",
  "tournament.err.match_not_found": "Combate de torneo no encontrado.",
  "tournament.err.invalid_winner": "El ganador debe ser uno de los jugadores programados.",
};
