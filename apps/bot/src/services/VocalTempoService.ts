import { singleton, inject } from "tsyringe";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  OverwriteType,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  UserSelectMenuBuilder,
  type Guild,
  type GuildMember,
  type MessageCreateOptions,
  type OverwriteResolvable,
  type VoiceChannel,
} from "discord.js";
import { RACE_ROLE_IDS } from "@aphrody/shenron-config/races";
import { BackendClient } from "~/lib/backend-client";
import { env } from "~/lib/env";
import { BRAND_FOOTER, BRAND_ICON_URL } from "~/lib/embeds";

export interface VocalTempoRecord {
  channelId: string;
  ownerId: string;
  createdAt: number;
}

/** Role "Jugé par Enma" on Dragon Ball FR — explicitly denied ViewChannel & Connect on temp voice channels. */
export const DEFAULT_ENMA_ROLE_ID = "1405635615827034194";

/**
 * Resolves the Discord race role IDs that must be allowed to enter temporary voice channels.
 * Filters against `guild.roles.cache` when populated so Discord never rejects an unknown role ID;
 * falls back to all `RACE_ROLE_IDS` in minimal test guilds where `roles.cache` is omitted.
 */
export function resolveTempoRaceRoleIds(
  guild: Pick<Guild, "roles"> | null | undefined,
  enmaRoleId?: string | null,
): string[] {
  const cache = guild?.roles?.cache;
  const hasCache = Boolean(cache && cache.size > 0);
  return RACE_ROLE_IDS.filter(
    (roleId) => roleId !== enmaRoleId && (!hasCache || Boolean(cache?.has(roleId))),
  );
}

export interface VocalThemeSpec {
  id: string;
  label: string;
  emoji: string;
  prefix: string;
}

export const VOCAL_THEMES: readonly VocalThemeSpec[] = [
  { id: "vocal", label: "Vocal Classique", emoji: "🔊", prefix: "🔊・Vocal" },
  { id: "sanctuaire", label: "Sanctuaire de Shenron", emoji: "🐉", prefix: "🐉・Sanctuaire" },
  { id: "capsule", label: "Capsule Corp", emoji: "⚡", prefix: "⚡・Capsule" },
  { id: "kaio", label: "Planète de Kaio", emoji: "🌌", prefix: "🌌・Planète Kaio" },
  { id: "karin", label: "Tour de Karin", emoji: "☁️", prefix: "☁️・Tour Karin" },
  { id: "namek", label: "Planète Namek", emoji: "🌿", prefix: "🌿・Namek" },
  { id: "arene", label: "Arène du Tenkaichi", emoji: "🥊", prefix: "🥊・Arène" },
  { id: "esprit", label: "Salle de l'Esprit", emoji: "⏳", prefix: "⏳・Salle Esprit" },
  { id: "beerus", label: "Temple de Beerus", emoji: "🔮", prefix: "🔮・Temple Beerus" },
] as const;

export const DEFAULT_VOCAL_THEME_ID = "vocal";

export interface VocalUserPrefs {
  themeId: string;
  userLimit: number;
}

export function resolveVocalTheme(themeId: string | null | undefined): VocalThemeSpec {
  return VOCAL_THEMES.find((t) => t.id === themeId) ?? VOCAL_THEMES[0]!;
}

/** Picks the lowest positive index (#1, #2, ...) not already used by active temp voice channels. */
export function pickLowestChannelIndex(existingNames: Iterable<string>): number {
  const used = new Set<number>();
  for (const name of existingNames) {
    const match = /#(\d+)\b/.exec(name);
    if (match) {
      const n = Number(match[1]);
      if (Number.isInteger(n) && n >= 1) used.add(n);
    }
  }
  let idx = 1;
  while (used.has(idx)) idx++;
  return idx;
}

/**
 * Formats a clean Dragon Ball themed temporary voice channel name.
 * Intentionally NEVER incorporates the creator's username or displayName.
 */
export function formatTempoChannelName(themeId: string | null | undefined, index: number): string {
  const theme = resolveVocalTheme(themeId);
  const safeIndex = Math.max(1, Math.floor(index));
  return `${theme.prefix} #${safeIndex}`.slice(0, 100);
}

