import { getHeldItemName, isChoiceItem } from "../../../../domain/battle/heldItems.js";
import { getTypeEffectiveness } from "../../../../domain/battle/typeEffectiveness.js";
import type {
  BattleMove,
  BattlePokemonStats,
  BattleWeather,
  SideHazards,
  StatStageKey,
  StatusCondition,
} from "../../../../domain/battle/types.js";
import type {
  ArenaBattleTrainerDto,
  ArenaRoomDto,
} from "../../../../features/arena/arena.serializer.js";
import { escapeHtml, spriteImg, typeChips } from "../dom.js";
import type { Translator } from "../i18n.js";
import { moveCategoryIcon, pokeballIcon, uiIcon } from "../icons.js";
import type { TrainerDisplayOverride } from "../playback.js";
import type { AppState } from "../types.js";
import { type BattleSide, renderStageVfx, type StageVfxCue, typeHexColor } from "../vfx.js";

import {
  myTelegramId,
  renderConfirm,
  renderLog,
  renderLogDrawer,
  STAGE_LABELS,
  STATUS_BADGE,
} from "./shared.js";

function trainersFor(
  trainerA: ArenaBattleTrainerDto,
  trainerB: ArenaBattleTrainerDto,
  myId: string | null,
): { mine: ArenaBattleTrainerDto; rival: ArenaBattleTrainerDto } {
  if (myId && trainerB.telegramId === myId) {
    return { mine: trainerB, rival: trainerA };
  }
  return { mine: trainerA, rival: trainerB };
}

function resolveDisplayPokemon(
  trainer: ArenaBattleTrainerDto,
  override: TrainerDisplayOverride | null,
): {
  pokemon: BattlePokemonStats;
  activeIndex: number;
  currentHp: number;
  maxHp: number;
  status: StatusCondition | null;
  faintedIndices: Set<number>;
} {
  if (!override) {
    const fainted = new Set<number>();
    trainer.team.forEach((mon, idx) => {
      if (mon.currentHp <= 0) fainted.add(idx);
    });
    return {
      pokemon: trainer.pokemon,
      activeIndex: trainer.activeIndex,
      currentHp: trainer.pokemon.currentHp,
      maxHp: trainer.pokemon.maxHp,
      status: trainer.pokemon.status,
      faintedIndices: fainted,
    };
  }

  const activeMon = trainer.team[override.activeIndex] ?? trainer.pokemon;
  return {
    pokemon: activeMon,
    activeIndex: override.activeIndex,
    currentHp: override.currentHp,
    maxHp: override.maxHp,
    status: override.status,
    faintedIndices: new Set(override.faintedIndices),
  };
}

function spriteAnimationClass(
  side: BattleSide,
  vfx: StageVfxCue | null,
  isFainted: boolean,
): string {
  if (vfx) {
    if (vfx.kind === "lunge" && vfx.side === side) return `anim-lunge-${side}`;
    if (vfx.kind === "crit" && vfx.side === side) return "anim-hit anim-crit";
    if (vfx.kind === "hit" && vfx.side === side) return "anim-hit";
    if (vfx.kind === "switch" && vfx.side === side) return "anim-sendout";
    if (vfx.kind === "faint" && vfx.side === side) return "anim-faint";
    if (vfx.kind === "miss" && vfx.side === side) return "anim-dodge";
  }
  if (isFainted) return "is-fainted";
  return `idle-float-${side}`;
}

