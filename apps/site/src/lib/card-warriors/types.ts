// SPDX-License-Identifier: Apache-2.0

export type CardRarity = 1 | 2 | 3 | 4 | 5;

export type CardType = "Character" | "Event" | "Special" | "Support";

export type CardIcon = "Blue" | "Purple" | "Green" | "Yellow" | "";

export type AbilityType =
  | "Guard"
  | "Swift"
  | "Piercing Strike"
  | "Natural Recovery"
  | "Negate Damage"
  | "Rush"
  | "Overpower"
  | "Surge";

export type CustomEffectKind =
  | "draw"
  | "damage_unit"
  | "damage_all_enemies"
  | "damage_leader"
  | "destroy_unit"
  | "destroy_all_enemies"
  | "bounce_unit"
  | "freeze_unit"
  | "heal_leader"
  | "heal_allies"
  | "buff_self"
  | "buff_ally"
  | "buff_all_allies"
  | "debuff_enemy"
  | "debuff_all_enemies"
  | "gain_energy"
  | "increase_max_energy"
  | "bank_energy"
  | "unlock_bank"
  | "grant_shield"
  | "grant_guard"
  | "grant_swift"
  | "discard_enemy"
  | "recover_graveyard"
  | "summon_sp"
  | "custom_text";

export interface CustomEffectSpec {
  kind: CustomEffectKind;
  /** Primary numeric parameter (cards drawn, damage, heal, ATK delta, energy, turns). */
  amount?: number;
  /** Secondary numeric parameter (HP delta for dual ATK/HP buffs or debuffs). */
  hpAmount?: number;
}

export interface CardEffect {
  types: string[];
  description: string;
  trigger: string;
  requirements: string;
  /** Optional structured executable effect specification (used by Admin Studio cards). */
  spec?: CustomEffectSpec;
}

export interface CwCard {
  id: number;
  set: string;
  name: string;
  subName: string;
  groups: string[];
  rarity: CardRarity;
  cost: number;
  type: CardType;
  icon: CardIcon;
  attack: number | null;
  hp: number | null;
  abilities: AbilityType[];
  effects: CardEffect[];
  /** Optional custom image URL for admin-created cards (`/api/card-warriors/custom-art/<id>`). */
  imageUrl?: string | null;
  /** True when created by an admin in the Card Warriors Studio. */
  isCustom?: boolean;
  /** True when marked as exclusive/outside standard gameplay (PvP room toggle required). */
  isExclusive?: boolean;
  /** Optional designer note / lore description for custom exclusive cards. */
  customNote?: string;
  /** True when an admin overrode this official card (stats / text / art edited in the Studio). */
  isOverridden?: boolean;
  /** Admin-uploaded replacement artwork URL for an overridden official card. */
  overrideArtUrl?: string | null;
}

/** Editable subset of an official card stored as an admin override. */
export interface CardOverridePatch {
  name?: string;
  subName?: string;
  groups?: string[];
  rarity?: CardRarity;
  cost?: number;
  type?: CardType;
  icon?: CardIcon;
  attack?: number | null;
  hp?: number | null;
  abilities?: AbilityType[];
  effects?: CardEffect[];
  customNote?: string;
}

export interface CardOverrideRecord {
  cardId: number;
  patch: CardOverridePatch;
  /** True when the admin uploaded replacement art (served by /api/card-warriors/override-art/<id>). */
  hasArt: boolean;
  updatedAt: string;
}

export type PackId =
  | "standard"
  | "rare"
  | "premium"
  | "set_c1"
  | "set_c2"
  | "set_c3"
  | "sp_legends"
  | "saiyan_blood"
  | "villains_chaos"
  | "god_pack"
  | "event_tactics"
  | "namek_fury"
  | "fusion_potara"
  | "android_cell";

export type PackSize = 1 | 5 | 10;

export interface PackDropRates {
  normal: number;
  rare: number;
  superRare: number;
  legendary: number;
}

export interface PackDefinition {
  id: PackId;
  code: string;
  setFilter: string[] | null;
  spFocus?: boolean;
  /** Optional thematic pool filter for specialized boosters (Saiyans, Villains, Events, God Pack). */
  themeFilter?: "saiyan" | "villains" | "events" | "god_pack" | "namek" | "fusion" | "androids";
  cardsPerPack: number;
  basePrice: number;
  minPrice: number;
  maxPrice: number;
  standardRates: PackDropRates;
  guaranteedLastRates: PackDropRates | null;
  accentColor: string;
  badgeKey: string;
  /** Three official card IDs composited as the illustrated foil pack thumbnail. */
  coverCardIds: [number, number, number];
  /** Season cycle slots (0..3) when this booster is actively featured, or null for always available. */
  seasonSlots: number[] | null;
}

