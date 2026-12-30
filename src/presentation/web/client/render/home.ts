import type { SerializedBattleMatch, SerializedPokemon } from "../../serialize.js";
import { escapeHtml, initialOf, spriteImg } from "../dom.js";
import type { Translator } from "../i18n.js";
import { uiIcon } from "../icons.js";
import type { AppState } from "../types.js";
import { typeHexColor } from "../vfx.js";

import { renderLoading, shell } from "./shared.js";

function renderPartyDock(party: SerializedPokemon[], t: Translator): string {
  if (party.length === 0) {
    return `<p class="warning">${escapeHtml(t("emptyParty"))}</p>`;
  }

  const slots = Array.from({ length: 6 }, (_, index) => {
    const pokemon = party[index];
    if (!pokemon) {
      return `<div class="dock-slot is-empty" aria-hidden="true"><span class="dock-empty-dot"></span></div>`;
    }
    const name = pokemon.nickname ?? pokemon.name;
    const src = pokemon.isShiny ? pokemon.sprites.frontShiny : pokemon.sprites.frontDefault;
    const level = Math.min(100, 20 + pokemon.timesCaught * 5);
    const primaryColor = typeHexColor(pokemon.types[0]);
    return `<div class="dock-slot" style="--slot-accent: ${primaryColor}" title="${escapeHtml(name)}">
      ${pokemon.isShiny ? `<span class="dock-shiny">${uiIcon("sparkle", "tiny-icon")}</span>` : ""}
      ${spriteImg(src, name, "dock-sprite")}
      <span class="dock-lv">Lv${level}</span>
    </div>`;
  });

  return `<div class="party-dock" aria-label="${escapeHtml(t("party"))}">${slots.join("")}</div>`;
}

function formatTeamList(
  team: Array<{ name: string; nickname?: string | null | undefined; isShiny: boolean }>,
): string {
  return team
    .map((m) => {
      const label = m.nickname ? m.nickname : m.name;
      return `${escapeHtml(label)}${m.isShiny ? " ✨" : ""}`;
    })
    .join(", ");
}

function renderMatchHistoryPanel(state: AppState, t: Translator): string {
  const toggleLabel = state.historyOpen
    ? `▾ ${t("matchHistoryTitle")}`
    : `▸ ${t("matchHistoryTitle")}`;

  if (!state.historyOpen) {
    return `<section class="rpg-box history-box">
      <button type="button" class="btn btn-ghost btn-block" data-command="toggle-history">${escapeHtml(toggleLabel)}</button>
    </section>`;
  }

  let bodyHtml: string;
  if (state.historyLoading && !state.historyMatches) {
    bodyHtml = `<p class="muted center">${escapeHtml(t("matchHistoryLoading"))}</p>`;
  } else if (state.historyError) {
    bodyHtml = `<p class="notice">${escapeHtml(state.historyError)}</p>`;
  } else if (!state.historyMatches || state.historyMatches.length === 0) {
    bodyHtml = `<p class="muted center">${escapeHtml(t("matchHistoryEmpty"))}</p>`;
  } else {
    const items = state.historyMatches.map((match: SerializedBattleMatch) => {
      const badgeKey =
        match.result === "win"
          ? "matchHistoryWin"
          : match.result === "loss"
            ? "matchHistoryLoss"
            : "matchHistoryDraw";
      const badgeClass =
        match.result === "win" ? "is-win" : match.result === "loss" ? "is-loss" : "is-draw";
      const opponent = match.isCpu ? "CPU" : `@${escapeHtml(match.opponentUsername)}`;
      const dateStr = match.finishedAt.slice(0, 10);
      return `<li class="history-item">
        <div class="history-top">
          <span class="history-badge ${badgeClass}">${escapeHtml(t(badgeKey))}</span>
          <strong class="history-vs">vs ${opponent}</strong>
          <span class="history-meta">${escapeHtml(match.format)}${match.isCpu ? " · CPU" : ""} · ${escapeHtml(t("matchHistoryTurns", { turns: match.turnsPlayed }))}</span>
        </div>
        <div class="history-teams">
          <span>${escapeHtml(t("you"))}: ${formatTeamList(match.myTeam)}</span>
          <span>${escapeHtml(t("rival"))}: ${formatTeamList(match.opponentTeam)}</span>
        </div>
        <div class="history-date">${escapeHtml(dateStr)}</div>
      </li>`;
    });
    bodyHtml = `<ul class="history-list">${items.join("")}</ul>`;
  }

  return `<section class="rpg-box history-box">
    <div class="section-head">
      <button type="button" class="btn btn-ghost btn-sm" data-command="toggle-history">${escapeHtml(toggleLabel)}</button>
      <button type="button" class="btn btn-ghost btn-sm" data-command="refresh-history" ${state.historyLoading ? "disabled" : ""}>↻</button>
    </div>
    ${bodyHtml}
  </section>`;
}

