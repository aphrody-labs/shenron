import { container, singleton, inject } from "tsyringe";
import { Client, type GuildMember } from "discord.js";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import type {
  AchievementRow,
  BotUserRow,
  CosmeticType,
  FusionRow,
  InventoryRow,
  ShopItemRow,
} from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { FUSION_XP_BONUS_RATIO, FUSION_ZENI_BONUS_RATIO } from "~/lib/constants";
import { logger } from "~/lib/logger";
import { applyZeniRace } from "@aphrody/shenron-config/races";
import { SettingsService } from "~/services/SettingsService";
import { AntiCheatService, type ZeniSource } from "~/services/AntiCheatService";
import { InflationService } from "~/services/InflationService";

export const ZENI_MAX = Number.MAX_SAFE_INTEGER;
export const DEFAULT_ECONOMY_LOG_THRESHOLD = 10_000;

export type { AchievementRow, BotUserRow, CosmeticType, FusionRow, InventoryRow, ShopItemRow };

export const EQUIPPED_FIELD = {
  card: "equippedCard",
  badge: "equippedBadge",
  color: "equippedColor",
  title: "equippedTitle",
  banner: "equippedBanner",
} as const satisfies Record<CosmeticType, keyof BotUserRow>;

export const ROLE_COSMETICS: ReadonlySet<CosmeticType> = new Set(["color", "title", "badge"]);

export function isDefaultCard(type: CosmeticType, key: string): boolean {
  return type === "card" && (key === "default" || key === "card_default");
}

export interface ZeniCreditOptions {
  propagateFusion?: boolean;
  kind?: "game" | "stake" | "other";
  source?: ZeniSource;
  applyRace?: boolean;
}