export interface MarketCandle {
  ts: number;
  label: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface SeasonInfo {
  seasonNumber: number;
  cycleIndex: 0 | 1 | 2 | 3;
  themeKey: "saiyan" | "namek" | "cell" | "buu";
  startsAt: string;
  endsAt: string;
  availablePackIds: PackId[];
  /** Legendary/SR cards vaulted this week to create seasonal rarity. */
  vaultedCardIds: number[];
  /** Boosted seasonal spotlight cards this week. */
  featuredCardIds: number[];
}

export interface DynamicPackQuote {
  id: PackId;
  currentPrice: number;
  basePrice: number;
  sizePrices: Record<PackSize, number>;
  deltaPct: number;
  trend: "up" | "down" | "stable";
  flashDiscount: boolean;
  availableThisSeason: boolean;
  poolCount: number;
  recentOpenings: number;
  history: number[];
  candles: MarketCandle[];
  definition: PackDefinition;
}

export interface ZeniMarketIndex {
  currentIndex: number;
  change24hPct: number;
  high24h: number;
  low24h: number;
  volume24h: number;
  candles: MarketCandle[];
}

export interface OwnedCardRecord {
  cardId: number;
  quantity: number;
  lockedQuantity: number;
  firstObtainedAt: string;
}

export interface CardOwnerInfo {
  userId: string;
  username: string;
  avatar: string | null;
  quantity: number;
}

export interface CardCirculationSummary {
  cardId: number;
  ownerCount: number;
  totalCopies: number;
  owners: CardOwnerInfo[];
}

export interface CwDeck {
  id: string;
  name: string;
  mainCards: number[];
  spCards: number[];
  sleeve: string;
  perkId?: string | null;
  perkCardId?: number | null;
  isActive: boolean;
  updatedAt: string;
}

export type MarketItemKind = "card" | "pack";

export interface MarketListing {
  id: string;
  sellerId: string;
  sellerName: string;
  sellerAvatar: string | null;
  itemKind: MarketItemKind;
  cardId: number | null;
  packId: PackId | null;
  quantity: number;
  priceZeni: number;
  listingType: "fixed" | "auction";
  auctionEndsAt: string | null;
  highestBidZeni: number;
  highestBidderId: string | null;
  highestBidderName: string | null;
  bidCount: number;
  status: "active" | "sold" | "cancelled";
  createdAt: string;
}

export interface CardPriceStats {
  cardId: number;
  avgPrice: number;
  minPrice: number;
  maxPrice: number;
  lastPrice: number;
  salesCount: number;
  recentPrices: number[];
}

export interface DailyMissionItem {
  id: string;
  metric: "battles_won" | "packs_opened" | "cards_recycled";
  target: number;
  progress: number;
  rewardZeni: number;
  rewardShards: number;
  rewardPackId: PackId | null;
  claimed: boolean;
}

export interface DailyMissionsState {
  dateKey: string;
  streak: number;
  missions: DailyMissionItem[];
}

export interface TournamentEntrant {
  userId: string;
  username: string;
  avatar: string | null;
  rankPoints: number;
  seed: number;
}

export interface TournamentMatchSlot {
  matchId: string;
  round: 1 | 2 | 3;
  playerA: TournamentEntrant | null;
  playerB: TournamentEntrant | null;
  winnerId: string | null;
}

export interface TenkaichiTournamentView {
  id: string;
  weekNumber: number;
  status: "open" | "running" | "finished";
  entryFeeZeni: number;
  prizePoolZeni: number;
  maxPlayers: number;
  entrants: TournamentEntrant[];
  bracket: TournamentMatchSlot[];
  championId: string | null;
  championName: string | null;
  startsAt: string;
}

export interface TradeBundle {
  cards: { cardId: number; quantity: number }[];
  packs: { packId: PackId; quantity: number }[];
  zeni: number;
}

export interface TradeOffer {
  id: string;
  proposerId: string;
  proposerName: string;
  proposerAvatar: string | null;
  recipientId: string;
  recipientName: string;
  recipientAvatar: string | null;
  offered: TradeBundle;
  requested: TradeBundle;
  note: string | null;
  status: "pending" | "accepted" | "declined" | "cancelled";
  createdAt: string;
  updatedAt: string;
}

export type ArenaHazardId =
  | "none"
  | "time_chamber"
  | "namek_eruption"
  | "gravity_100x"
  | "sacred_regen";

export interface MatchHistoryEntry {
  id: string;
  mode: "campaign" | "training" | "pvp_ranked" | "pvp_casual" | "pvp_private";
  opponentName: string;
  result: "win" | "loss";
  turns: number;
  zeniReward: number;
  xpReward: number;
  deckName: string | null;
  events: BattleEvent[];
  createdAt: string;
}

export interface ActiveSoloSave {
  battle: BattleState;
  level: number | null;
  trainingTier: string | null;
  token: string | null;
  cheated: boolean;
  savedAt: string;
}

export type WagerMode = "none" | "zeni" | "staked_cards" | "winner_choice" | "combined";

export interface WagerConfig {
  mode: WagerMode;
  zeniAmount: number;
  cardCount: number;
  allowWinnerChoice: boolean;
  startingHp: 10000 | 15000 | 20000 | 30000 | 50000;
  /** Starting energy bonus for both players (1 = standard, 2..5 = turbo duel). */
  startingEnergy?: 1 | 2 | 3 | 5;
  /** Per-turn timer enforced by the server (defaults to admin setting when omitted). */
  turnSeconds?: 20 | 30 | 45 | 60 | 90 | 120;
  /** Cards drawn at start of each turn (1 = classic, 2 = fast draw). */
  drawPerTurn?: 1 | 2;
  /** Optional rarity cap (0 = unrestricted, 2 = Rare max, 3 = no Legendary, 4 = no Suprêmatique). */
  maxRarity?: 0 | 2 | 3 | 4;
  /** Optional battlefield weather / terrain rule active every turn. */
  arenaHazard?: ArenaHazardId;
  /** When true, Special (SP) summons are forbidden for the entire match. */
  banSpDeck?: boolean;
  /** When true, Event cards are forbidden for the entire match. */
  banEvents?: boolean;
  /** When true, achievement Deck Perks are disabled for this match. */
  banPerks?: boolean;
  /** When true, room is hidden from the public open-rooms list (invite code required). */
  isPrivate?: boolean;
  /** When true, decks containing exclusive / custom off-gameplay cards are allowed in this PvP room. */
  allowExclusiveCards?: boolean;
  /** Match series length (1 = single duel, 3 = Best of 3 with Side Deck prep). */
  bestOf?: 1 | 3;
}

export interface RoomParticipant {
  userId: string;
  username: string;
  avatar: string | null;
  deckId: string | null;
  deckName: string | null;
  stakedCardIds: number[];
  ready: boolean;
  acceptedWager: boolean;
}

export interface RoomChatMessage {
  id: string;
  roomCode: string;
  senderId: string;
  senderName: string;
  senderAvatar: string | null;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

export interface FieldUnit {
  instanceId: string;
  cardId: number;
  owner: 0 | 1;
  /** Explicit battlefield slot column (0 = leftmost .. 4 = rightmost). */
  slotIndex: 0 | 1 | 2 | 3 | 4;
  attack: number;
  baseAttack: number;
  hp: number;
  maxHp: number;
  cost: number;
  icon: CardIcon;
  abilities: AbilityType[];
  canAttack: boolean;
  attacksRemaining: number;
  shieldActive: boolean;
  cannotAttackTurns: number;
  cannotAttackLeaderTurns: number;
  summonedTurn: number;
  /** Dynamic ATK delta currently granted by continuous "Always" board auras. */
  auraAtkBonus?: number;
  /** Abilities currently granted solely by continuous "Always" board auras. */
  auraAbilities?: AbilityType[];
}

export type SymbolPool = Record<"Blue" | "Purple" | "Green" | "Yellow", number>;

export interface BattlePlayerState {
  userId: string;
  discordId?: string | null;
  username: string;
  avatar: string | null;
  hp: number;
  maxHp: number;
  energy: number;
  maxEnergy: number;
  bankEnergy: number;
  bankUsed: boolean;
  symbols: SymbolPool;
  deck: number[];
  hand: number[];
  spDeck: number[];
  graveyard: number[];
  field: FieldUnit[];
  sleeve: string;
}

export type BattleVfxKind =
  | "kamehameha"
  | "final_flash"
  | "supernova"
  | "genkidama"
  | "pierce"
  | "regen"
  | "shield_block"
  | "draw"
  | "destroy_ko"
  | "return_bounce"
  | "freeze_lock"
  | "bank_surge"
  | "buff_power"
  | "debuff_strip"
  | "sp_pillar"
  | "ki_blast";

export interface BattleEvent {
  seq: number;
  kind:
    | "turn_start"
    | "play_card"
    | "summon_sp"
    | "event_cast"
    | "attack"
    | "direct_attack"
    | "damage"
    | "heal"
    | "buff"
    | "destroy"
    | "bank_release"
    | "effect"
    | "victory";
  vfx?: BattleVfxKind;
  actor: 0 | 1;
  cardId?: number;
  sourceInstanceId?: string;
  targetInstanceId?: string;
  targetPlayer?: 0 | 1;
  amount?: number;
  /** True when a unit drops from full HP directly to 0 in a single strike or effect. */
  oneShot?: boolean;
  summary: string;
}

export interface PendingEffectTarget {
  player: 0 | 1;
  sourceInstanceId: string | null;
  sourceCardId: number;
  /** Side of the board containing valid targets (defaults to "enemy"). */
  targetSide?: "enemy" | "ally" | "ally_or_leader";
  /** Optional ability granted when resolving "grant_ability_ally". */
  ability?: AbilityType;
  kind:
    | "damage_unit"
    | "destroy_unit"
    | "bounce_unit"
    | "return_deck_unit"
    | "freeze_unit"
    | "freeze_leader_unit"
    | "remove_effects_unit"
    | "debuff_unit"
    | "buff_ally_unit"
    | "heal_ally_unit"
    | "full_heal_ally_unit"
    | "grant_ability_ally"
    | "grant_shield_ally";
  amount: number;
  hpAmount?: number;
  validTargetIds: string[];
  summary: string;
}

export interface BattleState {
  id: string;
  turn: number;
  activePlayer: 0 | 1;
  phase: "main" | "finished";
  winner: 0 | 1 | null;
  winReason: "hp_zero" | "deck_out" | "forfeit" | "timeout" | "ragequit" | null;
  players: [BattlePlayerState, BattlePlayerState];
  /** Active mandatory target prompt (e.g. on-deployment single-target damage/KO/freeze). */
  pendingTarget?: PendingEffectTarget | null;
  /** Additional queued mandatory targets if one card triggers multiple targeted effects. */
  pendingTargetQueue?: PendingEffectTarget[];
  /** Consecutive server-skipped (AFK) turns per player; reset when that player acts. */
  afkStrikes?: [number, number];
  /** Optional battlefield weather / terrain modifier active on every turn start. */
  arenaHazard?: ArenaHazardId;
  /** Optional custom room rules enforced directly by the battle engine. */
  roomRules?: {
    drawPerTurn?: 1 | 2;
    banSpDeck?: boolean;
    banEvents?: boolean;
    banPerks?: boolean;
    maxRarity?: 0 | 2 | 3 | 4;
  };
  /** Equipped achievement perk IDs per seat (display + combat triggers). */
  equippedPerks?: [string | null, string | null];
  /** Remaining first-Guard HP bonus per seat (consumed when that player summons their first Guard). */
  firstGuardHpBonus?: [number, number];
  /** Remaining first-unit ATK bonus per seat (consumed on first character summoned). */
  firstUnitAtkBonus?: [number, number];
  /** Remaining first-unit Shield perk flag per seat (consumed on first character summoned). */
  firstUnitShield?: [boolean, boolean];
  events: BattleEvent[];
  nextEventSeq: number;
  nextInstanceSeq: number;
}

export type BattleAction =
  | { type: "play_hand"; handIndex: number; targetInstanceId?: string; slotIndex?: number }
  | { type: "summon_sp"; spIndex: number; slotIndex?: number }
  | { type: "select_effect_target"; targetInstanceId: string }
  | { type: "attack_unit"; attackerInstanceId: string; targetInstanceId: string }
  | { type: "attack_leader"; attackerInstanceId: string }
  | { type: "release_bank" }
  | { type: "end_turn" }
  | { type: "forfeit" };

export type AdminCheatCommand =
  | { type: "gain_energy"; amount: number }
  | { type: "fill_energy" }
  | { type: "set_max_energy"; amount: number }
  | { type: "add_bank"; amount: number }
  | { type: "unlock_bank" }
  | { type: "add_symbol"; symbol: "Blue" | "Purple" | "Green" | "Yellow"; amount: number }
  | { type: "add_all_symbols"; amount: number }
  | { type: "draw_cards"; amount: number }
  | { type: "add_card_hand"; cardId: number }
  | { type: "add_card_sp"; cardId: number }
  | { type: "summon_card"; cardId: number; slotIndex?: number }
  | { type: "heal_self"; amount: number }
  | { type: "damage_self"; amount: number }
  | { type: "set_self_hp"; amount: number }
  | { type: "heal_opp"; amount: number }
  | { type: "damage_opp"; amount: number }
  | { type: "set_opp_hp"; amount: number }
  | { type: "ready_all_units" }
  | { type: "buff_all_allies"; attack: number; hp: number }
  | { type: "shield_all_allies" }
  | { type: "clear_opp_field" }
  | { type: "clear_pending_target" }
  | { type: "instant_win" }
  | { type: "instant_lose" };

export type PvpMatchMode = "ranked" | "casual" | "private";

export interface MatchmakingStatus {
  queued: boolean;
  mode: "ranked" | "casual" | null;
  deckId: string | null;
  joinedAt: string | null;
  matchedRoomCode: string | null;
  counts: { ranked: number; casual: number };
}

export interface PvpRoomView {
  code: string;
  matchMode: PvpMatchMode;
  prepDeadlineAt: string | null;
  host: RoomParticipant;
  guest: RoomParticipant | null;
  wager: WagerConfig;
  status: "waiting" | "playing" | "trophy_pending" | "finished" | "cancelled";
  winnerUserId: string | null;
  loserUserId: string | null;
  trophyClaimedCardId: number | null;
  loserEligibleTrophyCards: { cardId: number; quantity: number }[];
  battle: BattleState | null;
  messages: RoomChatMessage[];
  turnDeadlineAt: string | null;
  actionSeq: number;
  timeoutClaimable: boolean;
  ragequitDetected: boolean;
  updatedAt: string;
  /** Server clock (ISO) at the time the view was built, for skew-free countdowns. */
  serverNow: string;
  /** Turn length in seconds enforced by the server. */
  turnSeconds: number;
  /** AFK strikes per seat (host, guest). */
  afkStrikes: [number, number];
  /** Per seat: heartbeat is stale (opponent or self likely disconnected). */
  disconnected: [boolean, boolean];
  /** Seconds without heartbeat after which the active player forfeits. */
  disconnectSeconds: number;
}

export type PvpLeagueKey =
  | "earthling"
  | "z_fighter"
  | "super_saiyan"
  | "ssj_god"
  | "ultra_instinct";

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  avatar: string | null;
  rankPoints: number;
  leagueKey: PvpLeagueKey;
  wins: number;
  losses: number;
  winRate: number;
  battleLevel: number;
  ragequits: number;
}

export type ArenaBiomeId =
  | "kame_house"
  | "desert_wastes"
  | "namek"
  | "android_island"
  | "cell_games"
  | "sacred_kai"
  | "snake_way"
  | "tournament_power";

export interface AiCampaignLevel {
  level: number;
  isTutorial: boolean;
  key: string;
  biome: ArenaBiomeId;
  bossCardId: number;
  sleeve: string;
  startingHp: number;
  /** Optional override for the player's starting HP (e.g. tutorial gives player 30k vs 8k). */
  playerStartingHp?: number;
  /** Optional starting energy bonus for the player (e.g. tutorial starts strong). */
  playerBonusEnergy?: number;
  aiDifficulty: "tutorial" | "easy" | "normal" | "hard" | "hardcore" | "majin_buu" | "goku_eogt";
  rewardZeni: number;
  rewardXp: number;
  preferredIcon: CardIcon;
  maxRarity: CardRarity;
}

export interface CwProfileSummary {
  userId: string;
  discordId: string | null;
  username: string;
  avatar: string | null;
  zeni: number;
  zeniSource: "server" | "local";
  battleLevel: number;
  battleXp: number;
  /** Official DBFR site/Discord profile card level (drives Leader bonus HP scaling). */
  siteLevel?: number;
  /** Official DBFR site/Discord profile card total XP. */
  siteXp?: number;
  /** Extra leader HP granted from `siteLevel` (+250 HP per level, max +25,000 HP). */
  levelHpBonus?: number;
  rankPoints: number;
  leagueKey: PvpLeagueKey;
  wins: number;
  losses: number;
  ragequits: number;
  pvpCooldownUntil: string | null;
  aiLevelCleared: number;
  defeatedBosses: string[];
  seenCardIds?: number[];
  foilCardIds?: number[];
  boosterTickets?: number;
  pityState?: Record<string, { leg: number; sup: number }>;
  claimedSeenMilestones?: number[];
  activeSoloSave?: ActiveSoloSave | null;
  puzzleCompletedToday?: boolean;
  kiShards: number;
  packsOpened: number;
  uniqueCards: number;
  totalCardsOwned: number;
  starterClaimed: boolean;
}