function renderHudPlate(
  trainer: ArenaBattleTrainerDto,
  side: BattleSide,
  override: TrainerDisplayOverride | null,
  prevHpPct: number | undefined,
  hazards: SideHazards | null,
  t: Translator,
): string {
  const display = resolveDisplayPokemon(trainer, override);
  const { pokemon, currentHp, maxHp, status, activeIndex, faintedIndices } = display;
  const percent = maxHp > 0 ? Math.max(0, Math.min(100, Math.round((currentHp / maxHp) * 100))) : 0;
  const startPercent = prevHpPct !== undefined ? prevHpPct : percent;
  const hpState = percent <= 25 ? "low" : percent <= 50 ? "mid" : "high";

  const pokeballs = trainer.team
    .map((_, idx) => {
      const ballState = faintedIndices.has(idx)
        ? "fainted"
        : idx === activeIndex
          ? "active"
          : "alive";
      return pokeballIcon(ballState);
    })
    .join("");

  const statusPill = status
    ? `<span class="status-pill ${STATUS_BADGE[status].cls}">${STATUS_BADGE[status].label}</span>`
    : "";
  const confusionPill =
    (pokemon.confusionTurns ?? 0) > 0 ? `<span class="status-pill status-cnf">CNF</span>` : "";

  const hazardPills: string[] = [];
  if (hazards?.stealthRock) {
    hazardPills.push(`<span class="hazard-chip">${escapeHtml(t("hazardStealthRock"))}</span>`);
  }
  if (hazards && hazards.spikes > 0) {
    hazardPills.push(
      `<span class="hazard-chip">${escapeHtml(t("hazardSpikes", { layers: hazards.spikes }))}</span>`,
    );
  }

  const stagePills = (Object.keys(STAGE_LABELS) as StatStageKey[])
    .filter((key) => pokemon.stages[key] !== 0)
    .map((key) => {
      const val = pokemon.stages[key];
      const sign = val > 0 ? `+${val}` : String(val);
      return `<span class="stage-chip ${val > 0 ? "stage-up" : "stage-down"}">${sign}${STAGE_LABELS[key]}</span>`;
    })
    .join("");

  const hpText = side === "mine" ? `${currentHp}/${maxHp}` : `${percent}%`;
  const activeTags = `${statusPill}${confusionPill}${hazardPills.join("")}${stagePills}`;

  return `<article
    class="hud-plate is-${side}"
    data-command="inspect-stats"
    data-side="${side}"
    role="button"
    tabindex="0"
    aria-label="${escapeHtml(`${pokemon.name} — ${t("inspectStats")}`)}"
  >
    <div class="hud-top">
      <div class="hud-identity">
        <strong class="hud-name">${pokemon.isShiny ? "&#10022;" : ""}${escapeHtml(pokemon.name)}</strong>
        <span class="hud-lv">Lv${pokemon.level}</span>
      </div>
      <span class="hud-info-btn" aria-hidden="true">${uiIcon("info", "tiny-icon")}</span>
    </div>
    <div class="hud-sub">
      <span class="hud-trainer">@${escapeHtml(trainer.name)}</span>
      <span class="hud-balls" aria-hidden="true">${pokeballs}</span>
    </div>
    <div class="hp-bar-shell">
      <span class="hp-tag">${escapeHtml(t("hp"))}</span>
      <div class="hp-track">
        <div class="hp-trail" style="width: ${startPercent}%" data-target-width="${percent}"></div>
        <div class="hp-fill ${hpState}" style="width: ${startPercent}%" data-target-width="${percent}"></div>
      </div>
      <span class="hp-numbers">${hpText}</span>
    </div>
    ${activeTags ? `<div class="hud-tags">${activeTags}</div>` : ""}
  </article>`;
}

function renderWeatherPill(weather: BattleWeather | null | undefined, t: Translator): string {
  if (!weather) return "";
  const label =
    weather.type === "sun"
      ? t("weatherSun")
      : weather.type === "rain"
        ? t("weatherRain")
        : weather.type === "sand"
          ? t("weatherSand")
          : t("weatherSnow");
  return `<div class="weather-pill is-${weather.type}">${escapeHtml(label)} · ${weather.turnsLeft}t</div>`;
}

