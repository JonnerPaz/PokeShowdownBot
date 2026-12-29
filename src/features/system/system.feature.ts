import { CommandGroup } from "@grammyjs/commands";
import { Composer } from "grammy";

import { getAllCommands } from "../../presentation/controllers/commands.js";
import type { AppContext } from "../../presentation/data/types.js";
import { registerFeatureCommand } from "../common/commandHelper.js";
import { displayCommandError } from "../common/errorHandler.js";
import { resolveLocale, t } from "../common/i18n.js";
import { escapeHtml, isAllowedDeveloperUsername } from "../common/stringHelper.js";

export interface SystemFeatureDeps {
  generateAllowedUsername?: string | null | undefined;
}

function formatCommandListHtml(items: Array<{ command: string; description: string }>): string {
  return items.map((c) => `/${escapeHtml(c.command)} — ${escapeHtml(c.description)}`).join("\n");
}

export function createSystemFeature(deps: SystemFeatureDeps = {}): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();

  registerFeatureCommand(commandGroup, "HELP", async (ctx: AppContext) => {
    try {
      const locale = resolveLocale(ctx);
      const isAdminPrivate =
        ctx.chat?.type === "private" &&
        isAllowedDeveloperUsername(ctx.from?.username, deps.generateAllowedUsername);

      const engCommands = getAllCommands("en", { includeRestricted: false });
      const spaCommands = getAllCommands("es", { includeRestricted: false });

      const header = t(locale, "system.helpHeader", {
        botUsername: escapeHtml(ctx.me.username),
      });
      const enBlock = `${t(locale, "system.englishCommands")}\n<blockquote expandable>${formatCommandListHtml(engCommands)}</blockquote>`;
      const esBlock = `${t(locale, "system.spanishCommands")}\n<blockquote expandable>${formatCommandListHtml(spaCommands)}</blockquote>`;

      const sections = locale === "es" ? [esBlock, enBlock] : [enBlock, esBlock];
      const adminNote = isAdminPrivate ? t(locale, "system.adminNote") : "";

      const msg = `${header}\n${sections.join("\n\n")}${adminNote}\n${t(locale, "system.helpFooter").trimStart()}`;
      await ctx.reply(msg, { parse_mode: "HTML" });
    } catch (error) {
      await displayCommandError(error as Error, ctx);
    }
  });

  feature.use(commandGroup.middleware());
  return feature;
}
