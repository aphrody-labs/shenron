-- Migration 0052: Dragon Crystal Arena player profiles (progression, shop, PvP stats)
CREATE TABLE IF NOT EXISTS "DragonCrystalProfile" (
  "id" text PRIMARY KEY NOT NULL,
  "discordId" text NOT NULL UNIQUE,
  "username" text NOT NULL,
  "avatar" text,
  "zenis" integer NOT NULL DEFAULT 0,
  "unlockedIds" jsonb NOT NULL DEFAULT '["goku_base","krilin"]'::jsonb,
  "equippedId" text NOT NULL DEFAULT 'goku_base',
  "pvpWins" integer NOT NULL DEFAULT 0,
  "pvpLosses" integer NOT NULL DEFAULT 0,
  "soloWins" integer NOT NULL DEFAULT 0,
  "localMerged" boolean NOT NULL DEFAULT false,
  "createdAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" timestamp(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS "DragonCrystalProfile_zenis_idx" ON "DragonCrystalProfile" ("zenis");
