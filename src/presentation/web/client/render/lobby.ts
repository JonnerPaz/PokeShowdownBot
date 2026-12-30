import type {
  ArenaParticipantDto,
  ArenaRoomDto,
} from "../../../../features/arena/arena.serializer.js";
import type { SerializedPokemon, SerializedProfile } from "../../serialize.js";
import { escapeHtml, spriteImg, typeChips } from "../dom.js";
import type { Translator } from "../i18n.js";
import { uiIcon } from "../icons.js";
import type { AppState } from "../types.js";
import { typeHexColor } from "../vfx.js";

import { myTelegramId, renderConfirm } from "./shared.js";

function renderParticipantSlot(
  participant: ArenaParticipantDto,
  isMe: boolean,
  t: Translator,
): string {
  const team = participant.team;
  const role = isMe ? t("you") : t("rival");
  const status = participant.hasPicked ? `${t("ready")} (${team.length})` : "...";

  return `<article class="slot ${isMe ? "is-me" : ""}">
    <div class="slot-head">
      <span class="slot-role">${escapeHtml(role)}</span>
      <span class="slot-status ${participant.hasPicked ? "ready" : ""}">${escapeHtml(status)}</span>
    </div>
    <div class="slot-name">@${escapeHtml(participant.username)}</div>
    ${
      team.length > 0
        ? `<div class="slot-team">${team
            .map((mon) => spriteImg(mon.spriteUrl, mon.name, "slot-mini-sprite"))
            .join("")}</div>`
        : `<div class="slot-placeholder" aria-hidden="true">${uiIcon("pokeball", "slot-ball")}</div>`
    }
  </article>`;
}

function renderPartyCard(
  pokemon: SerializedPokemon,
  selectionOrder: number,
  state: AppState,
  t: Translator,
): string {
  if (pokemon.id === null) return "";

  const name = pokemon.nickname ?? pokemon.name;
  const source = pokemon.isShiny ? pokemon.sprites.frontShiny : pokemon.sprites.frontDefault;
  const level = Math.min(100, 20 + pokemon.timesCaught * 5);
  const isSelected = selectionOrder !== -1;
  const badgeText = selectionOrder === 0 ? `1 · ${t("leadBadge")}` : `#${selectionOrder + 1}`;
  const accent = typeHexColor(pokemon.types[0]);

  return `<button
      type="button"
      class="party-card ${isSelected ? "selected" : ""}"
      style="--card-accent: ${accent}"
      data-command="toggle-pick"
      data-pokemon-id="${pokemon.id}"
      ${state.busy ? "disabled" : ""}
      aria-pressed="${isSelected}"
      title="${escapeHtml(name)}"
    >
      <div class="party-card-stage">
        ${spriteImg(source, name, "party-sprite")}
      </div>
      <span class="party-name">${pokemon.isShiny ? "&#10022; " : ""}${escapeHtml(name)}</span>
      <span class="party-level">Lv.${level}</span>
      <span class="party-types">${typeChips(pokemon.types)}</span>
      ${isSelected ? `<span class="party-check">${escapeHtml(badgeText)}</span>` : ""}
    </button>`;
}

function renderPartyPicker(
  state: AppState,
  room: ArenaRoomDto,
  profile: SerializedProfile,
  t: Translator,
): string {
  const maxTeam = room.format === "6v6" ? 6 : 3;
  const maxSelectable = Math.min(maxTeam, profile.party.length);
  const selectedIds = state.draftTeamIds;

  const cards = profile.party.map((pokemon) => {
    const order = pokemon.id !== null ? selectedIds.indexOf(pokemon.id) : -1;
    return renderPartyCard(pokemon, order, state, t);
  });

  const canConfirm = selectedIds.length >= 1 && selectedIds.length <= maxTeam && !state.busy;
  const presetChips = state.presets
    .map((preset) => {
      if (preset.id === null) return "";
      return `<button type="button" class="btn btn-secondary" data-command="apply-preset" data-preset-id="${preset.id}" ${state.busy ? "disabled" : ""}>${escapeHtml(preset.name)} (${preset.format})</button>`;
    })
    .join("");
  const canSavePreset = selectedIds.length >= 1 && state.presets.length < 3 && !state.busy;
  const presetsBar =
    presetChips || canSavePreset
      ? `<div class="preset-bar">
          <span class="muted">${escapeHtml(t("presetsLabel"))}:</span>
          <div class="btn-row">
            ${presetChips}
            ${canSavePreset ? `<button type="button" class="btn btn-secondary" data-command="save-preset">${escapeHtml(t("presetSaveBtn"))}</button>` : ""}
          </div>
        </div>`
      : "";

  return `<section class="rpg-box">
    <h2>${escapeHtml(t("pickTeam", { max: maxSelectable }))}</h2>
    <p class="muted">${escapeHtml(t("pickTeamHint"))}</p>
    ${presetsBar}
    <div class="party-grid">${cards.join("")}</div>
    <div class="team-confirm-bar">
      <button type="button" class="btn btn-primary btn-block" data-command="confirm-team" ${canConfirm ? "" : "disabled"}>
        ${escapeHtml(t("confirmTeam", { count: selectedIds.length, max: maxSelectable }))}
      </button>
    </div>
  </section>`;
}

