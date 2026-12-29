import type { UserEntity } from "../entities/users.entity.js";
import type { BallType, BallUserField } from "../items/ballTypes.js";

export type UserItemField = "rareCandies" | "incenses";
export type ShopRewardField = BallUserField | UserItemField;

export interface ExchangeBallsParams {
  costField: BallUserField;
  costAmount: number;
  rewardField: ShopRewardField;
  rewardAmount: number;
}

export interface PurchaseShopItemParams {
  spend: Partial<Record<BallUserField, number>>;
  change?: Partial<Record<BallUserField, number>>;
  rewardField: ShopRewardField;
  rewardAmount: number;
}

export interface DailyClaimParams {
  now: Date;
  cooldownMs: number;
  newStreak: number;
  rewards: {
    pokeballs: number;
    greatballs: number;
    ultraballs: number;
    masterballs: number;
  };
}

export interface FindUserOptions {
  /**
   * Whether to eagerly join and hydrate the user's `pokemons` collection.
   * Defaults to `true` for backward compatibility; pass `false` on hot paths
   * (such as API auth middleware) that only inspect trainer metadata.
   */
  includePokemons?: boolean | undefined;
}

export interface UserDataSource {
  findUserByTelegramId(
    telegramId: number | bigint,
    options?: FindUserOptions,
  ): Promise<UserEntity | null>;
  findUserByUsername(username: string): Promise<UserEntity | null>;
  createUser(user: UserEntity): Promise<UserEntity>;
  updateUser(user: UserEntity, data: Partial<UserEntity>): Promise<UserEntity>;
  /**
   * Atomically decrements one ball of the given type from the user's inventory
   * when the stored balance is greater than zero. Returns `null` if the user
   * had no balls of that type left in storage.
   */
  decrementBall(user: UserEntity, ballType: BallType): Promise<UserEntity | null>;
  /**
   * Atomically increments one or more ball counts on the user's inventory so
   * concurrent ball throws or claims cannot lose updates.
   */
  addBalls(
    telegramId: number | bigint,
    delta: {
      pokeballs?: number;
      greatballs?: number;
      ultraballs?: number;
      masterballs?: number;
    },
  ): Promise<UserEntity>;
  /**
   * Atomically claims a daily reward when `lastDailyAt` is null or past the cooldown
   * cutoff, incrementing ball counts instead of overwriting them.
   * Returns `false` if a concurrent claim already consumed the cooldown window.
   */
  claimDaily(telegramId: number | bigint, params: DailyClaimParams): Promise<boolean>;
  /**
   * Atomically exchanges `costAmount` of `costField` for `rewardAmount` of
   * `rewardField` when the user has sufficient balance. Returns `null` if the
   * user does not exist or has insufficient balls.
   */
  exchangeBalls(
    telegramId: number | bigint,
    params: ExchangeBallsParams,
  ): Promise<UserEntity | null>;
  /**
   * Atomically deducts one or more ball currencies (`spend`), optionally credits
   * lower-tier `change`, and increments `rewardField` by `rewardAmount` in a
   * single conditional update. Returns `null` if any required balance is insufficient.
   */
  purchaseShopItem(
    telegramId: number | bigint,
    params: PurchaseShopItemParams,
  ): Promise<UserEntity | null>;
  /**
   * Atomically decrements one consumable item (`rareCandies` or `incenses`) when
   * the stored balance is greater than zero. Returns `null` if insufficient.
   */
  consumeItem(telegramId: number | bigint, itemField: UserItemField): Promise<UserEntity | null>;
  touchGroupMember(chatId: bigint, telegramId: bigint, now?: Date): Promise<void>;
  getGroupLeaderboard(chatId: bigint, limit?: number): Promise<UserEntity[]>;
  getLeaderboard(limit?: number): Promise<UserEntity[]>;
  countUsers(): Promise<number>;
  deleteUserByTelegramId(telegramId: number | bigint): Promise<void>;
}
