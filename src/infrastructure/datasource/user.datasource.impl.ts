import { prisma } from "../../data/postgres/index.js";
import {
  type DailyClaimParams,
  type ExchangeBallsParams,
  type FindUserOptions,
  type PurchaseShopItemParams,
  type ShopRewardField,
  UserDataSource,
  type UserItemField,
} from "../../domain/datasource/user.datasource.js";
import { UserEntity } from "../../domain/entities/users.entity.js";
import { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import {
  getBallUserField,
  type BallType,
  type BallUserField,
} from "../../domain/items/ballTypes.js";
import { normalizeTelegramUsername } from "../../features/common/stringHelper.js";
import { hydratePokemonRow, type PrismaPokemonRow } from "./mappers.js";

interface PrismaUserRow {
  id: number;
  telegramId: bigint | null;
  username: string;
  createdAt: Date;
  updatedAt: Date;
  pokeballs: number;
  greatballs: number;
  ultraballs: number;
  masterballs: number;
  rareCandies: number;
  incenses: number;
  lastDailyAt: Date | null;
  dailyStreak: number;
  wins: number;
  losses: number;
  buddyPokemonId: number | null;
  pokemons?: PrismaPokemonRow[];
}

export class UserDataSourceImpl implements UserDataSource {
  private hydrateUser(user: PrismaUserRow): UserEntity {
    const pokemons = (user.pokemons ?? []).map((pokemon) => hydratePokemonRow(pokemon));

    return new UserEntity({
      ...user,
      telegramId: user.telegramId !== null ? Number(user.telegramId) : null,
      pokemons,
    });
  }

  /**
   * Hydrates leaderboard rows while loading at most one buddy Pokémon per user
   * instead of eagerly joining every trainer's full 100-Pokémon collection.
   */
  private async hydrateLeaderboardUsers(users: PrismaUserRow[]): Promise<UserEntity[]> {
    const buddyIds = Array.from(
      new Set(
        users
          .map((u) => u.buddyPokemonId)
          .filter((id): id is number => typeof id === "number" && id > 0),
      ),
    );

    const buddyById = new Map<number, PrismaPokemonRow>();
    if (buddyIds.length > 0) {
      const buddies = await prisma.pokemon.findMany({
        where: { id: { in: buddyIds } },
      });
      for (const buddy of buddies) {
        buddyById.set(buddy.id, buddy);
      }
    }

    return users.map((user) => {
      const buddy = user.buddyPokemonId !== null ? buddyById.get(user.buddyPokemonId) : undefined;
      return this.hydrateUser({
        ...user,
        pokemons: buddy ? [buddy] : [],
      });
    });
  }

  public async findUserByTelegramId(
    telegramId: number | bigint,
    options?: FindUserOptions,
  ): Promise<UserEntity | null> {
    const includePokemons = options?.includePokemons ?? true;

    // Skip joining up to 100 Pokemon rows + JSON sprites when callers only need
    // trainer identity/stats (e.g. Mini App auth middleware on hot battle routes).
    const user = includePokemons
      ? await prisma.user.findUnique({
          where: { telegramId: BigInt(telegramId) },
          include: { pokemons: { orderBy: { id: "asc" } } },
        })
      : await prisma.user.findUnique({
          where: { telegramId: BigInt(telegramId) },
        });

    if (!user) return null;
    return this.hydrateUser(user);
  }

  public async findUserByUsername(username: string): Promise<UserEntity | null> {
    const normalized = normalizeTelegramUsername(username);
    if (!normalized) return null;

    const user = await prisma.user.findFirst({
      where: { username: { equals: normalized, mode: "insensitive" } },
      include: { pokemons: { orderBy: { id: "asc" } } },
    });

    if (!user) return null;
    return this.hydrateUser(user);
  }

  public async createUser(user: UserEntity): Promise<UserEntity> {
    const {
      pokemons,
      updatedAt,
      createdAt,
      username,
      telegramId,
      pokeballs,
      greatballs,
      ultraballs,
      masterballs,
      lastDailyAt,
      dailyStreak,
    } = user;

    const pokemonData = pokemons.map((pokemon) => {
      const entity = PokemonEntity.fromObject(pokemon);
      return {
        name: entity.name,
        types: entity.types,
        ability: entity.ability,
        sprites: entity.sprites,
        timesCaught: entity.timesCaught,
        isShiny: entity.isShiny,
        nickname: entity.nickname ?? null,
        isInParty: entity.isInParty,
      };
    });

    const createdUser = await prisma.user.create({
      data: {
        username,
        telegramId: telegramId !== null ? BigInt(telegramId) : null,
        createdAt,
        updatedAt,
        pokeballs,
        greatballs,
        ultraballs,
        masterballs,
        rareCandies: user.rareCandies,
        incenses: user.incenses,
        lastDailyAt,
        dailyStreak,
        wins: user.wins,
        losses: user.losses,
        buddyPokemonId: user.buddyPokemonId,
        pokemons: {
          create: pokemonData,
        },
      },
      include: { pokemons: { orderBy: { id: "asc" } } },
    });

    return this.hydrateUser(createdUser);
  }

  public async updateUser(user: UserEntity, data: Partial<UserEntity>): Promise<UserEntity> {
    if (!user.telegramId) {
      throw new Error("Cannot update user without telegramId");
    }
    const updateData: {
      username?: string;
      pokeballs?: number;
      greatballs?: number;
      ultraballs?: number;
      masterballs?: number;
      rareCandies?: number;
      incenses?: number;
      lastDailyAt?: Date | null;
      dailyStreak?: number;
      wins?: number;
      losses?: number;
      buddyPokemonId?: number | null;
      updatedAt?: Date;
    } = {};

    if (data.username !== undefined) updateData.username = data.username;
    if (data.pokeballs !== undefined) updateData.pokeballs = data.pokeballs;
    if (data.greatballs !== undefined) updateData.greatballs = data.greatballs;
    if (data.ultraballs !== undefined) updateData.ultraballs = data.ultraballs;
    if (data.masterballs !== undefined) updateData.masterballs = data.masterballs;
    if (data.rareCandies !== undefined) updateData.rareCandies = data.rareCandies;
    if (data.incenses !== undefined) updateData.incenses = data.incenses;
    if (data.lastDailyAt !== undefined) updateData.lastDailyAt = data.lastDailyAt;
    if (data.dailyStreak !== undefined) updateData.dailyStreak = data.dailyStreak;
    if (data.wins !== undefined) updateData.wins = data.wins;
    if (data.losses !== undefined) updateData.losses = data.losses;
    if (data.buddyPokemonId !== undefined) updateData.buddyPokemonId = data.buddyPokemonId;
    updateData.updatedAt = new Date();

    const updatedUser = await prisma.user.update({
      where: { telegramId: BigInt(user.telegramId) },
      data: updateData,
      include: { pokemons: { orderBy: { id: "asc" } } },
    });

    return this.hydrateUser(updatedUser);
  }

  public async decrementBall(user: UserEntity, ballType: BallType): Promise<UserEntity | null> {
    if (!user.telegramId) {
      throw new Error("Cannot decrement balls for a user without telegramId");
    }

    const field = getBallUserField(ballType);
    // Use `updateManyAndReturn` to atomically decrement and return the updated
    // inventory in a single round-trip without re-fetching the Pokemon collection.
    const [updated] = await prisma.user.updateManyAndReturn({
      where: {
        telegramId: BigInt(user.telegramId),
        [field]: { gt: 0 },
      },
      data: {
        [field]: { decrement: 1 },
        updatedAt: new Date(),
      },
    });

    if (!updated) {
      return null;
    }

    return this.hydrateUser(updated);
  }

  public async addBalls(
    telegramId: number | bigint,
    delta: {
      pokeballs?: number;
      greatballs?: number;
      ultraballs?: number;
      masterballs?: number;
    },
  ): Promise<UserEntity> {
    const data: {
      pokeballs?: { increment: number };
      greatballs?: { increment: number };
      ultraballs?: { increment: number };
      masterballs?: { increment: number };
      updatedAt: Date;
    } = { updatedAt: new Date() };

    if (delta.pokeballs) data.pokeballs = { increment: delta.pokeballs };
    if (delta.greatballs) data.greatballs = { increment: delta.greatballs };
    if (delta.ultraballs) data.ultraballs = { increment: delta.ultraballs };
    if (delta.masterballs) data.masterballs = { increment: delta.masterballs };

    const updatedUser = await prisma.user.update({
      where: { telegramId: BigInt(telegramId) },
      data,
      include: { pokemons: { orderBy: { id: "asc" } } },
    });

    return this.hydrateUser(updatedUser);
  }

  /**
   * Atomically claims the daily reward only if `lastDailyAt` is null or older
   * than `cooldownMs`. Pushing the cooldown predicate into the SQL `WHERE`
   * clause prevents double-claims under concurrent `/daily` requests across
   * chats without needing a row-level lock or transaction.
   */
  public async claimDaily(telegramId: number | bigint, params: DailyClaimParams): Promise<boolean> {
    const cutoff = new Date(params.now.getTime() - params.cooldownMs);
    const result = await prisma.user.updateMany({
      where: {
        telegramId: BigInt(telegramId),
        OR: [{ lastDailyAt: null }, { lastDailyAt: { lte: cutoff } }],
      },
      data: {
        pokeballs: { increment: params.rewards.pokeballs },
        greatballs: { increment: params.rewards.greatballs },
        ultraballs: { increment: params.rewards.ultraballs },
        masterballs: { increment: params.rewards.masterballs },
        lastDailyAt: params.now,
        dailyStreak: params.newStreak,
        updatedAt: params.now,
      },
    });

    return result.count > 0;
  }

  public async exchangeBalls(
    telegramId: number | bigint,
    params: ExchangeBallsParams,
  ): Promise<UserEntity | null> {
    if (params.costAmount <= 0 || params.rewardAmount <= 0) {
      return null;
    }

    return this.purchaseShopItem(telegramId, {
      spend: { [params.costField]: params.costAmount },
      rewardField: params.rewardField,
      rewardAmount: params.rewardAmount,
    });
  }

  /**
   * Atomically validates every ball balance (`where[field] = { gte: spendAmt }`)
   * and applies the combined spend, exact change, and reward in a single SQL
   * `UPDATE ... RETURNING` statement. This guarantees balances can never drop
   * below zero even if a trainer catches a wild Pokémon concurrently.
   */
  public async purchaseShopItem(
    telegramId: number | bigint,
    params: PurchaseShopItemParams,
  ): Promise<UserEntity | null> {
    if (params.rewardAmount <= 0) {
      return null;
    }

    const ballFields: BallUserField[] = ["pokeballs", "greatballs", "ultraballs", "masterballs"];
    const where: Record<string, unknown> = { telegramId: BigInt(telegramId) };
    const netDeltas: Partial<Record<ShopRewardField, number>> = {
      [params.rewardField]: params.rewardAmount,
    };

    let hasSpend = false;
    for (const field of ballFields) {
      const spendAmt = params.spend[field] ?? 0;
      const changeAmt = params.change?.[field] ?? 0;
      if (spendAmt < 0 || changeAmt < 0) return null;
      if (spendAmt > 0) {
        hasSpend = true;
        where[field] = { gte: spendAmt };
      }
      const delta = changeAmt - spendAmt;
      if (delta !== 0) {
        netDeltas[field] = (netDeltas[field] ?? 0) + delta;
      }
    }

    if (!hasSpend) {
      return null;
    }

    const data: Record<string, unknown> = { updatedAt: new Date() };
    for (const [field, delta] of Object.entries(netDeltas)) {
      if (!delta) continue;
      data[field] = delta > 0 ? { increment: delta } : { decrement: -delta };
    }

    const [updated] = await prisma.user.updateManyAndReturn({ where, data });
    if (!updated) {
      return null;
    }

    return this.hydrateUser(updated);
  }

  /**
   * Atomically decrements a consumable (`rareCandies` or `incenses`) only while
   * `count > 0`, returning `null` if a concurrent tap already consumed the last
   * unit.
   */
  public async consumeItem(
    telegramId: number | bigint,
    itemField: UserItemField,
  ): Promise<UserEntity | null> {
    const [updated] = await prisma.user.updateManyAndReturn({
      where: {
        telegramId: BigInt(telegramId),
        [itemField]: { gt: 0 },
      },
      data: {
        [itemField]: { decrement: 1 },
        updatedAt: new Date(),
      },
    });

    if (!updated) {
      return null;
    }

    return this.hydrateUser(updated);
  }

  public async touchGroupMember(
    chatId: bigint,
    telegramId: bigint,
    now: Date = new Date(),
  ): Promise<void> {
    await prisma.groupMember.upsert({
      where: { chatId_telegramId: { chatId, telegramId } },
      create: { chatId, telegramId, lastSeenAt: now },
      update: { lastSeenAt: now },
    });
  }

  public async getGroupLeaderboard(chatId: bigint, limit: number = 10): Promise<UserEntity[]> {
    const members = await prisma.groupMember.findMany({
      where: { chatId },
      select: { telegramId: true },
    });
    if (members.length === 0) {
      return [];
    }

    const memberIds = members.map((m) => m.telegramId);
    const users = await prisma.user.findMany({
      where: {
        telegramId: { in: memberIds },
        OR: [{ wins: { gt: 0 } }, { losses: { gt: 0 } }],
      },
      orderBy: [{ wins: "desc" }, { losses: "asc" }],
      take: limit,
    });

    return this.hydrateLeaderboardUsers(users);
  }

  public async getLeaderboard(limit: number = 10): Promise<UserEntity[]> {
    const users = await prisma.user.findMany({
      where: {
        OR: [{ wins: { gt: 0 } }, { losses: { gt: 0 } }],
      },
      orderBy: [{ wins: "desc" }, { losses: "asc" }],
      take: limit,
    });

    return this.hydrateLeaderboardUsers(users);
  }

  public async countUsers(): Promise<number> {
    return prisma.user.count();
  }

  public async deleteUserByTelegramId(telegramId: number | bigint): Promise<void> {
    await prisma.user.delete({ where: { telegramId: BigInt(telegramId) } });
  }
}
