-- Non-destructive performance indexes for Pokemon lookups and case-insensitive username search.
-- Safe to run against live production tables: CREATE INDEX IF NOT EXISTS does not modify or drop data.

CREATE INDEX IF NOT EXISTS "Pokemon_user_id_isInParty_idx" ON "Pokemon"("user_id", "isInParty");

CREATE INDEX IF NOT EXISTS "Pokemon_user_id_name_isShiny_idx" ON "Pokemon"("user_id", "name", "isShiny");

CREATE INDEX IF NOT EXISTS "User_username_lower_idx" ON "User" (LOWER("username"));