export function renderHome(state: AppState, t: Translator): string {
  const profile = state.profile;
  if (!profile) return renderLoading(t);

  const { user, party } = profile;
  const battles = user.wins + user.losses;
  const winRate = battles === 0 ? 0 : Math.round((user.wins / battles) * 100);
  const canCreate = party.length > 0 && !state.busy;

  const modePanel = state.quickMatchQueuedFormat
    ? `<div class="queue-box">
        <div class="radar-spinner" aria-hidden="true">${uiIcon("radar", "radar-icon")}</div>
        <p class="pixel-label">${escapeHtml(t("quickMatchSearching", { format: state.quickMatchQueuedFormat }))}</p>
        <button type="button" class="btn btn-ghost btn-block" data-command="cancel-quick-match" ${state.busy ? "disabled" : ""}>${escapeHtml(t("cancelSearch"))}</button>
      </div>`
    : `<div class="mode-stack">
        <button type="button" class="mode-card is-pvp is-featured" data-command="create" ${canCreate ? "" : "disabled"}>
          <span class="mode-icon">${uiIcon("pvp")}</span>
          <span class="mode-copy">
            <strong>${escapeHtml(t("createRoom"))}</strong>
            <small>${escapeHtml(t("createHintShort"))}</small>
          </span>
          <span class="mode-arrow" aria-hidden="true">&#8250;</span>
        </button>
        <div class="mode-secondary-row">
          <button type="button" class="mode-card is-quick" data-command="quick-match" ${canCreate ? "" : "disabled"}>
            <span class="mode-icon">${uiIcon("radar")}</span>
            <span class="mode-copy">
              <strong>${escapeHtml(t("quickMatch"))}</strong>
              <small>${escapeHtml(t("quickMatchHint"))}</small>
            </span>
          </button>
          <button type="button" class="mode-card is-cpu" data-command="create-cpu" ${canCreate ? "" : "disabled"}>
            <span class="mode-icon">${uiIcon("cpu")}</span>
            <span class="mode-copy">
              <strong>${escapeHtml(t("practiceCpu"))}</strong>
              <small>${escapeHtml(t("practiceCpuHint"))}</small>
            </span>
          </button>
        </div>
      </div>`;

  const content = `<section class="rpg-box trainer-card">
      <div class="trainer-banner">
        <div class="trainer-avatar">${escapeHtml(initialOf(user.username))}</div>
        <div class="trainer-meta">
          <h2>@${escapeHtml(user.username)}</h2>
          <p class="trainer-record">
            <span><strong>${user.wins}</strong> ${escapeHtml(t("wins"))}</span>
            <span class="record-sep" aria-hidden="true">/</span>
            <span><strong>${user.losses}</strong> ${escapeHtml(t("losses"))}</span>
            <span class="record-sep" aria-hidden="true">/</span>
            <span><strong>${winRate}%</strong> ${escapeHtml(t("winRate"))}</span>
          </p>
        </div>
        <div class="trainer-party-count" aria-label="${escapeHtml(t("party"))}">${uiIcon("pokeball", "tiny-icon")} ${party.length}/6</div>
      </div>
      ${renderPartyDock(party, t)}
    </section>

    <section class="rpg-box battle-station">
      <div class="section-head">
        <h2>${escapeHtml(t("formatLabel"))}</h2>
        <div class="format-picker" role="radiogroup" aria-label="${escapeHtml(t("formatLabel"))}">
          <button type="button" class="format-btn ${state.selectedFormat === "3v3" ? "active" : ""}" data-command="format" data-format="3v3" ${state.busy ? "disabled" : ""}>3v3</button>
          <button type="button" class="format-btn ${state.selectedFormat === "6v6" ? "active" : ""}" data-command="format" data-format="6v6" ${state.busy ? "disabled" : ""}>6v6</button>
        </div>
      </div>
      ${modePanel}
      <div class="station-divider" aria-hidden="true"></div>
      <div class="join-section">
        <h3 class="compact-heading">${escapeHtml(t("joinRoom"))}</h3>
        <form class="join-form" data-command="join-form">
          <input
            name="code"
            type="text"
            maxlength="6"
            placeholder="${escapeHtml(t("joinPlaceholder"))}"
            autocomplete="off"
            autocapitalize="characters"
            spellcheck="false"
            aria-label="${escapeHtml(t("joinPlaceholder"))}"
            ${state.busy ? "disabled" : ""}
          >
          <button type="submit" class="btn btn-secondary" ${state.busy ? "disabled" : ""}>${escapeHtml(t("join"))}</button>
        </form>
      </div>
    </section>

    ${renderMatchHistoryPanel(state, t)}`;

  return shell(state, t, content, { title: t("appTitle") });
}