@singleton()
export class EconomyService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async ensureUser(userId: string): Promise<void> {
    await this.backend.economy.ensureUser(userId);
  }

  async getBalance(userId: string): Promise<number> {
    return this.backend.rpcOr<number>("economy.getBalance", { userId }, 0);
  }

  async addZeni(
    userId: string,
    amount: number,
    options: ZeniCreditOptions = { propagateFusion: true },
  ): Promise<number | undefined> {
    return (await this.creditZeni(userId, amount, options)).fusionBonus;
  }

  async creditZeni(
    userId: string,
    amount: number,
    options: ZeniCreditOptions = { propagateFusion: true },
  ): Promise<{ credited: number; fusionBonus?: number }> {
    if (!Number.isFinite(amount)) throw new Error("Montant de zénis invalide.");
    amount = Math.trunc(amount);
    const isStake = options.kind === "stake";
    const source: ZeniSource = options.source ?? (options.kind === "game" ? "game" : "other");
    const propagateFusion = isStake ? false : (options.propagateFusion ?? true);

    const user = amount > 0 ? await this.getUser(userId) : undefined;
    if (amount > 0 && !isStake && source !== "admin" && user?.zeniFrozen) {
      return { credited: 0 };
    }

    let finalAmount = amount;
    if (amount > 0 && !isStake && options.applyRace !== false && user?.race) {
      finalAmount = applyZeniRace(user.race, amount, options.kind === "game");
      // Active Race War Champion bonus: +10% Zeni all week for members of the winning faction.
      try {
        const rawRw = await this.settings.getRaw("engage.racewar.state");
        if (rawRw) {
          const parsed = JSON.parse(rawRw) as { championRace?: string | null };
          if (parsed.championRace && parsed.championRace === user.race) {
            finalAmount = Math.round(finalAmount * 1.1);
          }
        }
      } catch {}
    }

    const res = await this.backend.rpcOr<{
      credited: number;
      balanceAfter: number;
      fusionBonus?: number;
    }>(
      "economy.creditZeni",
      {
        userId,
        amount: finalAmount,
        source,
        kind: options.kind ?? "other",
        propagateFusion,
      },
      { credited: 0, balanceAfter: 0 },
    );

    if (res.credited > 0 && source !== "admin" && !isStake) {
      try {
        await container.resolve(AntiCheatService).inspect({
          userId,
          amount: res.credited,
          balanceAfter: res.balanceAfter,
          source,
        });
      } catch (err) {
        logger.debug({ err, userId }, "anticheat inspect skipped");
      }
    }

    // Log large non-game/non-admin Zeni credits to `economy` (games log to `games`, admin logs directly).
    if (res.credited > 0 && source !== "admin" && source !== "game" && !isStake) {
      const minLog = await this.settings
        .getInt("logs.economy.min_amount", DEFAULT_ECONOMY_LOG_THRESHOLD)
        .catch(() => DEFAULT_ECONOMY_LOG_THRESHOLD);
      if (res.credited >= minLog) {
        void this.emitEconomyLog("💰 Crédit Zénis important", 0xf59e0b, [
          { name: "Membre", value: `<@${userId}> (\`${userId}\`)`, inline: true },
          { name: "Source", value: `\`${source}\``, inline: true },
          { name: "Montant", value: `**+${formatZeni(res.credited, "fr")}**`, inline: true },
          { name: "Solde après", value: `**${formatZeni(res.balanceAfter, "fr")}**`, inline: true },
        ]);
      }
    }

    return { credited: res.credited, fusionBonus: res.fusionBonus };
  }

  private async emitEconomyLog(
    title: string,
    color: number,
    fields: Array<{ name: string; value: string; inline?: boolean }>,
  ): Promise<void> {
    try {
      const { LogService } = await import("~/services/LogService");
      if (!container.isRegistered(LogService) || !container.isRegistered(Client)) return;
      const client = container.resolve(Client);
      const logs = container.resolve(LogService);
      const embed = logs.makeEmbed(title, color).addFields(...fields);
      await logs.send(client, "economy", embed);
    } catch {
      // Best-effort log: never break economy transactions.
    }
  }

  async removeZeni(userId: string, amount: number): Promise<boolean> {
    const res = await this.backend.economy.removeZeni(userId, Math.trunc(amount)).catch(() => ({
      ok: false,
      balance: 0,
    }));
    return Boolean(res.ok);
  }

  async removeZeniUpTo(userId: string, amount: number): Promise<number> {
    return this.backend.rpcOr<number>(
      "economy.removeZeniUpTo",
      { userId, amount: Math.trunc(amount) },
      0,
    );
  }

  async setZeni(userId: string, amount: number): Promise<void> {
    await this.backend.economy.setZeni(userId, Math.max(0, Math.min(ZENI_MAX, Math.trunc(amount))));
  }

  async fusionRatios(): Promise<{ xp: number; zeni: number }> {
    const [xp, zeni] = await Promise.all([
      this.settings.getFloat("xp.fusion.bonus_ratio", FUSION_XP_BONUS_RATIO),
      this.settings.getFloat("zeni.fusion.bonus_ratio", FUSION_ZENI_BONUS_RATIO),
    ]);
    return { xp, zeni };
  }

  async priceOf(basePrice: number): Promise<number> {
    return container.resolve(InflationService).priceOf(basePrice);
  }

  async listShop(type?: CosmeticType): Promise<ShopItemRow[]> {
    return this.backend.rpcOr<ShopItemRow[]>("economy.listShop", type ? { type } : {}, []);
  }

  async getShopItem(key: string): Promise<ShopItemRow | undefined> {
    const item = await this.backend.rpcOr<ShopItemRow | null>("economy.getShopItem", { key }, null);
    return item ?? undefined;
  }

  async setShopItemRole(key: string, roleId: string | null): Promise<boolean> {
    return this.backend.rpcOr<boolean>("economy.setShopItemRole", { key, roleId }, false);
  }

  async upsertShopItem(item: {
    key: string;
    type: CosmeticType;
    name: string;
    description?: string | null;
    price: number;
    roleId?: string | null;
    previewUrl?: string | null;
    enabled?: boolean;
  }): Promise<void> {
    await this.backend.rpc("economy.upsertShopItem", item as unknown as Record<string, unknown>);
  }

  async grantItem(userId: string, type: CosmeticType, key: string): Promise<void> {
    await this.backend.rpc("economy.grantItem", { userId, type, key });
  }

  async removeItem(userId: string, type: CosmeticType, key: string): Promise<void> {
    await this.backend.rpc("economy.removeItem", { userId, type, key });
  }

  async ownsItem(userId: string, type: CosmeticType, key: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>("economy.ownsItem", { userId, type, key }, false);
  }

  async purchase(
    userId: string,
    itemKey: string,
  ): Promise<{
    ok: boolean;
    reason?: string;
    price?: number;
    roleId?: string | null;
    name?: string;
    type?: CosmeticType;
  }> {
    const item = await this.getShopItem(itemKey);
    if (!item || !item.enabled) return { ok: false, reason: "Objet introuvable" };
    const price = await this.priceOf(item.price);
    const result = await this.backend.rpcOr<{
      ok: boolean;
      reason?: string;
      price?: number;
      roleId?: string | null;
      name?: string;
      type?: CosmeticType;
    }>(
      "economy.purchase",
      { userId, itemKey, price },
      {
        ok: false,
        reason: "Service boutique indisponible",
      },
    );
    if (result.ok) {
      const balanceAfter = await this.getBalance(userId).catch(() => null);
      void this.emitEconomyLog("🛒 Achat boutique", 0x38bdf8, [
        { name: "Acheteur", value: `<@${userId}> (\`${userId}\`)`, inline: true },
        {
          name: "Article",
          value: `**${result.name ?? item.name}** (\`${item.type}\`)`,
          inline: true,
        },
        {
          name: "Prix payé",
          value: `**−${formatZeni(result.price ?? price, "fr")}**`,
          inline: true,
        },
        ...(balanceAfter !== null
          ? [
              {
                name: "Solde restant",
                value: `**${formatZeni(balanceAfter, "fr")}**`,
                inline: true,
              },
            ]
          : []),
      ]);
    }
    return result;
  }

  async listInventory(userId: string): Promise<InventoryRow[]> {
    return this.backend.rpcOr<InventoryRow[]>("economy.listInventory", { userId }, []);
  }

  async getUser(userId: string): Promise<BotUserRow | undefined> {
    const u = await this.backend.rpcOr<BotUserRow | null>("economy.getUser", { userId }, null);
    return u ?? undefined;
  }

  async setEquipped(userId: string, type: CosmeticType, key: string | null): Promise<void> {
    await this.backend.rpc("economy.setEquipped", { userId, type, key });
  }

  async equippedKey(userId: string, type: CosmeticType): Promise<string | null> {
    const user = await this.getUser(userId);
    const val = user?.[EQUIPPED_FIELD[type]];
    return typeof val === "string" ? val : null;
  }

  async unequip(userId: string, type: CosmeticType): Promise<string | null> {
    const previous = await this.equippedKey(userId, type);
    await this.setEquipped(userId, type, null);
    return previous;
  }

  async equip(userId: string, type: CosmeticType, key: string): Promise<boolean> {
    if (!isDefaultCard(type, key) && !(await this.ownsItem(userId, type, key))) return false;
    await this.setEquipped(userId, type, key);
    return true;
  }

  async cosmeticRoleId(type: CosmeticType, key: string | null): Promise<string | null> {
    if (!key || !ROLE_COSMETICS.has(type)) return null;
    const item = await this.getShopItem(key);
    return item && item.type === type ? (item.roleId ?? null) : null;
  }

  async equipCosmetic(
    member: GuildMember,
    type: CosmeticType,
    key: string,
  ): Promise<{ ok: boolean; previous: string | null; roleGranted: boolean }> {
    const previous = await this.equippedKey(member.id, type);
    if (!(await this.equip(member.id, type, key))) {
      return { ok: false, previous, roleGranted: false };
    }
    const [oldRole, newRole] = await Promise.all([
      previous !== key ? this.cosmeticRoleId(type, previous) : Promise.resolve(null),
      this.cosmeticRoleId(type, key),
    ]);
    if (oldRole && oldRole !== newRole && member.roles.cache.has(oldRole)) {
      await member.roles
        .remove(oldRole, `Équipement ${type} remplacé`)
        .catch((err) => logger.warn({ err, roleId: oldRole }, "cosmetic role removal failed"));
    }
    let roleGranted = false;
    if (newRole) {
      roleGranted = await member.roles
        .add(newRole, `Équipement ${type}:${key}`)
        .then(() => true)
        .catch((err) => {
          logger.warn({ err, roleId: newRole }, "cosmetic role grant failed");
          return false;
        });
    }
    return { ok: true, previous, roleGranted };
  }

  async unequipCosmetic(
    member: GuildMember,
    type: CosmeticType,
  ): Promise<{ previous: string | null; roleRemoved: boolean }> {
    const previous = await this.unequip(member.id, type);
    const roleId = await this.cosmeticRoleId(type, previous);
    if (!roleId || !member.roles.cache.has(roleId)) return { previous, roleRemoved: false };
    const roleRemoved = await member.roles
      .remove(roleId, `Équipement ${type} retiré`)
      .then(() => true)
      .catch(() => false);
    return { previous, roleRemoved };
  }

  async getFusion(userId: string): Promise<FusionRow | undefined> {
    const f = await this.backend.rpcOr<FusionRow | null>("fusions.get", { userId }, null);
    return f ?? undefined;
  }

  async partnerOf(userId: string): Promise<string | null> {
    const f = await this.getFusion(userId);
    if (!f) return null;
    return f.userA === userId ? f.userB : f.userA;
  }

  async createFusion(a: string, b: string): Promise<boolean> {
    if (a === b) return false;
    return this.backend.rpcOr<boolean>("fusions.create", { a, b }, false);
  }

  async breakFusion(userId: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>("fusions.break", { userId }, false);
  }

  async listAllFusions(): Promise<FusionRow[]> {
    return this.backend.rpcOr<FusionRow[]>("fusions.listAll", {}, []);
  }

  async grantAchievement(userId: string, code: string): Promise<boolean> {
    return this.backend.rpcOr<boolean>("economy.grantAchievement", { userId, code }, false);
  }

  async revokeAchievement(userId: string, code: string): Promise<void> {
    await this.backend.rpc("economy.revokeAchievement", { userId, code });
  }

  async listAchievements(userId: string): Promise<AchievementRow[]> {
    return this.backend.rpcOr<AchievementRow[]>("economy.listAchievements", { userId }, []);
  }

  async topRich(limit = 10, offset = 0): Promise<BotUserRow[]> {
    return this.backend.rpcOr<BotUserRow[]>("economy.topRich", { limit, offset }, []);
  }

  async listRegisteredIds(): Promise<string[]> {
    return this.backend.rpcOr<string[]>("economy.listRegisteredIds", {}, []);
  }
}