/** Extracts the numeric index (#N) from a temp channel name, defaulting to 1. */
export function extractChannelIndex(name: string): number {
  const match = /#(\d+)\b/.exec(name);
  if (!match) return 1;
  const n = Number(match[1]);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

function toBigIntBits(bits: unknown): bigint {
  if (typeof bits === "bigint") return bits;
  if (typeof bits === "number") return BigInt(bits);
  if (Array.isArray(bits)) {
    return bits.reduce<bigint>((acc, b) => acc | (typeof b === "bigint" ? b : 0n), 0n);
  }
  return 0n;
}

export function buildVocalControlPanel(opts: {
  channelName: string;
  ownerId: string;
  locked: boolean;
  hidden: boolean;
  userLimit: number;
  themeId: string;
}): MessageCreateOptions {
  const theme = resolveVocalTheme(opts.themeId);
  const statusBits = [
    opts.locked ? "🔒 Verrouillé" : "🔓 Ouvert",
    opts.hidden ? "👻 Masqué" : "👁️ Visible",
    opts.userLimit > 0 ? `👥 Limite : **${opts.userLimit}**` : "👥 Limite : **Illimitée**",
  ].join(" · ");

  const embed = new EmbedBuilder()
    .setColor(0xf59e0b)
    .setAuthor({ name: "SHENRON · CONTRÔLE VOCAL", iconURL: BRAND_ICON_URL })
    .setTitle(`${theme.emoji} Panneau de contrôle — ${opts.channelName}`)
    .setDescription(
      [
        `Propriétaire actuel : <@${opts.ownerId}>`,
        `État : ${statusBits}`,
        "",
        "Utilise les boutons et menus ci-dessous pour gérer ton salon en direct.",
        "*Les images sont autorisées de facto · Si le propriétaire quitte le salon, un membre présent peut le revendiquer.*",
      ].join("\n"),
    )
    .setFooter({ text: BRAND_FOOTER });

  const row1 = new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("voc:lock")
      .setLabel(opts.locked ? "Déverrouiller" : "Verrouiller")
      .setEmoji(opts.locked ? "🔓" : "🔒")
      .setStyle(opts.locked ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("voc:hide")
      .setLabel(opts.hidden ? "Rendre visible" : "Masquer")
      .setEmoji(opts.hidden ? "👁️" : "👻")
      .setStyle(opts.hidden ? ButtonStyle.Success : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId("voc:limit")
      .setLabel("Limite")
      .setEmoji("👥")
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId("voc:claim")
      .setLabel("Revendiquer")
      .setEmoji("✋")
      .setStyle(ButtonStyle.Primary),
  );

  const row2 = new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(
    new StringSelectMenuBuilder()
      .setCustomId("voc:theme")
      .setPlaceholder("🎨 Changer le thème Dragon Ball du salon...")
      .addOptions(
        VOCAL_THEMES.map((t) => ({
          label: t.label,
          value: t.id,
          emoji: t.emoji,
          default: t.id === theme.id,
        })),
      ),
  );

  const row3 = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId("voc:allow")
      .setPlaceholder("✅ Autoriser un membre (accès même verrouillé/masqué)")
      .setMinValues(1)
      .setMaxValues(1),
  );

  const row4 = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId("voc:ban")
      .setPlaceholder("🚫 Expulser & bannir un membre de tes vocaux")
      .setMinValues(1)
      .setMaxValues(1),
  );

  const row5 = new ActionRowBuilder<UserSelectMenuBuilder>().addComponents(
    new UserSelectMenuBuilder()
      .setCustomId("voc:transfer")
      .setPlaceholder("👑 Transférer la propriété du salon à un membre")
      .setMinValues(1)
      .setMaxValues(1),
  );

  return { embeds: [embed], components: [row1, row2, row3, row4, row5] };
}

