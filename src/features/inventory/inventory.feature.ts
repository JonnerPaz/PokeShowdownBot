import { CommandGroup } from "@grammyjs/commands";
import { Composer } from "grammy";

import type { AppContext } from "../../presentation/data/types.js";

import { registerBagDailyHandlers } from "./handlers/bagDaily.handlers.js";
import { createInventoryFeatureRuntime, type InventoryFeatureDeps } from "./handlers/runtime.js";
import { registerShopHandlers } from "./handlers/shop.handlers.js";
import { registerUseItemHandlers } from "./handlers/useItem.handlers.js";

export type { InventoryFeatureDeps };

/**
 * Orchestrates the inventory vertical slice by composing its 3 focused handler
 * modules (`bagDaily`, `shop`, `useItem`) around a shared runtime state.
 */
export function createInventoryFeature(deps: InventoryFeatureDeps): Composer<AppContext> {
  const feature = new Composer<AppContext>();
  const commandGroup = new CommandGroup<AppContext>();
  const runtime = createInventoryFeatureRuntime(deps, commandGroup);

  registerBagDailyHandlers(feature, runtime);
  registerShopHandlers(feature, runtime);
  registerUseItemHandlers(feature, runtime);

  feature.use(commandGroup.middleware());
  return feature;
}
