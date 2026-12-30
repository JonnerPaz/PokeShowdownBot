import type { StatStageKey, StatusCondition } from "../../../../domain/battle/types.js";
import type { ArenaLogDto, ArenaRoomDto } from "../../../../features/arena/arena.serializer.js";
import type { ArenaFinishReason } from "../../../../features/arena/arena.types.js";
import { escapeHtml, stripBattleMarkdown } from "../dom.js";
import type { TranslationKey, Translator } from "../i18n.js";
import { uiIcon } from "../icons.js";
import { formatBattleEventCaption } from "../playback.js";
import type { AppState } from "../types.js";

export const REASON_KEYS: Record<ArenaFinishReason, TranslationKey> = {
  knockout: "reasonKnockout",
  forfeit: "reasonForfeit",
  abandoned: "reasonAbandoned",
  turn_limit: "reasonTurnLimit",
};

export const LOG_ICONS: Record<string, string> = {
  move: "&#9876;",
  switch: "&#8644;",
  status: "&#10022;",
  timeout: "&#9201;",
  system: "&#9670;",
};

export const STATUS_BADGE: Record<StatusCondition, { label: string; cls: string }> = {
  burn: { label: "BRN", cls: "status-brn" },
  paralysis: { label: "PAR", cls: "status-par" },
  poison: { label: "PSN", cls: "status-psn" },
  sleep: { label: "SLP", cls: "status-slp" },
  freeze: { label: "FRZ", cls: "status-frz" },
};

export const STAGE_LABELS: Record<StatStageKey, string> = {
  attack: "ATK",
  defense: "DEF",
  specialAttack: "SpA",
  specialDefense: "SpD",
  speed: "SPE",
};

export function myTelegramId(state: AppState): string | null {
  return state.profile?.user.telegramId ?? null;
}

export function renderLoading(t: Translator): string {
  return `<div class="app-shell"><main class="screen"><section class="rpg-box loading-card">
    <div class="pokeball-loader" aria-hidden="true"></div>
    <p class="pixel-label">${escapeHtml(t("loading"))}</p>
  </section></main></div>`;
}

export function renderError(state: AppState, t: Translator): string {
  const retry = state.retryable
    ? `<button type="button" class="btn btn-primary btn-block" data-command="retry">${escapeHtml(t("retry"))}</button>`
    : "";

  return `<div class="app-shell"><main class="screen"><section class="rpg-box fatal">
    <div class="fatal-icon" aria-hidden="true">!</div>
    <h2>${escapeHtml(t("appTitle"))}</h2>
    <p>${escapeHtml(state.error ?? t("noticeError"))}</p>
    ${retry}
  </section></main></div>`;
}

function connectionBadge(state: AppState, t: Translator): string {
  if (state.streamStatus === "off") return "";

  const label =
    state.streamStatus === "live"
      ? t("live")
      : state.streamStatus === "reconnecting"
        ? t("reconnecting")
        : t("connecting");

  return `<span class="connection ${state.streamStatus}"><span class="dot"></span>${escapeHtml(label)}</span>`;
}

function renderNotice(state: AppState): string {
  if (!state.notice) return "";
  return `<div class="notice" role="alert">${escapeHtml(state.notice)}</div>`;
}

export function shell(
  state: AppState,
  t: Translator,
  content: string,
  options: { title: string; subtitle?: string; connection?: boolean; compact?: boolean },
): string {
  const subtitle = options.subtitle
    ? `<p class="topbar-subtitle">${escapeHtml(options.subtitle)}</p>`
    : "";
  const soundLabel = state.soundMuted ? t("soundOff") : t("soundOn");

  return `<div class="app-shell ${options.compact ? "is-battle-shell" : ""}">
    ${state.busy ? '<div class="busy-bar" aria-hidden="true"></div>' : ""}
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">${uiIcon("pokeball", "brand-icon")}</span>
        <div class="brand-copy">
          <h1>${escapeHtml(options.title)}</h1>
          ${subtitle}
        </div>
      </div>
      <div class="topbar-right">
        ${options.connection ? connectionBadge(state, t) : ""}
        <button
          type="button"
          class="icon-pill ${state.soundMuted ? "is-muted" : ""}"
          data-command="sound-toggle"
          title="${escapeHtml(soundLabel)}"
          aria-label="${escapeHtml(soundLabel)}"
          aria-pressed="${!state.soundMuted}"
        >${uiIcon(state.soundMuted ? "soundOff" : "soundOn")}</button>
      </div>
    </header>
    <main class="screen">
      ${renderNotice(state)}
      ${content}
    </main>
  </div>`;
}

export function renderConfirm(
  message: string,
  confirmCommand: string,
  cancelCommand: string,
  confirmLabel: string,
  cancelLabel: string,
  busy: boolean,
): string {
  return `<div class="confirm rpg-box" role="alertdialog">
    <p>${escapeHtml(message)}</p>
    <div class="confirm-actions">
      <button type="button" class="btn btn-small btn-ghost" data-command="${cancelCommand}" ${busy ? "disabled" : ""}>${escapeHtml(cancelLabel)}</button>
      <button type="button" class="btn btn-small btn-danger" data-command="${confirmCommand}" ${busy ? "disabled" : ""}>${escapeHtml(confirmLabel)}</button>
    </div>
  </div>`;
}

export function formatLogEntryText(entry: ArenaLogDto, t: Translator): string {
  if (entry.event) return formatBattleEventCaption(entry.event, t);
  if (entry.eventKey === "battle_started" && entry.params) {
    return t("logBattleStarted", entry.params);
  }
  if (entry.eventKey === "abandoned_win" && entry.params) {
    return t("logAbandonedWin", entry.params);
  }
  if (entry.eventKey === "abandoned_draw") {
    return t("logAbandonedDraw");
  }
  if (entry.eventKey === "timeout_auto" && entry.params) {
    return t("logTimeoutAuto", entry.params);
  }
  return stripBattleMarkdown(entry.message);
}

export function renderLog(room: ArenaRoomDto, t: Translator): string {
  if (room.log.length === 0) {
    return `<p class="muted">${escapeHtml(t("noLog"))}</p>`;
  }

  const entries = room.log
    .slice(-24)
    .map(
      (entry) => `<li class="log-entry ${escapeHtml(entry.action)}">
        <span class="log-icon" aria-hidden="true">${LOG_ICONS[entry.action] ?? "&#9679;"}</span>
        <span class="log-text">${escapeHtml(formatLogEntryText(entry, t))}</span>
      </li>`,
    )
    .join("");

  return `<ol class="battle-log">${entries}</ol>`;
}

export function renderLogDrawer(room: ArenaRoomDto, t: Translator): string {
  return `<div class="log-backdrop" data-command="toggle-log"></div>
  <aside class="log-drawer rpg-box" role="dialog" aria-label="${escapeHtml(t("battleLog"))}">
    <div class="log-drawer-head">
      <h2>${uiIcon("log", "btn-icon")} ${escapeHtml(t("battleLog"))}</h2>
      <button type="button" class="btn btn-small btn-ghost" data-command="toggle-log">${uiIcon("close", "tiny-icon")} ${escapeHtml(t("closeLog"))}</button>
    </div>
    ${renderLog(room, t)}
  </aside>`;
}
