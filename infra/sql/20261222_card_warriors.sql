-- Dragon Ball Card Warriors: profiles, collections, sealed packs, decks, marketplace, trades, PvP rooms & chat.

CREATE TABLE IF NOT EXISTS public.card_warriors_profiles (
  user_id TEXT PRIMARY KEY,
  discord_id TEXT,
  username TEXT NOT NULL,
  avatar TEXT,
  local_zeni INTEGER NOT NULL DEFAULT 500,
  battle_level INTEGER NOT NULL DEFAULT 1,
  battle_xp INTEGER NOT NULL DEFAULT 0,
  rank_points INTEGER NOT NULL DEFAULT 1000,
  wins INTEGER NOT NULL DEFAULT 0,
  losses INTEGER NOT NULL DEFAULT 0,
  pvp_wins INTEGER NOT NULL DEFAULT 0,
  pvp_losses INTEGER NOT NULL DEFAULT 0,
  ragequits INTEGER NOT NULL DEFAULT 0,
  pvp_cooldown_until TIMESTAMP(3),
  ai_level_cleared INTEGER NOT NULL DEFAULT 0,
  defeated_bosses JSONB NOT NULL DEFAULT '[]'::jsonb,
  ki_shards INTEGER NOT NULL DEFAULT 0,
  daily_missions JSONB NOT NULL DEFAULT '{}'::jsonb,
  packs_opened INTEGER NOT NULL DEFAULT 0,
  starter_claimed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_profiles_rank_idx ON public.card_warriors_profiles (rank_points DESC);

CREATE TABLE IF NOT EXISTS public.card_warriors_inventory (
  user_id TEXT NOT NULL,
  card_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  locked_quantity INTEGER NOT NULL DEFAULT 0,
  first_obtained_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, card_id)
);
CREATE INDEX IF NOT EXISTS cw_inventory_card_idx ON public.card_warriors_inventory (card_id);

CREATE TABLE IF NOT EXISTS public.card_warriors_packs (
  user_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 0,
  locked_quantity INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, pack_id)
);

