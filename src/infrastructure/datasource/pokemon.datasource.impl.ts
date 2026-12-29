import type {
  GiftPokemonResult,
  PokemonDataSource,
} from "../../domain/datasource/pokemon.datasource.js";
import type { UserEntity } from "../../domain/entities/users.entity.js";
import { PokemonEntity } from "../../domain/entities/pokemon.entity.js";
import { MAX_PKMN_PARTY, MAX_USER_POKEMONS } from "../../domain/data/constants.js";
import { PokemonStorageFullError } from "../../domain/errors/storageLimit.error.js";
import { prisma } from "../../data/postgres/index.js";
import { hydratePokemonRow } from "./mappers.js";

export class PokemonDataSourceImpl implements PokemonDataSource {
  async findUserPokemonByNameAndVariant(
    userId: number,
    name: string,
    isShiny: boolean,
  ): Promise<PokemonEntity | null> {
    const pokemon = await prisma.pokemon.findFirst({
      where: {
        userId,
        name,
        isShiny,
      },
    });

    if (!pokemon) return null;
    return hydratePokemonRow(pokemon);
  }

  async updatePokemon(
    pokemon: PokemonEntity,
    data: Partial<PokemonEntity>,
  ): Promise<PokemonEntity> {
    // Require a persisted identity: a name-only fallback could target another
    // trainer's pokemon that happens to share the same species name.
    if (!pokemon.id) {
      throw new Error("Pokemon ID is required to update a pokemon");
    }

    const updateData: {
      name?: string;
      types?: string[];
      ability?: string;
      sprites?: PokemonEntity["sprites"];
      timesCaught?: number;
      nickname?: string | null;
      isShiny?: boolean;
      isInParty?: boolean;
    } = {};

    if (typeof data.name === "string") updateData.name = data.name;
    if (Array.isArray(data.types)) updateData.types = data.types;
    if (typeof data.ability === "string") updateData.ability = data.ability;
    if (data.sprites) updateData.sprites = data.sprites;
    if (typeof data.timesCaught === "number") {
      updateData.timesCaught = data.timesCaught;
    }
    if (typeof data.nickname === "string") {
      updateData.nickname = data.nickname;
    }
    if (typeof data.isShiny === "boolean") {
      updateData.isShiny = data.isShiny;
    }
    if (typeof data.isInParty === "boolean") {
      updateData.isInParty = data.isInParty;
    }

    // Only issue a read when no fields changed; otherwise update in a single
    // round-trip and translate Prisma's P2025 (record not found) error.
    if (Object.keys(updateData).length === 0) {
      const dbPokemon = await prisma.pokemon.findUnique({
        where: { id: pokemon.id },
      });
      if (!dbPokemon) throw new Error("Pokemon not found in db");
      return hydratePokemonRow(dbPokemon);
    }

    try {
      const updatedPokemon = await prisma.pokemon.update({
        where: { id: pokemon.id },
        data: updateData,
      });
      return hydratePokemonRow(updatedPokemon);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "P2025"
      ) {
        throw new Error("Pokemon not found in db", { cause: error });
      }
      throw error;
    }
  }

  /**
   * Inserts a newly caught Pokémon inside a transaction that enforces two
   * roster invariants atomically:
   *  1. Total distinct species/variants per trainer cannot exceed `MAX_USER_POKEMONS`.
   *  2. Any 7th+ Pokémon is auto-routed to the PC Storage Box (`isInParty: false`).
   */
  async createPokemon(pokemon: PokemonEntity, user?: UserEntity): Promise<PokemonEntity> {
    const {
      name,
      types,
      ability,
      sprites,
      timesCaught,
      nickname,
      isShiny,
      isInParty = true,
    } = pokemon;

    const createdPokemon = await prisma.$transaction(async (tx) => {
      let effectiveIsInParty = isInParty;
      if (user?.id) {
        const totalCount = await tx.pokemon.count({
          where: { userId: user.id },
        });
        if (totalCount >= MAX_USER_POKEMONS) {
          throw new PokemonStorageFullError(MAX_USER_POKEMONS);
        }
        if (effectiveIsInParty) {
          const partyCount = await tx.pokemon.count({
            where: { userId: user.id, isInParty: true },
          });
          if (partyCount >= MAX_PKMN_PARTY) {
            effectiveIsInParty = false;
          }
        }
      }

      // Setting `userId` directly on insert establishes the User <-> Pokemon
      // foreign key relation; no follow-up `user.update({ connect })` is needed.
      return tx.pokemon.create({
        data: {
          name,
          types,
          ability,
          sprites,
          timesCaught,
          isShiny,
          nickname: nickname ?? null,
          isInParty: effectiveIsInParty,
          ...(user?.id && { userId: user.id }),
        },
      });
    });

    return hydratePokemonRow(createdPokemon);
  }

  async deletePokemon(target: PokemonEntity | number, userId?: number): Promise<boolean> {
    const id = typeof target === "number" ? target : target.id;
    if (!id) throw new Error("Pokemon ID is required to delete a pokemon");

    return prisma.$transaction(async (tx) => {
      const existing = await tx.pokemon.findFirst({
        where: { id, ...(userId !== undefined ? { userId } : {}) },
        select: { id: true, userId: true, isInParty: true },
      });
      if (!existing) {
        return false;
      }

      await tx.user.updateMany({
        where: { buddyPokemonId: id },
        data: { buddyPokemonId: null },
      });

      const deleted = await tx.pokemon.deleteMany({
        where: { id, ...(userId !== undefined ? { userId } : {}) },
      });
      if (deleted.count === 0) {
        return false;
      }

      // If deleting the last active party Pokémon while boxed Pokémon exist,
      // promote the earliest boxed Pokémon so the battle party is never empty.
      if (existing.userId !== null && existing.isInParty) {
        const remainingParty = await tx.pokemon.count({
          where: { userId: existing.userId, isInParty: true },
        });
        if (remainingParty === 0) {
          const nextBoxed = await tx.pokemon.findFirst({
            where: { userId: existing.userId, isInParty: false },
            orderBy: { id: "asc" },
            select: { id: true },
          });
          if (nextBoxed) {
            await tx.pokemon.update({
              where: { id: nextBoxed.id },
              data: { isInParty: true },
            });
          }
        }
      }

      return true;
    });
  }

  async deletePokemonsBatch(pokemonIds: number[], userId: number): Promise<number> {
    const uniqueIds = Array.from(new Set(pokemonIds)).filter(
      (id) => Number.isInteger(id) && id > 0,
    );
    if (uniqueIds.length === 0) return 0;

    return prisma.$transaction(async (tx) => {
      const existing = await tx.pokemon.findMany({
        where: { id: { in: uniqueIds }, userId },
        select: { id: true, isInParty: true },
      });
      if (existing.length === 0) {
        return 0;
      }

      const existingIds = existing.map((p) => p.id);

      await tx.user.updateMany({
        where: { id: userId, buddyPokemonId: { in: existingIds } },
        data: { buddyPokemonId: null },
      });

      const deleted = await tx.pokemon.deleteMany({
        where: { id: { in: existingIds }, userId },
      });

      if (deleted.count > 0 && existing.some((p) => p.isInParty)) {
        const remainingParty = await tx.pokemon.count({
          where: { userId, isInParty: true },
        });
        if (remainingParty === 0) {
          const nextBoxed = await tx.pokemon.findFirst({
            where: { userId, isInParty: false },
            orderBy: { id: "asc" },
            select: { id: true },
          });
          if (nextBoxed) {
            await tx.pokemon.update({
              where: { id: nextBoxed.id },
              data: { isInParty: true },
            });
          }
        }
      }

      return deleted.count;
    });
  }

  /**
   * Swaps two Pokémon between trainers in a single transaction:
   *  1. Re-verifies live ownership in DB (protects against stale button taps).
   *  2. Transfers both rows and clears stale `buddyPokemonId` pointers.
   *  3. Reconciles each receiver: merges duplicates (stacking `timesCaught`
   *     instead of leaving two rows of the same species/shiny variant) and
   *     keeps active party size within `[1, MAX_PKMN_PARTY]`.
   */
  async tradePokemon(
    userA: UserEntity,
    pokemonA: PokemonEntity,
    userB: UserEntity,
    pokemonB: PokemonEntity,
  ): Promise<void> {
    if (!userA.id || !userB.id) throw new Error("User ID is missing for trade");
    if (!pokemonA.id || !pokemonB.id) throw new Error("Pokemon ID is missing for trade");
    if (userA.id === userB.id || pokemonA.id === pokemonB.id) {
      throw new Error("Cannot trade with yourself or trade the same pokemon");
    }

    const userAId = userA.id;
    const userBId = userB.id;
    const pokemonAId = pokemonA.id;
    const pokemonBId = pokemonB.id;

    await prisma.$transaction(async (tx) => {
      const liveA = await tx.pokemon.findFirst({
        where: { id: pokemonAId, userId: userAId },
        select: { id: true, name: true, isShiny: true, isInParty: true, timesCaught: true },
      });
      const liveB = await tx.pokemon.findFirst({
        where: { id: pokemonBId, userId: userBId },
        select: { id: true, name: true, isShiny: true, isInParty: true, timesCaught: true },
      });
      if (!liveA || !liveB) {
        throw new Error("One of the traded Pokémon is no longer owned by its trainer");
      }

      const movedA = await tx.pokemon.updateMany({
        where: { id: pokemonAId, userId: userAId },
        data: { userId: userBId },
      });
      const movedB = await tx.pokemon.updateMany({
        where: { id: pokemonBId, userId: userBId },
        data: { userId: userAId },
      });
      if (movedA.count !== 1 || movedB.count !== 1) {
        throw new Error("Trade ownership verification failed");
      }

      await tx.user.updateMany({
        where: { id: userAId, buddyPokemonId: pokemonAId },
        data: { buddyPokemonId: null },
      });
      await tx.user.updateMany({
        where: { id: userBId, buddyPokemonId: pokemonBId },
        data: { buddyPokemonId: null },
      });

      const reconcileReceiver = async (
        receiverId: number,
        received: {
          id: number;
          name: string;
          isShiny: boolean;
          isInParty: boolean;
          timesCaught: number;
        },
      ) => {
        const duplicate = await tx.pokemon.findFirst({
          where: {
            userId: receiverId,
            id: { not: received.id },
            name: { equals: received.name, mode: "insensitive" },
            isShiny: received.isShiny,
          },
          select: { id: true, timesCaught: true },
        });

        let keptId: number | null = received.id;
        if (duplicate) {
          await tx.pokemon.update({
            where: { id: duplicate.id },
            data: { timesCaught: duplicate.timesCaught + received.timesCaught },
          });
          await tx.pokemon.delete({ where: { id: received.id } });
          keptId = null;
        }

        const partyCount = await tx.pokemon.count({
          where: { userId: receiverId, isInParty: true },
        });

        if (keptId !== null && received.isInParty && partyCount > MAX_PKMN_PARTY) {
          await tx.pokemon.update({ where: { id: keptId }, data: { isInParty: false } });
        } else if (partyCount === 0) {
          const promoteId =
            keptId ??
            (
              await tx.pokemon.findFirst({
                where: { userId: receiverId, isInParty: false },
                orderBy: { id: "asc" },
                select: { id: true },
              })
            )?.id;
          if (promoteId) {
            await tx.pokemon.update({ where: { id: promoteId }, data: { isInParty: true } });
          }
        }
      };

      await reconcileReceiver(userAId, liveB);
      await reconcileReceiver(userBId, liveA);
    });
  }

  /**
   * Transfers one Pokémon from donor to recipient atomically:
   *  - Blocks gifting the donor's last Pokémon (roster cannot become empty).
   *  - If the recipient already owns the same species + shiny variant, stacks
   *    `timesCaught` onto the existing row (bypassing the 100-Pokémon cap).
   *  - Otherwise enforces `MAX_USER_POKEMONS` and routes to party or box.
   *  - Auto-promotes the earliest boxed Pokémon if the donor's party emptied.
   */
  async giftPokemon(
    fromUser: UserEntity,
    pokemon: PokemonEntity,
    toUser: UserEntity,
  ): Promise<GiftPokemonResult> {
    if (!fromUser.id || !toUser.id) {
      throw new Error("Both trainers must have valid database IDs");
    }
    if (!pokemon.id) {
      throw new Error("Pokemon ID is required to gift a pokemon");
    }
    if (fromUser.id === toUser.id) {
      throw new Error("Cannot gift a pokemon to yourself");
    }

    const fromId = fromUser.id;
    const toId = toUser.id;
    const pokemonId = pokemon.id;

    return prisma.$transaction(async (tx) => {
      const live = await tx.pokemon.findFirst({
        where: { id: pokemonId, userId: fromId },
        select: { id: true, name: true, isShiny: true, isInParty: true, timesCaught: true },
      });
      if (!live) {
        throw new Error("The gifted Pokémon is no longer owned by the donor");
      }

      const donorTotal = await tx.pokemon.count({ where: { userId: fromId } });
      if (donorTotal <= 1) {
        throw new Error("Cannot gift your only Pokémon");
      }

      await tx.user.updateMany({
        where: { id: fromId, buddyPokemonId: pokemonId },
        data: { buddyPokemonId: null },
      });

      const duplicate = await tx.pokemon.findFirst({
        where: {
          userId: toId,
          name: { equals: live.name, mode: "insensitive" },
          isShiny: live.isShiny,
        },
        select: { id: true, timesCaught: true },
      });

      let result: GiftPokemonResult;
      if (duplicate) {
        const nextCaught = duplicate.timesCaught + live.timesCaught;
        await tx.pokemon.update({
          where: { id: duplicate.id },
          data: { timesCaught: nextCaught },
        });
        await tx.pokemon.delete({ where: { id: pokemonId } });
        result = { stacked: true, timesCaught: nextCaught, isInParty: false };
      } else {
        const recipientTotal = await tx.pokemon.count({ where: { userId: toId } });
        if (recipientTotal >= MAX_USER_POKEMONS) {
          throw new PokemonStorageFullError(MAX_USER_POKEMONS);
        }
        const recipientPartyCount = await tx.pokemon.count({
          where: { userId: toId, isInParty: true },
        });
        const goesToParty = recipientPartyCount < MAX_PKMN_PARTY;
        await tx.pokemon.update({
          where: { id: pokemonId },
          data: { userId: toId, isInParty: goesToParty },
        });
        result = { stacked: false, timesCaught: live.timesCaught, isInParty: goesToParty };
      }

      const donorPartyCount = await tx.pokemon.count({
        where: { userId: fromId, isInParty: true },
      });
      if (donorPartyCount === 0) {
        const promote = await tx.pokemon.findFirst({
          where: { userId: fromId, isInParty: false },
          orderBy: { id: "asc" },
          select: { id: true },
        });
        if (promote) {
          await tx.pokemon.update({ where: { id: promote.id }, data: { isInParty: true } });
        }
      }

      return result;
    });
  }

  async setPokemonPartyStatus(
    pokemonId: number,
    isInParty: boolean,
    userId?: number,
  ): Promise<PokemonEntity> {
    const updated = await prisma.$transaction(async (tx) => {
      const target = await tx.pokemon.findFirst({
        where: { id: pokemonId, ...(userId !== undefined ? { userId } : {}) },
      });
      if (!target) {
        throw new Error("Pokemon not found for trainer");
      }
      if (target.isInParty === isInParty) {
        return target;
      }

      if (target.userId !== null) {
        const partyCount = await tx.pokemon.count({
          where: { userId: target.userId, isInParty: true },
        });
        if (!isInParty && partyCount <= 1) {
          throw new Error("Cannot deposit the last party pokemon");
        }
        if (isInParty && partyCount >= MAX_PKMN_PARTY) {
          throw new Error("Battle party is already full");
        }
      }

      return tx.pokemon.update({
        where: { id: pokemonId },
        data: { isInParty },
      });
    });

    return hydratePokemonRow(updated);
  }

  async swapPokemonPartyStatus(
    boxPokemonId: number,
    partyPokemonId: number,
    userId?: number,
  ): Promise<void> {
    await prisma.$transaction(async (tx) => {
      // Fetch both swap participants in a single indexed query, then flip both
      // `isInParty` flags concurrently inside the transaction.
      const rows = await tx.pokemon.findMany({
        where: {
          id: { in: [boxPokemonId, partyPokemonId] },
          ...(userId !== undefined ? { userId } : {}),
        },
        select: { id: true, userId: true, isInParty: true },
      });
      const boxPokemon = rows.find((row) => row.id === boxPokemonId);
      const partyPokemon = rows.find((row) => row.id === partyPokemonId);

      if (!boxPokemon || !partyPokemon) {
        throw new Error("Pokemon not found for swap");
      }
      if (boxPokemon.userId !== partyPokemon.userId) {
        throw new Error("Cannot swap pokemon across different trainers");
      }
      if (boxPokemon.isInParty || !partyPokemon.isInParty) {
        throw new Error("Invalid party status for swap");
      }

      await Promise.all([
        tx.pokemon.update({
          where: { id: boxPokemonId },
          data: { isInParty: true },
        }),
        tx.pokemon.update({
          where: { id: partyPokemonId },
          data: { isInParty: false },
        }),
      ]);
    });
  }

  async applyPartyPreset(userId: number, pokemonIds: number[]): Promise<number[]> {
    const requestedIds = Array.from(new Set(pokemonIds))
      .filter((id) => Number.isInteger(id) && id > 0)
      .slice(0, MAX_PKMN_PARTY);
    if (requestedIds.length === 0) {
      return [];
    }

    return prisma.$transaction(async (tx) => {
      const owned = await tx.pokemon.findMany({
        where: { userId, id: { in: requestedIds } },
        select: { id: true },
      });
      const ownedSet = new Set(owned.map((p) => p.id));
      const activeIds = requestedIds.filter((id) => ownedSet.has(id)).slice(0, MAX_PKMN_PARTY);
      if (activeIds.length === 0) {
        return [];
      }

      await tx.pokemon.updateMany({
        where: { userId, isInParty: true },
        data: { isInParty: false },
      });
      await tx.pokemon.updateMany({
        where: { userId, id: { in: activeIds } },
        data: { isInParty: true },
      });

      return activeIds;
    });
  }

  public async countPokemons(): Promise<number> {
    return prisma.pokemon.count();
  }
}
