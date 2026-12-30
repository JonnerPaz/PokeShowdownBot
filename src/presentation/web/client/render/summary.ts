import type { BattleRewardGrant } from "../../../../domain/battle/battleRewards.js";
import type { ArenaRoomDto } from "../../../../features/arena/arena.serializer.js";
import { escapeHtml, spriteImg } from "../dom.js";
import type { Translator } from "../i18n.js";
import { uiIcon } from "../icons.js";
import type { AppState } from "../types.js";

import { myTelegramId, REASON_KEYS } from "./shared.js";

function renderVictoryRewards(reward: BattleRewardGrant | null, t: Translator): string {
  if (!reward) return "";

  if (!reward.granted) {
    if (reward.skipReason === "daily_cap") {
      return `<div class="reward-note">${escapeHtml(t("rewardSkippedCap", { count: reward.dailyCount, cap: reward.dailyCap }))}</div>`;
    }
    if (reward.skipReason === "early_forfeit") {
      return `<div class="reward-note">${escapeHtml(t("rewardSkippedForfeit"))}</div>`;
    }
    if (reward.skipReason === "pair_cooldown") {
      return `<div class="reward-note">${escapeHtml(t("rewardSkippedCooldown"))}</div>`;
    }
    return "";
  }

  const chips: string[] = [];
  if (reward.balls.pokeballs > 0) {
    chips.push(
      `<span class="reward-chip is-pokeball"><span class="ball-dot"></span>+${reward.balls.pokeballs} ${escapeHtml(t("rewardPokeball"))}</span>`,
    );
  }
  if (reward.balls.greatballs > 0) {
    chips.push(
      `<span class="reward-chip is-greatball"><span class="ball-dot"></span>+${reward.balls.greatballs} ${escapeHtml(t("rewardGreatball"))}</span>`,
    );
  }
  if (reward.balls.ultraballs > 0) {
    chips.push(
      `<span class="reward-chip is-ultraball"><span class="ball-dot"></span>+${reward.balls.ultraballs} ${escapeHtml(t("rewardUltraball"))}</span>`,
    );
  }
  if (reward.balls.masterballs > 0) {
    chips.push(
      `<span class="reward-chip is-masterball"><span class="ball-dot"></span>+${reward.balls.masterballs} ${escapeHtml(t("rewardMasterball"))}</span>`,
    );
  }
  if (reward.mvpCatchBoost > 0 && reward.mvpPokemonName) {
    chips.push(
      `<span class="reward-chip is-mvp">${uiIcon("sparkle", "tiny-icon")} ${escapeHtml(t("rewardMvpBoost", { boost: reward.mvpCatchBoost, pokemon: reward.mvpPokemonName }))}</span>`,
    );
  }

  const milestone = reward.milestoneWins
    ? `<div class="reward-milestone">${uiIcon("trophy", "tiny-icon")} ${escapeHtml(t("rewardMilestone", { wins: reward.milestoneWins }))}</div>`
    : "";

  return `<div class="reward-box">
    <div class="reward-head">
      <span class="pixel-label">${escapeHtml(t("rewardsTitle"))}</span>
      <span class="reward-daily">${escapeHtml(t("rewardDailyProgress", { count: reward.dailyCount, cap: reward.dailyCap }))}</span>
    </div>
    ${milestone}
    <div class="reward-chips">${chips.join("")}</div>
  </div>`;
}

export function renderFinished(state: AppState, room: ArenaRoomDto, t: Translator): string {
  const myId = myTelegramId(state);
  const isSpectator = !room.participants.some((participant) => participant.telegramId === myId);
  const winnerId = room.result?.winnerTelegramId ?? null;
  const outcome =
    winnerId === null ? "draw" : isSpectator ? "victory" : winnerId === myId ? "victory" : "defeat";
  const iconName = outcome === "victory" ? "trophy" : outcome === "defeat" ? "skull" : "handshake";
  const reasonKey = room.result ? REASON_KEYS[room.result.reason] : "reasonKnockout";
  const battle = room.battle;

  const winnerTrainer =
    battle && winnerId
      ? battle.trainerA.telegramId === winnerId
        ? battle.trainerA
        : battle.trainerB
      : null;

  const spotlightMon =
    winnerTrainer?.team.find((mon) => mon.currentHp > 0) ?? winnerTrainer?.pokemon ?? null;
  const aliveCount = winnerTrainer
    ? winnerTrainer.team.filter((mon) => mon.currentHp > 0).length
    : 0;

  const confetti =
    outcome === "victory"
      ? `<div class="confetti-burst" aria-hidden="true">${"<span></span>".repeat(12)}</div>`
      : "";

  const spotlight =
    spotlightMon && winnerTrainer
      ? `<div class="winner-spotlight">
          <div class="battle-pad is-spotlight" aria-hidden="true"></div>
          ${spriteImg(spotlightMon.spriteUrl, spotlightMon.name, "spotlight-sprite")}
          <div class="spotlight-caption">
            <strong>@${escapeHtml(winnerTrainer.name)}</strong>
            <span>${escapeHtml(spotlightMon.name)} · Lv.${spotlightMon.level}</span>
          </div>
        </div>`
      : "";

  const recap = battle
    ? `<dl class="recap-strip">
        <div><dt>${battle.turnCount}</dt><dd>${escapeHtml(t("turnsPlayed"))}</dd></div>
        ${winnerTrainer ? `<div><dt>${aliveCount}/${winnerTrainer.team.length}</dt><dd>${escapeHtml(t("remainingTeam"))}</dd></div>` : ""}
        <div><dt>${escapeHtml(room.format)}</dt><dd>${escapeHtml(t("formatLabel"))}</dd></div>
      </dl>`
    : "";

  const rewardsPanel =
    !isSpectator && winnerId !== null && winnerId === myId
      ? renderVictoryRewards(room.result?.reward ?? null, t)
      : "";

  const isTournament = room.tournamentId !== null;
  const rematchLabel = room.rematchCode ? t("rematchPending") : t("rematch");

  return `<section class="rpg-box result-card ${outcome}">
      ${confetti}
      <div class="result-icon" aria-hidden="true">${uiIcon(iconName, "result-svg")}</div>
      <h2>${escapeHtml(t(outcome))}</h2>
      <p class="muted">${escapeHtml(t(reasonKey))}</p>
      ${spotlight}
      ${rewardsPanel}
      ${recap}
      ${isTournament ? `<p class="muted center">${escapeHtml(t("tournamentFinishedHint"))}</p>` : ""}
    </section>
    <div class="footer-actions">
      ${!isSpectator && !isTournament && battle ? `<button type="button" class="btn btn-primary btn-block" data-command="rematch" ${state.busy ? "disabled" : ""}>${escapeHtml(rematchLabel)}</button>` : ""}
      ${!isSpectator && !isTournament ? `<button type="button" class="btn ${battle ? "btn-secondary" : "btn-primary"} btn-block" data-command="play-again" ${state.busy ? "disabled" : ""}>${escapeHtml(t("playAgain"))}</button>` : ""}
      <button type="button" class="btn btn-ghost btn-block" data-command="home">${escapeHtml(t("backHome"))}</button>
    </div>`;
}