CREATE TABLE IF NOT EXISTS public.card_warriors_pack_events (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  pack_id TEXT NOT NULL,
  price_paid INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_pack_events_pack_created_idx
  ON public.card_warriors_pack_events (pack_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.card_warriors_decks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  main_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  sp_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  sleeve TEXT NOT NULL DEFAULT '0000',
  perk_id TEXT,
  perk_card_id INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_decks_user_idx ON public.card_warriors_decks (user_id);

CREATE TABLE IF NOT EXISTS public.card_warriors_market (
  id TEXT PRIMARY KEY,
  seller_id TEXT NOT NULL,
  seller_name TEXT NOT NULL,
  seller_avatar TEXT,
  item_kind TEXT NOT NULL,
  card_id INTEGER,
  pack_id TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  price_zeni INTEGER NOT NULL,
  listing_type TEXT NOT NULL DEFAULT 'fixed',
  auction_ends_at TIMESTAMP(3),
  highest_bid_zeni INTEGER NOT NULL DEFAULT 0,
  highest_bidder_id TEXT,
  highest_bidder_name TEXT,
  bid_count INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  buyer_id TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  sold_at TIMESTAMP(3)
);
CREATE INDEX IF NOT EXISTS cw_market_status_created_idx
  ON public.card_warriors_market (status, created_at DESC);
CREATE INDEX IF NOT EXISTS cw_market_seller_idx ON public.card_warriors_market (seller_id);

CREATE TABLE IF NOT EXISTS public.card_warriors_trades (
  id TEXT PRIMARY KEY,
  proposer_id TEXT NOT NULL,
  proposer_name TEXT NOT NULL,
  proposer_avatar TEXT,
  recipient_id TEXT NOT NULL,
  recipient_name TEXT NOT NULL,
  recipient_avatar TEXT,
  offered JSONB NOT NULL,
  requested JSONB NOT NULL,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_trades_proposer_idx ON public.card_warriors_trades (proposer_id, status);
CREATE INDEX IF NOT EXISTS cw_trades_recipient_idx ON public.card_warriors_trades (recipient_id, status);

CREATE TABLE IF NOT EXISTS public.card_warriors_rooms (
  code TEXT PRIMARY KEY,
  match_mode TEXT NOT NULL DEFAULT 'private',
  prep_deadline_at TIMESTAMP(3),
  host_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  host_avatar TEXT,
  host_deck_id TEXT,
  host_deck_name TEXT,
  host_staked_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  host_ready BOOLEAN NOT NULL DEFAULT FALSE,
  host_accepted_wager BOOLEAN NOT NULL DEFAULT FALSE,
  guest_id TEXT,
  guest_name TEXT,
  guest_avatar TEXT,
  guest_deck_id TEXT,
  guest_deck_name TEXT,
  guest_staked_cards JSONB NOT NULL DEFAULT '[]'::jsonb,
  guest_ready BOOLEAN NOT NULL DEFAULT FALSE,
  guest_accepted_wager BOOLEAN NOT NULL DEFAULT FALSE,
  wager_config JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'waiting',
  winner_id TEXT,
  loser_id TEXT,
  trophy_claimed_card_id INTEGER,
  battle_state JSONB,
  turn_deadline_at TIMESTAMP(3),
  host_last_seen_at TIMESTAMP(3),
  guest_last_seen_at TIMESTAMP(3),
  action_seq INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_rooms_status_updated_idx
  ON public.card_warriors_rooms (status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.card_warriors_room_messages (
  id TEXT PRIMARY KEY,
  room_code TEXT NOT NULL,
  sender_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_avatar TEXT,
  body TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_room_messages_code_created_idx
  ON public.card_warriors_room_messages (room_code, created_at ASC);

CREATE TABLE IF NOT EXISTS public.card_warriors_tournaments (
  id TEXT PRIMARY KEY,
  week_number INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  entry_fee_zeni INTEGER NOT NULL DEFAULT 15000,
  prize_pool_zeni INTEGER NOT NULL DEFAULT 0,
  entrants JSONB NOT NULL DEFAULT '[]'::jsonb,
  bracket JSONB NOT NULL DEFAULT '[]'::jsonb,
  champion_id TEXT,
  champion_name TEXT,
  starts_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_promo_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  reward_zeni INTEGER NOT NULL DEFAULT 0,
  reward_shards INTEGER NOT NULL DEFAULT 0,
  reward_pack_id TEXT,
  reward_pack_qty INTEGER NOT NULL DEFAULT 0,
  reward_card_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_uses INTEGER,
  max_uses_per_user INTEGER DEFAULT 1,
  uses_count INTEGER NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMP(3),
  created_by TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_promo_redemptions (
  code_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  redeem_count INTEGER NOT NULL DEFAULT 1,
  redeemed_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (code_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.card_warriors_custom_cards (
  id INTEGER PRIMARY KEY,
  set_code TEXT NOT NULL DEFAULT 'EX',
  name TEXT NOT NULL,
  sub_name TEXT NOT NULL DEFAULT '',
  groups JSONB NOT NULL DEFAULT '[]'::jsonb,
  rarity INTEGER NOT NULL DEFAULT 4,
  cost INTEGER NOT NULL DEFAULT 5,
  card_type TEXT NOT NULL DEFAULT 'Character',
  icon TEXT NOT NULL DEFAULT 'Yellow',
  attack INTEGER,
  hp INTEGER,
  abilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  effects JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT,
  image_data TEXT,
  is_exclusive BOOLEAN NOT NULL DEFAULT TRUE,
  description_note TEXT NOT NULL DEFAULT '',
  created_by TEXT,
  created_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by TEXT,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_audio_assets (
  slot TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  size_bytes INTEGER NOT NULL DEFAULT 0,
  updated_by TEXT,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_card_overrides (
  card_id INTEGER PRIMARY KEY,
  patch JSONB NOT NULL DEFAULT '{}'::jsonb,
  image_data TEXT,
  updated_by TEXT,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS public.card_warriors_matchmaking_queue (
  user_id TEXT PRIMARY KEY,
  username TEXT NOT NULL,
  avatar TEXT,
  mode TEXT NOT NULL DEFAULT 'ranked',
  deck_id TEXT NOT NULL,
  deck_name TEXT NOT NULL,
  rank_points INTEGER NOT NULL DEFAULT 1000,
  matched_room_code TEXT,
  joined_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS cw_mm_queue_mode_idx
  ON public.card_warriors_matchmaking_queue (mode, matched_room_code, updated_at DESC);
