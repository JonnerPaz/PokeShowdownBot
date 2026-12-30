import type { Composer } from "grammy";

import { MAX_PKMN_PARTY } from "../../../domain/data/constants.js";
import {
  MAX_PRESET_NAME_LENGTH,
  MAX_TEAM_PRESETS,
  type UserEntity,
} from "../../../domain/entities/index.js";
import type { AppContext } from "../../../presentation/data/types.js";
import {
  dismissMenuMessage,
  escapeHtml,
  isGroupChat,
  registerFeatureCommand,
  resolveLocale,
  t,
} from "../../common/index.js";
import * as teamBuilder from "../teamBuilder.service.js";
import { parseTeamCommand, resolvePresetTarget } from "../teamPreset.service.js";

import type { PokemonFeatureRuntime } from "./runtime.js";

export function registerTeamHandlers(
  feature: Composer<AppContext>,
  rt: PokemonFeatureRuntime,
): void {
  const { deps, commandGroup, teamDraftStore } = rt;

  async function deliverTeamHub(
    ctx: AppContext,
    user: UserEntity,
    statusLine?: string,
  ): Promise<void> {
    if (!deps.teamPresetDataSource || user.id === null || !ctx.from) return;
    const presets = await deps.teamPresetDataSource.findByUserId(user.id);
    const groupLocale = resolveLocale(ctx);

    if (isGroupChat(ctx)) {
      const dmLocale = resolveLocale({ from: ctx.from, message: ctx.message });
      try {
        await ctx.api.sendMessage(
          ctx.from.id,
          teamBuilder.formatTeamHubMessage(user, presets, statusLine, dmLocale),
          {
            parse_mode: "HTML",
            reply_markup: teamBuilder.createTeamHubKeyboard(user, presets, dmLocale),
          },
        );
        await ctx.reply(teamBuilder.formatTeamGroupDmSentMessage(groupLocale, ctx.from.username), {
          parse_mode: "HTML",
        });
        return;
      } catch {
        await ctx.reply(
          teamBuilder.formatTeamGroupDmFailedMessage(groupLocale, ctx.from.username),
          {
            parse_mode: "HTML",
            reply_markup: teamBuilder.createTeamOpenDmKeyboard(groupLocale, ctx.me.username),
          },
        );
        return;
      }
    }

    await ctx.reply(teamBuilder.formatTeamHubMessage(user, presets, statusLine, groupLocale), {
      parse_mode: "HTML",
      reply_markup: teamBuilder.createTeamHubKeyboard(user, presets, groupLocale),
    });
  }

  // Handle `/start team` deep link delegated from auth in private chats
  feature.hears(/^\/(?:start|comenzar)(?:@\w+)?\s+team(?:\s|$)/i, async (ctx, next) => {
    if (isGroupChat(ctx)) {
      await next();
      return;
    }
    const locale = resolveLocale(ctx);
    const userId = ctx.from?.id;
    const user = userId ? await deps.userDataSource.findUserByTelegramId(userId) : null;
    if (!user || user.id === null) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }
    if (!deps.teamPresetDataSource) {
      await ctx.reply(t(locale, "team.notConfigured"));
      return;
    }
    const presets = await deps.teamPresetDataSource.findByUserId(user.id);
    await ctx.reply(teamBuilder.formatTeamHubMessage(user, presets, undefined, locale), {
      parse_mode: "HTML",
      reply_markup: teamBuilder.createTeamHubKeyboard(user, presets, locale),
    });
  });

  // Mount /team (/equipo) Interactive DM Team Builder command
  registerFeatureCommand(commandGroup, "TEAM", async (ctx) => {
    const userId = ctx.from?.id;
    if (!userId) return;
    const locale = resolveLocale(ctx);

    if (!deps.teamPresetDataSource) {
      await ctx.reply(t(locale, "team.notConfigured"));
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user || user.id === null) {
      await ctx.reply(t(locale, "pokemon.notRegisteredJourney"));
      return;
    }

    const parsed = parseTeamCommand(ctx.message?.text ?? "", locale);
    if (parsed.action === "error") {
      await ctx.reply(parsed.message, { parse_mode: "HTML" });
      return;
    }

    teamDraftStore.clear(userId);

    if (parsed.action === "rename") {
      const presets = await deps.teamPresetDataSource.findByUserId(user.id);
      const target = resolvePresetTarget(presets, parsed.target);
      if (!target || target.id === null) {
        await ctx.reply(t(locale, "team.notFound"), { parse_mode: "HTML" });
        return;
      }

      const conflict = presets.find(
        (p) => p.id !== target.id && p.name.toLowerCase() === parsed.newName.toLowerCase(),
      );
      if (conflict) {
        await ctx.reply(t(locale, "team.nameConflict"));
        return;
      }

      const renamed = await deps.teamPresetDataSource.renamePreset(
        target.id,
        user.id,
        parsed.newName,
      );
      const dmLocale = isGroupChat(ctx)
        ? resolveLocale({ from: ctx.from, message: ctx.message })
        : locale;
      const statusLine = renamed
        ? t(dmLocale, "team.renamedStatus", { name: escapeHtml(renamed.name) })
        : t(dmLocale, "team.renameFailed");
      await deliverTeamHub(ctx, user, statusLine);
      return;
    }

    await deliverTeamHub(ctx, user);
  });

  // Inline callbacks for DM Team Builder (tm:*)
  feature.callbackQuery(
    /^tm:(hub|close|noop|new|ren|clr|save|edit:(?:party|\d+)|tog:\d+|pg:\d+|flt:(?:all|party|box|shiny)|load:\d+|del:\d+)$/,
    async (ctx) => {
      const locale = resolveLocale(ctx);
      const userId = ctx.from?.id;
      if (!userId) return;

      if (isGroupChat(ctx)) {
        await ctx.answerCallbackQuery({
          text: t(locale, "team.privateOnlyAlert"),
          show_alert: true,
        });
        return;
      }

      const payload = ctx.match[1]!;
      if (payload === "noop") {
        await ctx.answerCallbackQuery();
        return;
      }

      if (payload === "close") {
        teamDraftStore.clear(userId);
        await ctx.answerCallbackQuery({ text: t(locale, "team.closedAlert") });
        await dismissMenuMessage(ctx, t(locale, "team.closedMsg"));
        return;
      }

      if (!deps.teamPresetDataSource) {
        await ctx.answerCallbackQuery({
          text: t(locale, "team.unavailableAlert"),
          show_alert: true,
        });
        return;
      }

      const user = await deps.userDataSource.findUserByTelegramId(userId);
      if (!user || user.id === null) {
        await ctx.answerCallbackQuery({
          text: t(locale, "pokemon.userNotRegisteredAlert"),
          show_alert: true,
        });
        return;
      }

      const renderHub = async (targetUser: UserEntity, statusLine?: string) => {
        const presets = await deps.teamPresetDataSource!.findByUserId(targetUser.id!);
        await ctx
          .editMessageText(
            teamBuilder.formatTeamHubMessage(targetUser, presets, statusLine, locale),
            {
              parse_mode: "HTML",
              reply_markup: teamBuilder.createTeamHubKeyboard(targetUser, presets, locale),
            },
          )
          .catch(() => {});
      };

      const renderEditor = async (
        draft: NonNullable<ReturnType<teamBuilder.TeamDraftStore["get"]>>,
        statusLine?: string,
      ) => {
        await ctx
          .editMessageText(teamBuilder.formatTeamEditorMessage(user, draft, statusLine, locale), {
            parse_mode: "HTML",
            reply_markup: teamBuilder.createTeamEditorKeyboard(user, draft, locale),
          })
          .catch(() => {});
      };

      if (payload === "hub") {
        teamDraftStore.clear(userId);
        await ctx.answerCallbackQuery();
        await renderHub(user);
        return;
      }

      if (payload === "edit:party") {
        const draft = teamDraftStore.startPartyEdit(userId, user);
        await ctx.answerCallbackQuery();
        await renderEditor(draft);
        return;
      }

      if (payload.startsWith("edit:")) {
        const presetId = Number(payload.slice("edit:".length));
        const preset = await deps.teamPresetDataSource.findById(presetId, user.id);
        if (!preset) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.notFoundAlert"),
            show_alert: true,
          });
          await renderHub(user);
          return;
        }
        const draft = teamDraftStore.startPresetEdit(userId, user, preset);
        await ctx.answerCallbackQuery();
        await renderEditor(draft);
        return;
      }

      if (payload === "new") {
        const presets = await deps.teamPresetDataSource.findByUserId(user.id);
        if (presets.length >= MAX_TEAM_PRESETS) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.maxReached", { max: MAX_TEAM_PRESETS }),
            show_alert: true,
          });
          return;
        }
        const draft = teamDraftStore.startNewPreset(userId, presets);
        await ctx.answerCallbackQuery();
        await renderEditor(draft);
        return;
      }

      if (payload.startsWith("load:")) {
        const presetId = Number(payload.slice("load:".length));
        const preset = await deps.teamPresetDataSource.findById(presetId, user.id);
        if (!preset) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.notFoundAlert"),
            show_alert: true,
          });
          return;
        }
        const activatedIds = await deps.pokemonDataSource.applyPartyPreset(
          user.id,
          preset.pokemonIds,
        );
        if (activatedIds.length === 0) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.noValidLeftAlert"),
            show_alert: true,
          });
          return;
        }
        const activatedSet = new Set(activatedIds);
        for (const p of user.pokemons) {
          p.isInParty = p.id !== null && activatedSet.has(p.id);
        }
        await ctx.answerCallbackQuery({
          text: t(locale, "team.loadedAlert", { name: preset.name }),
        });
        await renderHub(
          user,
          t(locale, "team.loadedStatus", {
            name: escapeHtml(preset.name),
            count: activatedIds.length,
          }),
        );
        return;
      }

      if (payload.startsWith("del:")) {
        const presetId = Number(payload.slice("del:".length));
        const preset = await deps.teamPresetDataSource.findById(presetId, user.id);
        if (!preset) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.notFoundAlert"),
            show_alert: true,
          });
          return;
        }
        await deps.teamPresetDataSource.deletePreset(presetId, user.id);
        await ctx.answerCallbackQuery({
          text: t(locale, "team.deletedAlert", { name: preset.name }),
        });
        await renderHub(user, t(locale, "team.deletedStatus", { name: escapeHtml(preset.name) }));
        return;
      }

      // Draft-scoped actions (tog, pg, flt, ren, clr, save)
      const activeDraft = teamDraftStore.get(userId);
      if (!activeDraft) {
        await ctx.answerCallbackQuery({
          text: t(locale, "team.sessionExpiredAlert"),
          show_alert: true,
        });
        await renderHub(user);
        return;
      }

      if (payload.startsWith("tog:")) {
        const pokemonId = Number(payload.slice("tog:".length));
        const ownedIds = new Set(
          user.pokemons.map((p) => p.id).filter((id): id is number => id !== null),
        );
        const result = teamDraftStore.togglePokemon(userId, pokemonId, ownedIds);
        if (!result) return;
        if (result.outcome === "full") {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.fullTeamAlert", { max: MAX_PKMN_PARTY }),
            show_alert: true,
          });
          return;
        }
        if (result.outcome === "invalid") {
          await ctx.answerCallbackQuery({
            text: t(locale, "pokemon.notInCollectionAlert"),
            show_alert: true,
          });
          return;
        }
        await ctx.answerCallbackQuery();
        await renderEditor(result.draft);
        return;
      }

      if (payload.startsWith("pg:")) {
        const targetPage = Number(payload.slice("pg:".length));
        const filtered = teamBuilder.filterCollectionForTeamBuilder(user, activeDraft.filter);
        const totalPages = Math.max(
          1,
          Math.ceil(filtered.length / teamBuilder.TEAM_BUILDER_PAGE_SIZE),
        );
        const updatedDraft = teamDraftStore.setPage(userId, targetPage, totalPages);
        await ctx.answerCallbackQuery();
        if (updatedDraft) {
          await renderEditor(updatedDraft);
        }
        return;
      }

      if (payload.startsWith("flt:")) {
        const filter = payload.slice("flt:".length) as teamBuilder.TeamCollectionFilter;
        const updatedDraft = teamDraftStore.setFilter(userId, filter);
        await ctx.answerCallbackQuery();
        if (updatedDraft) {
          await renderEditor(updatedDraft);
        }
        return;
      }

      if (payload === "clr") {
        const updatedDraft = teamDraftStore.clearSelection(userId);
        await ctx.answerCallbackQuery();
        if (updatedDraft) {
          await renderEditor(updatedDraft);
        }
        return;
      }

      if (payload === "ren") {
        if (activeDraft.target.kind !== "preset") {
          await ctx.answerCallbackQuery();
          return;
        }
        const msgId = ctx.callbackQuery.message?.message_id;
        const updatedDraft = teamDraftStore.setAwaitingRename(userId, true, msgId);
        await ctx.answerCallbackQuery();
        if (updatedDraft) {
          await renderEditor(updatedDraft);
        }
        return;
      }

      if (payload === "save") {
        if (activeDraft.selectedIds.length === 0) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.needOnePokemon"),
            show_alert: true,
          });
          return;
        }

        if (activeDraft.target.kind === "party") {
          const activatedIds = await deps.pokemonDataSource.applyPartyPreset(
            user.id,
            activeDraft.selectedIds,
          );
          if (activatedIds.length === 0) {
            await ctx.answerCallbackQuery({
              text: t(locale, "team.noValidLeftAlert"),
              show_alert: true,
            });
            return;
          }
          teamDraftStore.clear(userId);
          const activatedSet = new Set(activatedIds);
          for (const p of user.pokemons) {
            p.isInParty = p.id !== null && activatedSet.has(p.id);
          }
          await ctx.answerCallbackQuery({
            text: t(locale, "team.partySavedStatus", { count: activatedIds.length }).replace(
              /\*/g,
              "",
            ),
          });
          await renderHub(user, t(locale, "team.partySavedStatus", { count: activatedIds.length }));
          return;
        }

        const presetTarget = activeDraft.target;
        const existingPresets = await deps.teamPresetDataSource.findByUserId(user.id);
        const isExisting = existingPresets.some(
          (p) => p.name.toLowerCase() === presetTarget.name.toLowerCase(),
        );
        if (!isExisting && existingPresets.length >= MAX_TEAM_PRESETS) {
          await ctx.answerCallbackQuery({
            text: t(locale, "team.maxReached", { max: MAX_TEAM_PRESETS }),
            show_alert: true,
          });
          return;
        }

        const saved = await deps.teamPresetDataSource.savePreset({
          userId: user.id,
          name: presetTarget.name,
          format: activeDraft.format,
          pokemonIds: activeDraft.selectedIds,
        });
        teamDraftStore.clear(userId);
        await ctx.answerCallbackQuery({
          text: t(locale, "team.savedStatus", {
            name: saved.name,
            count: saved.pokemonIds.length,
          }).replace(/\*/g, ""),
        });
        await renderHub(
          user,
          t(locale, "team.savedStatus", {
            name: escapeHtml(saved.name),
            count: saved.pokemonIds.length,
          }),
        );
      }
    },
  );

  // Private-chat text listener for inline team renaming (when draft.awaitingRename is active)
  feature.on("message:text", async (ctx, next) => {
    const userId = ctx.from?.id;
    if (!userId || isGroupChat(ctx)) {
      await next();
      return;
    }

    const draft = teamDraftStore.get(userId);
    if (!draft?.awaitingRename || draft.target.kind !== "preset") {
      await next();
      return;
    }

    const rawName = ctx.message.text.trim();
    if (rawName.startsWith("/")) {
      teamDraftStore.setAwaitingRename(userId, false);
      await next();
      return;
    }

    const locale = resolveLocale(ctx);
    if (!rawName || rawName.length > MAX_PRESET_NAME_LENGTH) {
      await ctx.reply(t(locale, "team.nameTooLong", { max: MAX_PRESET_NAME_LENGTH }));
      return;
    }

    if (!deps.teamPresetDataSource) {
      teamDraftStore.clear(userId);
      await ctx.reply(t(locale, "team.notConfigured"));
      return;
    }

    const user = await deps.userDataSource.findUserByTelegramId(userId);
    if (!user || user.id === null) {
      teamDraftStore.clear(userId);
      return;
    }

    const presetTarget = draft.target;
    const presets = await deps.teamPresetDataSource.findByUserId(user.id);
    const conflict = presets.find(
      (p) => p.id !== presetTarget.presetId && p.name.toLowerCase() === rawName.toLowerCase(),
    );
    if (conflict) {
      await ctx.reply(t(locale, "team.nameConflict"));
      return;
    }

    if (presetTarget.presetId !== null) {
      await deps.teamPresetDataSource.renamePreset(presetTarget.presetId, user.id, rawName);
    }

    const previousEditorId = draft.editorMessageId;
    const updatedDraft = teamDraftStore.applyRename(userId, rawName);
    if (!updatedDraft) return;

    const sent = await ctx.reply(
      teamBuilder.formatTeamEditorMessage(
        user,
        updatedDraft,
        t(locale, "team.renamedStatus", { name: escapeHtml(rawName) }),
        locale,
      ),
      {
        parse_mode: "HTML",
        reply_markup: teamBuilder.createTeamEditorKeyboard(user, updatedDraft, locale),
      },
    );
    updatedDraft.editorMessageId = sent.message_id;

    if (previousEditorId !== undefined && ctx.chat) {
      await ctx.api.deleteMessage(ctx.chat.id, previousEditorId).catch(() => {});
    }
  });
}