function renderStatsPopover(
  trainer: ArenaBattleTrainerDto,
  side: BattleSide,
  t: Translator,
): string {
  const mon = trainer.pokemon;
  const itemText =
    mon.heldItem && !mon.heldItemConsumed
      ? ` · ${t("itemLabel")}: ${getHeldItemName(mon.heldItem)}`
      : "";
  return `<div class="stats-popover side-${side}" role="dialog" aria-label="${escapeHtml(mon.name)}">
    <div class="popover-head">
      <div>
        <strong>${escapeHtml(mon.name)}</strong>
        <span class="popover-ability">${escapeHtml(t("abilityLabel"))}: ${escapeHtml(mon.ability)}${escapeHtml(itemText)}</span>
      </div>
      <button type="button" class="popover-close" data-command="inspect-stats" data-side="${side}" aria-label="${escapeHtml(t("closeLog"))}">${uiIcon("close", "tiny-icon")}</button>
    </div>
    <div class="popover-types">${typeChips(mon.types)}</div>
    <dl class="popover-stats">
      <div><dt>${escapeHtml(t("statAtk"))}</dt><dd>${mon.attack}</dd></div>
      <div><dt>${escapeHtml(t("statDef"))}</dt><dd>${mon.defense}</dd></div>
      <div><dt>${escapeHtml(t("statSpa"))}</dt><dd>${mon.specialAttack}</dd></div>
      <div><dt>${escapeHtml(t("statSpd"))}</dt><dd>${mon.specialDefense}</dd></div>
      <div><dt>${escapeHtml(t("statSpe"))}</dt><dd>${mon.speed}</dd></div>
    </dl>
  </div>`;
}

function renderMoveButton(
  move: BattleMove,
  index: number,
  rivalActive: BattlePokemonStats,
  disabled: boolean,
  t: Translator,
): string {
  const typeColor = typeHexColor(move.type);
  let effBadge = "";
  if (move.category !== "status") {
    const mult = getTypeEffectiveness(move.type, rivalActive.types);
    if (mult >= 2) effBadge = `<span class="eff-badge eff-super">${mult}x</span>`;
    else if (mult === 0) effBadge = `<span class="eff-badge eff-zero">0x</span>`;
    else if (mult < 1) effBadge = `<span class="eff-badge eff-resist">${mult}x</span>`;
  }

  const powerMeta = move.category === "status" ? "—" : `${t("powerShort")} ${move.power}`;
  const isOutOfPp = move.pp <= 0;

  return `<button
      type="button"
      class="move-card"
      style="--move-accent: ${typeColor}"
      data-move-index="${index}"
      ${disabled || isOutOfPp ? "disabled" : ""}
    >
      <div class="move-top">
        <span class="move-name">${escapeHtml(move.name)}</span>
        ${effBadge}
      </div>
      <div class="move-bottom">
        <span class="move-type-group">
          <span class="type" data-type="${escapeHtml(move.type)}">${escapeHtml(move.type)}</span>
          ${moveCategoryIcon(move.category)}
        </span>
        <span class="move-meta">${escapeHtml(powerMeta)} · ${move.pp}/${move.maxPp}</span>
      </div>
    </button>`;
}

