import { CommandGroup } from "@grammyjs/commands";
import { createConversation } from "@grammyjs/conversations";
import { Composer } from "grammy";

import type { AppContext } from "../../presentation/data/types.js";
import { registerFeatureConversationCommand } from "../common/commandHelper.js";

import { type PokedexConversationDeps, pokedexConversation } from "./pokedex.conversations.js";

export function createPokedexFeature(deps: PokedexConversationDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();

  feature.use(
    createConversation<AppContext, AppContext>(
      (conv, ctx) => pokedexConversation(conv, ctx, deps),
      { id: "pokedex", parallel: true },
    ),
  );

  registerFeatureConversationCommand(commandGroup, "POKEDEX", "pokedex");

  feature.use(commandGroup.middleware());
  return feature;
}