@singleton()
export class VocalTempoService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  private async readSetting(key: string): Promise<string | null> {
    if (!this.backend?.settings?.list) return null;
    const res = await this.backend.settings.list(env.GUILD_ID).catch(() => null);
    const fromMap = res?.settings?.[key];
    if (typeof fromMap === "string") return fromMap;
    const entry = res?.entries?.find((e) => e.key === key);
    return typeof entry?.value === "string" ? entry.value : null;
  }

  private async writeSetting(key: string, value: string): Promise<void> {
    if (!this.backend?.settings?.set) return;
    await this.backend.settings.set(env.GUILD_ID, key, value).catch(() => null);
  }

  async resolveEnmaRoleId(): Promise<string> {
    const raw = await this.readSetting("vocal.enma_role_id");
    if (raw && /^\d{17,20}$/.test(raw.trim())) return raw.trim();
    return DEFAULT_ENMA_ROLE_ID;
  }

  async getUserPrefs(userId: string): Promise<VocalUserPrefs> {
    const raw = await this.readSetting(`engage.voct.pref.${userId}`);
    if (!raw) return { themeId: DEFAULT_VOCAL_THEME_ID, userLimit: 0 };
    try {
      const parsed = JSON.parse(raw) as Partial<VocalUserPrefs>;
      const theme = resolveVocalTheme(parsed.themeId);
      const userLimit =
        typeof parsed.userLimit === "number" &&
        Number.isInteger(parsed.userLimit) &&
        parsed.userLimit >= 0 &&
        parsed.userLimit <= 99
          ? parsed.userLimit
          : 0;
      return { themeId: theme.id, userLimit };
    } catch {
      return { themeId: DEFAULT_VOCAL_THEME_ID, userLimit: 0 };
    }
  }

  async saveUserPrefs(userId: string, patch: Partial<VocalUserPrefs>): Promise<VocalUserPrefs> {
    const current = await this.getUserPrefs(userId);
    const next: VocalUserPrefs = {
      themeId: patch.themeId ? resolveVocalTheme(patch.themeId).id : current.themeId,
      userLimit:
        typeof patch.userLimit === "number"
          ? Math.max(0, Math.min(99, Math.floor(patch.userLimit)))
          : current.userLimit,
    };
    await this.writeSetting(`engage.voct.pref.${userId}`, JSON.stringify(next));
    return next;
  }

  async createFor(
    guild: Guild,
    owner: GuildMember,
    hubParentId: string | undefined,
  ): Promise<VoiceChannel> {
    const parent = hubParentId ? await guild.channels.fetch(hubParentId).catch(() => null) : null;
    const category = parent?.type === ChannelType.GuildCategory ? parent : null;
    const [bannedIds, enmaRoleId, prefs, activeRecords] = await Promise.all([
      this.listBans(owner.id),
      this.resolveEnmaRoleId(),
      this.getUserPrefs(owner.id),
      this.listAll(),
    ]);

    // Inherit parent category overwrites so jail/muted/staff rules are preserved when adding
    // @everyone images, Enma isolation, owner, bot, and persistent vocal-ban overwrites.
    const overwrites = new Map<string, OverwriteResolvable>();
    if (category?.permissionOverwrites?.cache) {
      for (const ow of category.permissionOverwrites.cache.values()) {
        overwrites.set(ow.id, {
          id: ow.id,
          type: ow.type,
          allow: ow.allow.bitfield,
          deny: ow.deny.bitfield,
        });
      }
    }

    // Grant AttachFiles + EmbedLinks de facto to @everyone and NEVER inherit a red `Connect` deny
    // from the parent voice category (a newly created temp vocal starts open to all race roles).
    const imageBits = PermissionFlagsBits.AttachFiles | PermissionFlagsBits.EmbedLinks;
    const clearEveryoneDenyBits = imageBits | PermissionFlagsBits.Connect;
    const existingEveryone = overwrites.get(guild.id);
    const everyoneAllow = toBigIntBits(existingEveryone?.allow) | imageBits;
    const everyoneDeny = toBigIntBits(existingEveryone?.deny) & ~clearEveryoneDenyBits;
    overwrites.set(guild.id, {
      id: guild.id,
      type: OverwriteType.Role,
      allow: everyoneAllow,
      deny: everyoneDeny,
    });

    // Grant ViewChannel + Connect + Speak to ALL 6 race roles (never Saiyan-only) so every race
    // can see and enter open temporary voice channels regardless of legacy category overwrites.
    const raceAccessBits =
      PermissionFlagsBits.ViewChannel | PermissionFlagsBits.Connect | PermissionFlagsBits.Speak;
    for (const raceRoleId of resolveTempoRaceRoleIds(guild, enmaRoleId)) {
      const existingRace = overwrites.get(raceRoleId);
      const raceAllow = toBigIntBits(existingRace?.allow) | raceAccessBits;
      const raceDeny = toBigIntBits(existingRace?.deny) & ~raceAccessBits;
      overwrites.set(raceRoleId, {
        id: raceRoleId,
        type: OverwriteType.Role,
        allow: raceAllow,
        deny: raceDeny,
      });
    }

    // Explicitly hide and lock temp voice channels from members with the "Jugé par Enma" role.
    if (enmaRoleId) {
      const enmaDenyBits =
        PermissionFlagsBits.ViewChannel |
        PermissionFlagsBits.Connect |
        PermissionFlagsBits.SendMessages;
      const existingEnma = overwrites.get(enmaRoleId);
      const enmaAllow = toBigIntBits(existingEnma?.allow) & ~enmaDenyBits;
      const enmaDeny = toBigIntBits(existingEnma?.deny) | enmaDenyBits;
      overwrites.set(enmaRoleId, {
        id: enmaRoleId,
        type: OverwriteType.Role,
        allow: enmaAllow,
        deny: enmaDeny,
      });
    }

    const botId = guild.members?.me?.id ?? guild.client?.user?.id;
    if (botId) {
      overwrites.set(botId, {
        id: botId,
        type: OverwriteType.Member,
        allow: [
          PermissionFlagsBits.ViewChannel,
          PermissionFlagsBits.Connect,
          PermissionFlagsBits.ManageChannels,
          PermissionFlagsBits.MoveMembers,
          PermissionFlagsBits.SendMessages,
          PermissionFlagsBits.AttachFiles,
          PermissionFlagsBits.EmbedLinks,
        ],
      });
    }

    // Owner gets moderation controls inside their vocal, intentionally WITHOUT ManageChannels
    // so they cannot manually rename the channel to arbitrary/username text.
    overwrites.set(owner.id, {
      id: owner.id,
      type: OverwriteType.Member,
      allow: [
        PermissionFlagsBits.ViewChannel,
        PermissionFlagsBits.Connect,
        PermissionFlagsBits.Speak,
        PermissionFlagsBits.MoveMembers,
        PermissionFlagsBits.MuteMembers,
        PermissionFlagsBits.DeafenMembers,
        PermissionFlagsBits.AttachFiles,
        PermissionFlagsBits.EmbedLinks,
      ],
    });

    for (const bannedId of bannedIds) {
      if (!bannedId || bannedId === owner.id || bannedId === botId) continue;
      overwrites.set(bannedId, {
        id: bannedId,
        type: OverwriteType.Member,
        deny: [PermissionFlagsBits.Connect],
      });
    }

    // Pick lowest free #N among currently tracked temp channels; never embed creator username.
    const activeNames: string[] = [];
    for (const rec of activeRecords) {
      const ch = guild.channels?.cache?.get?.(rec.channelId);
      if (ch && typeof ch.name === "string") activeNames.push(ch.name);
    }
    const index = pickLowestChannelIndex(activeNames);
    const name = formatTempoChannelName(prefs.themeId, index);

    const channel = (await guild.channels.create({
      name,
      type: ChannelType.GuildVoice,
      parent: category ? category.id : null,
      userLimit: prefs.userLimit,
      permissionOverwrites: [...overwrites.values()],
    })) as VoiceChannel;

    try {
      await this.backend.rpc("vocalTempo.create", { channelId: channel.id, ownerId: owner.id });
    } catch (err) {
      await channel.delete("vocal tempo row insert failed").catch(() => {});
      throw err;
    }
    return channel;
  }

  async transferOwner(
    channel: VoiceChannel,
    previousOwnerId: string,
    newOwnerId: string,
  ): Promise<void> {
    await this.backend.rpc("vocalTempo.create", { channelId: channel.id, ownerId: newOwnerId });
    await channel.permissionOverwrites
      .edit(newOwnerId, {
        ViewChannel: true,
        Connect: true,
        Speak: true,
        MoveMembers: true,
        MuteMembers: true,
        DeafenMembers: true,
        AttachFiles: true,
        EmbedLinks: true,
      })
      .catch(() => null);
    if (previousOwnerId && previousOwnerId !== newOwnerId) {
      await channel.permissionOverwrites.delete(previousOwnerId).catch(() => null);
    }
  }

  async isTempo(channelId: string): Promise<boolean> {
    return (await this.ownerOf(channelId)) !== null;
  }

  async ownerOf(channelId: string): Promise<string | null> {
    return this.backend.rpcOr<string | null>("vocalTempo.ownerOf", { channelId }, null);
  }

  async listAll(): Promise<VocalTempoRecord[]> {
    return this.backend.rpcOr<VocalTempoRecord[]>("vocalTempo.list", {}, []);
  }

  async remove(channelId: string) {
    await this.backend.rpc("vocalTempo.remove", { channelId }).catch(() => null);
  }

  async banUser(ownerId: string, targetId: string) {
    await this.backend.rpc("vocalTempo.ban", { ownerId, targetId });
  }

  async unbanUser(ownerId: string, targetId: string) {
    await this.backend.rpc("vocalTempo.unban", { ownerId, targetId });
  }

  async listBans(ownerId: string): Promise<string[]> {
    return this.backend.rpcOr<string[]>("vocalTempo.listBans", { ownerId }, []);
  }
}