function renderBenchSwitcher(
  mine: ArenaBattleTrainerDto,
  disabled: boolean,
  t: Translator,
): string {
  const bench = mine.team
    .map((mon, idx) => ({ mon, idx }))
    .filter(({ idx }) => idx !== mine.activeIndex);

  if (bench.length === 0) {
    return `<p class="muted center">${escapeHtml(t("noBenchAvailable"))}</p>`;
  }

  const hasHealthy = bench.some(({ mon }) => mon.currentHp > 0);
  if (!hasHealthy) {
    return `<p class="muted center">${escapeHtml(t("noBenchAvailable"))}</p>`;
  }

  const items = bench
    .map(({ mon, idx }) => {
      const fainted = mon.currentHp <= 0;
      const hpPct = mon.maxHp > 0 ? Math.round((mon.currentHp / mon.maxHp) * 100) : 0;
      const hpState = hpPct <= 25 ? "low" : hpPct <= 50 ? "mid" : "high";
      const statusBadge = mon.status
        ? `<span class="status-pill ${STATUS_BADGE[mon.status].cls}">${STATUS_BADGE[mon.status].label}</span>`
        : "";
      return `<button
        type="button"
        class="bench-btn ${fainted ? "fainted" : ""}"
        data-switch-index="${idx}"
        ${disabled || fainted ? "disabled" : ""}
      >
        ${spriteImg(mon.spriteUrl, mon.name, "bench-sprite")}
        <div class="bench-info">
          <div class="bench-row">
            <strong>${escapeHtml(mon.name)}</strong>
            <span class="bench-lv">Lv${mon.level}</span>
          </div>
          <div class="bench-hp-row">
            <div class="mini-hp-track"><div class="mini-hp-fill ${hpState}" style="width: ${hpPct}%"></div></div>
            <span>${hpPct}%</span>
            ${statusBadge}
          </div>
        </div>
      </button>`;
    })
    .join("");

  return `<div class="bench-grid">${items}</div>`;
}

function renderCommandDeck(
  mine: ArenaBattleTrainerDto,
  rival: ArenaBattleTrainerDto,
  activeTab: "fight" | "switch",
  movesDisabled: boolean,
  switchDisabled: boolean,
  forcedSwitch: boolean,
  t: Translator,
): string {
  const lockedId =
    isChoiceItem(mine.pokemon.heldItem) && !mine.pokemon.heldItemConsumed
      ? (mine.pokemon.lockedMoveId ?? null)
      : null;
  const moveButtons = mine.pokemon.moves
    .map((move, idx) =>
      renderMoveButton(
        move,
        idx,
        rival.pokemon,
        movesDisabled || (lockedId !== null && move.id !== lockedId),
        t,
      ),
    )
    .join("");

  const healthyBenchCount = mine.team.filter(
    (mon, idx) => idx !== mine.activeIndex && mon.currentHp > 0,
  ).length;

  return `<section class="command-deck ${forcedSwitch ? "is-forced-switch" : ""}">
    <div class="deck-tabs" role="tablist">
      <button
        type="button"
        role="tab"
        class="deck-tab is-fight ${activeTab === "fight" ? "active" : ""}"
        data-command="battle-tab"
        data-tab="fight"
        aria-selected="${activeTab === "fight"}"
        ${forcedSwitch ? "disabled" : ""}
      >${uiIcon("sword", "btn-icon")} ${escapeHtml(t("tabFight"))}</button>
      <button
        type="button"
        role="tab"
        class="deck-tab is-switch ${activeTab === "switch" ? "active" : ""}"
        data-command="battle-tab"
        data-tab="switch"
        aria-selected="${activeTab === "switch"}"
      >${uiIcon("switch", "btn-icon")} ${escapeHtml(t("tabSwitch"))} <span class="tab-count">${healthyBenchCount}</span></button>
    </div>
    <div class="deck-body">
      ${
        activeTab === "fight"
          ? `<div class="moves-grid" aria-label="${escapeHtml(t("movesHeading"))}">${moveButtons}</div>`
          : renderBenchSwitcher(mine, switchDisabled, t)
      }
    </div>
  </section>`;
}