export function renderLobby(state: AppState, room: ArenaRoomDto, t: Translator): string {
  const myId = myTelegramId(state);
  const isSpectator = !room.participants.some((participant) => participant.telegramId === myId);
  const isTournament = room.tournamentId !== null;
  const me = isSpectator
    ? (room.participants[0] ?? null)
    : (room.participants.find((participant) => participant.telegramId === myId) ?? null);
  const rival = isSpectator
    ? (room.participants[1] ?? null)
    : (room.participants.find((participant) => participant.telegramId !== myId) ?? null);
  const hint = isTournament
    ? t("tournamentLockedHint")
    : room.participants.length < 2
      ? t("waitingRival")
      : t("waitingPicks");

  const headerCard = isTournament
    ? `<section class="rpg-box code-card">
          <div class="code-strip">
            <div>
              <div class="room-code">${escapeHtml(room.code)}</div>
              <p class="code-meta">${escapeHtml(t("tournamentBadge"))} · ${escapeHtml(room.format)}${isSpectator ? ` · ${escapeHtml(t("spectatorBadge"))}` : ""}</p>
            </div>
          </div>
        </section>`
    : room.mode === "cpu"
      ? `<section class="rpg-box code-card is-cpu">
          <p class="code-meta">${uiIcon("cpu", "tiny-icon")} ${escapeHtml(t("practiceCpuBadge"))} · ${escapeHtml(room.format)}</p>
        </section>`
      : `<section class="rpg-box code-card">
          <div class="code-strip">
            <div>
              <div class="room-code">${escapeHtml(room.code)}</div>
              <p class="code-meta">${escapeHtml(t("roomCode"))} · ${escapeHtml(room.format)}${isSpectator ? ` · ${escapeHtml(t("spectatorBadge"))}` : ""}</p>
            </div>
            <div class="code-actions">
              <button type="button" class="btn btn-small btn-ghost" data-command="copy-code">${uiIcon(state.copiedCode ? "check" : "copy", "btn-icon")} ${escapeHtml(state.copiedCode ? t("copied") : t("copyCode"))}</button>
              <button type="button" class="btn btn-small btn-primary" data-command="share">${uiIcon("share", "btn-icon")} ${escapeHtml(t("shareInvite"))}</button>
            </div>
          </div>
        </section>`;

  return `${headerCard}

    <section class="duel-slots">
      ${me ? renderParticipantSlot(me, !isSpectator, t) : ""}
      <div class="vs-medallion" aria-hidden="true">VS</div>
      ${
        rival
          ? renderParticipantSlot(rival, false, t)
          : `<article class="slot empty">
              <span class="slot-role">${escapeHtml(t("rival"))}</span>
              <p>${escapeHtml(t("waitingRival"))}</p>
              ${
                !isSpectator && !isTournament && room.mode === "pvp"
                  ? `<button type="button" class="btn btn-small btn-cpu" data-command="switch-to-cpu" ${state.busy ? "disabled" : ""}>${uiIcon("cpu", "btn-icon")} ${escapeHtml(t("practiceCpu"))}</button>`
                  : ""
              }
            </article>`
      }
    </section>

    ${!isSpectator && !isTournament && state.profile ? renderPartyPicker(state, room, state.profile, t) : ""}

    <p class="muted center">${escapeHtml(hint)}</p>

    <div class="footer-actions">
      ${
        isSpectator
          ? `<button type="button" class="btn btn-ghost btn-block" data-command="leave-spectate" ${state.busy ? "disabled" : ""}>${escapeHtml(t("leaveSpectate"))}</button>`
          : `<button type="button" class="btn btn-ghost btn-block" data-command="leave" ${state.busy ? "disabled" : ""}>${escapeHtml(t("leaveRoom"))}</button>`
      }
    </div>
    ${!isSpectator && state.confirmLeave ? renderConfirm(t("leaveConfirm"), "leave-confirm", "leave-cancel", t("leave"), t("cancel"), state.busy) : ""}`;
}
