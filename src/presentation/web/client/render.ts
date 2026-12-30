import type { Translator } from "./i18n.js";
import { renderBattle } from "./render/battle.js";
import { renderHome } from "./render/home.js";
import { renderLobby } from "./render/lobby.js";
import { formatLogEntryText, renderError, renderLoading, shell } from "./render/shared.js";
import { renderFinished } from "./render/summary.js";
import type { AppState } from "./types.js";

export { formatLogEntryText, renderLoading };

/**
 * Top-level Mini App screen router delegating to focused per-screen templates
 * under `client/render/` (`home`, `lobby`, `battle`, `summary`, `shared`).
 */
export function renderScreen(state: AppState, t: Translator): string {
  if (state.view === "error") return renderError(state, t);
  if (state.view === "home" || !state.room) return renderHome(state, t);
  return renderRoom(state, t);
}

function renderRoom(state: AppState, t: Translator): string {
  const room = state.room;
  if (!room) return renderHome(state, t);

  const isPlayingFinalRound = room.status === "finished" && state.playback !== null;
  const isBattleView = (room.status === "battle" || isPlayingFinalRound) && room.battle !== null;

  const content =
    room.status === "open"
      ? renderLobby(state, room, t)
      : isBattleView
        ? renderBattle(state, room, t)
        : renderFinished(state, room, t);

  const phaseLabel = room.status === "open" ? t("lobby") : t("battle");
  const spectatorSuffix =
    room.spectatorCount > 0 ? ` · ${t("spectatorsWatching", { count: room.spectatorCount })}` : "";

  return shell(state, t, content, {
    title: `#${room.code}`,
    subtitle: `${phaseLabel} · ${room.format}${spectatorSuffix}`,
    connection: true,
    compact: isBattleView,
  });
}