export function renderBattle(state: AppState, room: ArenaRoomDto, t: Translator): string {
  const battle = room.battle!;
  const myId = myTelegramId(state);
  const isSpectator = !room.participants.some((participant) => participant.telegramId === myId);
  const { mine, rival } = trainersFor(battle.trainerA, battle.trainerB, myId);
  const turn = room.turn;
  const deadline = turn?.deadline ?? null;

  const isPlaying = state.playback !== null;
  const step = state.playback?.step ?? null;
  const vfx = step?.vfx ?? null;

  const mineDisplay = resolveDisplayPokemon(mine, step?.mine ?? null);
  const rivalDisplay = resolveDisplayPokemon(rival, step?.rival ?? null);

  const isSwitchPhase = turn?.phase === "switch";
  const iMustSwitch = Boolean(
    !isSpectator && myId && turn?.requiredSwitchTelegramIds.includes(myId),
  );
  const iAlreadySubmitted = Boolean(
    !isSpectator && myId && turn?.pendingReadyTelegramIds.includes(myId),
  );

  let dialogueText = t("whatWillDo", { pokemon: mineDisplay.pokemon.name });
  if (step) {
    dialogueText = step.caption;
  } else if (isSpectator) {
    dialogueText = t("spectatorBadge");
  } else if (isSwitchPhase) {
    dialogueText = iMustSwitch ? t("mustSwitch") : t("rivalSwitching");
  } else if (iAlreadySubmitted) {
    dialogueText = t("actionLocked");
  }

  const movesDisabled = state.busy || isPlaying || isSwitchPhase || iAlreadySubmitted;
  const switchDisabled =
    state.busy || isPlaying || iAlreadySubmitted || (isSwitchPhase && !iMustSwitch);
  const activeTab = iMustSwitch ? "switch" : state.battleTab;

  const mineSpriteClass = spriteAnimationClass("mine", vfx, mineDisplay.currentHp <= 0);
  const rivalSpriteClass = spriteAnimationClass("rival", vfx, rivalDisplay.currentHp <= 0);

  const inspectTrainer =
    state.statsInspectSide === "mine" ? mine : state.statsInspectSide === "rival" ? rival : null;

  const stageCommand = isPlaying ? 'data-command="skip-playback"' : "";

  const commandDeck = isSpectator
    ? `<div class="spectator-bar">
        <span class="spectator-pill">${uiIcon("eye", "tiny-icon")} ${escapeHtml(t("spectatorBadge"))}</span>
        <button type="button" class="btn btn-small btn-ghost" data-command="leave-spectate" ${state.busy ? "disabled" : ""}>${escapeHtml(t("leaveSpectate"))}</button>
      </div>
      <form class="rpg-box reaction-form" data-reaction-form>
        <div class="reaction-quick-row">
          ${["🔥", "👏", "😱", "💀"].map((emoji) => `<button type="button" class="btn btn-small btn-secondary reaction-quick-btn" data-command="quick-reaction" data-emoji="${emoji}">${emoji}</button>`).join("")}
        </div>
        <div class="reaction-input-row">
          <input type="text" name="reaction" maxlength="60" placeholder="${escapeHtml(t("reactionPlaceholder"))}" autocomplete="off" />
          <button type="submit" class="btn btn-small btn-primary">${escapeHtml(t("reactionSend"))}</button>
        </div>
      </form>
      <section class="rpg-box log-card">
        <h2>${escapeHtml(t("battleLog"))}</h2>
        ${renderLog(room, t)}
      </section>`
    : renderCommandDeck(
        mine,
        rival,
        activeTab,
        movesDisabled,
        switchDisabled,
        isSwitchPhase && iMustSwitch,
        t,
      );

  const mineIsTrainerA = mine.telegramId === battle.trainerA.telegramId;
  const mineHazards = battle.hazards
    ? mineIsTrainerA
      ? battle.hazards.trainerA
      : battle.hazards.trainerB
    : null;
  const rivalHazards = battle.hazards
    ? mineIsTrainerA
      ? battle.hazards.trainerB
      : battle.hazards.trainerA
    : null;
  const weatherClass = battle.weather ? `weather-${battle.weather.type}` : "";

  return `<section class="battle-topbar">
      <div class="battle-round-pill">
        <span class="pixel-label">${escapeHtml(t("turn"))} ${battle.turnCount}</span>
        ${
          deadline
            ? `<span class="countdown" data-countdown="${escapeHtml(deadline)}" title="${escapeHtml(t("timeLeft"))}">--:--</span>`
            : ""
        }
      </div>
      <div class="battle-top-actions">
        <button type="button" class="mini-hud-btn ${state.reactionsHidden ? "" : "is-active"}" data-command="toggle-reactions">
          ${escapeHtml(state.reactionsHidden ? t("reactionsShow") : t("reactionsHide"))}
        </button>
        <button type="button" class="mini-hud-btn ${state.logOpen ? "is-active" : ""}" data-command="toggle-log">
          ${uiIcon("log", "tiny-icon")} ${escapeHtml(t("logToggle"))}
        </button>
        ${
          !isSpectator
            ? `<button type="button" class="mini-hud-btn is-danger" data-command="leave" ${state.busy ? "disabled" : ""} title="${escapeHtml(t("forfeit"))}" aria-label="${escapeHtml(t("forfeit"))}">${uiIcon("flag", "tiny-icon")}</button>`
            : ""
        }
      </div>
    </section>

    <section class="battle-stage ${weatherClass} ${step?.shakeStage ? "stage-shake" : ""} ${isPlaying ? "is-playing" : ""}" ${stageCommand}>
      <div class="stage-sky" aria-hidden="true"></div>
      <div class="stage-beams" aria-hidden="true"></div>
      <div class="stage-horizon" aria-hidden="true"></div>
      <div class="stage-ground" aria-hidden="true"></div>
      ${renderWeatherPill(battle.weather, t)}

      ${renderHudPlate(rival, "rival", step?.rival ?? null, step?.rivalPrevHpPct, rivalHazards, t)}

      <div class="stage-fighter is-rival">
        <div class="battle-pad is-rival" aria-hidden="true"></div>
        <div class="fighter-sprite-wrap ${rivalSpriteClass}">
          ${spriteImg(rivalDisplay.pokemon.spriteUrl, rivalDisplay.pokemon.name, "stage-sprite is-rival")}
        </div>
      </div>

      <div class="stage-fighter is-mine">
        <div class="battle-pad is-mine" aria-hidden="true"></div>
        <div class="fighter-sprite-wrap ${mineSpriteClass}">
          ${spriteImg(mineDisplay.pokemon.spriteUrl, mineDisplay.pokemon.name, "stage-sprite is-mine")}
        </div>
      </div>

      ${renderHudPlate(mine, "mine", step?.mine ?? null, step?.minePrevHpPct, mineHazards, t)}

      <div class="vfx-layer">${renderStageVfx(vfx)}</div>
      ${
        !state.reactionsHidden && state.reactions.length > 0
          ? `<div class="reaction-layer" aria-live="polite">${state.reactions
              .map(
                (reaction) =>
                  `<div class="reaction-bubble"><span class="reaction-author">@${escapeHtml(reaction.senderUsername)}</span> <span class="reaction-text">${escapeHtml(reaction.message)}</span></div>`,
              )
              .join("")}</div>`
          : ""
      }
      ${inspectTrainer && state.statsInspectSide ? renderStatsPopover(inspectTrainer, state.statsInspectSide, t) : ""}
    </section>

    <button type="button" class="rpg-textbox ${isPlaying ? "is-skippable" : ""}" ${isPlaying ? 'data-command="skip-playback"' : "disabled"}>
      <span class="rpg-textbox-text">${escapeHtml(dialogueText)}</span>
      <span class="rpg-textbox-meta">
        ${isPlaying ? `<span class="skip-hint">${escapeHtml(t("tapToSkip"))}</span>` : ""}
        <span class="rpg-caret" aria-hidden="true">&#9660;</span>
      </span>
    </button>

    ${!isSpectator && state.confirmLeave ? renderConfirm(t("forfeitConfirm"), "leave-confirm", "leave-cancel", t("forfeit"), t("cancel"), state.busy) : ""}

    ${commandDeck}

    ${state.logOpen && !isSpectator ? renderLogDrawer(room, t) : ""}`;
}
