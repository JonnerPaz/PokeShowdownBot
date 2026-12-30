import { CommandGroup } from "@grammyjs/commands";
import { createConversation } from "@grammyjs/conversations";
import { Composer } from "grammy";

import type { UserDataSource } from "../../domain/datasource/index.js";
import type { PokeApiService } from "../../infrastructure/pokeapi/pokeapi.service.js";
import { getAllCommands } from "../../presentation/controllers/commands.js";
import type { AppContext } from "../../presentation/data/types.js";
import {
  isGroupChat,
  registerFeatureCommand,
  registerFeatureConversationCommand,
  resolveLocale,
  t,
} from "../common/index.js";

import { deleteAccountConversation, registerConversation } from "./auth.conversations.js";
import {
  createGroupStartKeyboard,
  createPrivateStartKeyboard,
  formatGroupStartMessage,
  formatPrivateStartMessage,
  resolveStartLocale,
} from "./start.service.js";

export interface AuthFeatureDeps {
  userDataSource: UserDataSource;
  pokeApi: PokeApiService;
  webAppUrl?: string | undefined;
  showDonate?: boolean | undefined;
}

/** Deep-link payloads owned by downstream feature composers (`/start <arg>`). */
const DELEGATED_START_ARGS = new Set(["donate", "team"]);

export function createAuthFeature(deps: AuthFeatureDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();
  const showDonate = deps.showDonate ?? true;

  // Mount conversations
  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => registerConversation(conv, ctx, deps),
      { id: "register", parallel: true },
    ),
  );
  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => deleteAccountConversation(conv, ctx, deps),
      { id: "deleteAccount", parallel: true },
    ),
  );

  // Mount /start (/comenzar) quick-start command
  registerFeatureCommand(commandGroup, "START", async (ctx, next) => {
    const locale = resolveStartLocale(ctx);

    if (isGroupChat(ctx)) {
      await ctx.reply(formatGroupStartMessage(locale), {
        parse_mode: "HTML",
        reply_markup: createGroupStartKeyboard(locale, ctx.me.username),
      });
      return;
    }

    const startArg = ctx.message?.text?.trim().split(/\s+/).slice(1)[0]?.toLowerCase();
    if (startArg && DELEGATED_START_ARGS.has(startArg)) {
      await next();
      return;
    }

    const userId = ctx.from?.id;
    const user = userId ? await deps.userDataSource.findUserByTelegramId(userId) : null;
    await ctx.reply(formatPrivateStartMessage(locale, user, ctx.me.username), {
      parse_mode: "HTML",
      reply_markup: createPrivateStartKeyboard(locale, {
        isRegistered: Boolean(user),
        webAppUrl: deps.webAppUrl,
        showDonate,
      }),
    });
  });

  // Quick-start inline button handlers owned by auth
  feature.callbackQuery("start:register", async (ctx) => {
    await ctx.answerCallbackQuery();
    await ctx.conversation.enter("register");
  });

  feature.callbackQuery("start:help", async (ctx) => {
    await ctx.answerCallbackQuery();
    const locale = resolveLocale(ctx);
    const cmds = getAllCommands(locale);
    const header = t(locale, "auth.startAvailableCommands", { botUsername: ctx.me.username });
    const list = cmds.map((c) => `/${c.command} - ${c.description}`).join("\n");
    await ctx.reply(`${header}\n\n${list}`);
  });

  // Mount conversation commands
  registerFeatureConversationCommand(commandGroup, "REGISTER", "register");
  registerFeatureConversationCommand(commandGroup, "DELETE_ACCOUNT", "deleteAccount");

  feature.use(commandGroup.middleware());
  return feature;
}
