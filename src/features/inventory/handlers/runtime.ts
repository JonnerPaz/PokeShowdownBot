import type { CommandGroup } from "@grammyjs/commands";

import type { PokemonDataSource, UserDataSource } from "../../../domain/datasource/index.js";
import type { PokeApiService } from "../../../infrastructure/pokeapi/pokeapi.service.js";
import type { AppContext } from "../../../presentation/data/types.js";
import { MenuAutoDeleteManager } from "../../common/index.js";
import type { GroupEncounterService } from "../../pokemon/groupEncounter.service.js";
import { SHOP_MENU_TIMEOUT_MS } from "../shop.config.js";

export interface InventoryFeatureDeps {
  userDataSource: UserDataSource;
  pokemonDataSource?: PokemonDataSource | undefined;
  pokeApi?: PokeApiService | undefined;
  groupEncounterService?: GroupEncounterService | undefined;
  shopMenuTimeoutMs?: number | undefined;
}

export interface InventoryFeatureRuntime {
  readonly deps: InventoryFeatureDeps;
  readonly commandGroup: CommandGroup<AppContext>;
  readonly dailyInFlight: Set<number>;
  readonly incenseInFlight: Set<number>;
  readonly candyInFlight: Set<number>;
  readonly shopMenus: MenuAutoDeleteManager;
}

/**
 * Constructs shared per-feature state for inventory sub-handlers:
 * - `dailyInFlight` / `candyInFlight`: keyed by userId to absorb rapid double-taps
 *   before the DB guard runs.
 * - `incenseInFlight`: keyed by chatId so two trainers in the same group cannot pop
 *   two Incenses simultaneously into one wild encounter slot.
 * - `shopMenus`: auto-deletes stale `/shop` inline menus.
 */
export function createInventoryFeatureRuntime(
  deps: InventoryFeatureDeps,
  commandGroup: CommandGroup<AppContext>,
): InventoryFeatureRuntime {
  return {
    deps,
    commandGroup,
    dailyInFlight: new Set<number>(),
    incenseInFlight: new Set<number>(),
    candyInFlight: new Set<number>(),
    shopMenus: new MenuAutoDeleteManager(deps.shopMenuTimeoutMs ?? SHOP_MENU_TIMEOUT_MS),
  };
}
