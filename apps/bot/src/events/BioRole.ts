// SPDX-License-Identifier: Apache-2.0
import { container, injectable, inject } from "tsyringe";
import { Bot, Discord, On, Once, type ArgsOf } from "discordx";
import type { Client, GuildMember } from "discord.js";
import { env } from "~/lib/env";
import { logger } from "~/lib/logger";
import { CronRegistry } from "~/lib/cron-registry";
import { SettingsService } from "~/services/SettingsService";
import { formatWrittenIdentity } from "~/services/NameHistoryService";

/** Default supporter / invite-in-status role on Dragon Ball FR. */
export const DEFAULT_URL_IN_BIO_ROLE_ID = "935209498862317698";

const BUILTIN_INVITE_PATTERNS: readonly RegExp[] = [
  /(?:https?:\/\/)?(?:www\.)?discord\.gg\/dragonballfr(?![a-z0-9_-])/i,
  /(?:^|[\s|•·\-_/([«"'~*])\.?gg\/dragonballfr(?![a-z0-9_-])/i,
  /(?:https?:\/\/)?(?:www\.)?discord(?:app)?\.com\/invite\/dragonballfr(?![a-z0-9_-])/i,
  /(?:https?:\/\/)?(?:www\.)?dragonballfr\.com(?![a-z0-9_-])/i,
];

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cleanStatusText(raw: string): string {
  return raw.replace(/[\u200B-\u200D\uFEFF]/g, "").trim();
}

/**
 * Returns true when `text` contains the direct server invite or canonical link:
 *   - `https://discord.gg/dragonballfr` / `discord.gg/dragonballfr`
 *   - `.gg/dragonballfr` / `gg/dragonballfr`
 *   - `discord.com/invite/dragonballfr`
 *   - `https://dragonballfr.com` / `dragonballfr.com`
 *   - plus any custom `SERVER_INVITE_URL` or guild vanity code passed in `extraPatterns`.
 */
export function hasServerInviteInText(
  text: string | null | undefined,
  extraPatterns: readonly string[] = [],
): boolean {
  if (!text) return false;
  const cleaned = cleanStatusText(text);
  if (!cleaned) return false;

  for (const re of BUILTIN_INVITE_PATTERNS) {
    if (re.test(cleaned)) return true;
  }

  const lower = cleaned.toLowerCase();
  for (const raw of extraPatterns) {
    const norm = raw
      .replace(/^https?:\/\//i, "")
      .replace(/^www\./i, "")
      .replace(/\/+$/, "")
      .trim()
      .toLowerCase();
    if (!norm) continue;
    if (lower.includes(norm)) return true;
    const vanityMatch = /^(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)?([a-z0-9_-]{2,})$/i.exec(
      norm,
    );
    if (vanityMatch?.[1]) {
      const code = escapeRegex(vanityMatch[1]);
      if (new RegExp(`(?:^|[\\s|•·\\-_/(])\\.?gg\\/${code}(?![a-z0-9_-])`, "i").test(cleaned)) {
        return true;
      }
    }
  }
  return false;
}

/** Checks custom status, Rich Presence activities, and display/nick text for the server link. */
export function memberHasServerInvite(
  member: Pick<GuildMember, "presence" | "nickname" | "user">,
  extraPatterns: readonly string[] = [],
): { matched: boolean; source: string | null } {
  for (const activity of member.presence?.activities ?? []) {
    const fields = [
      activity.state,
      activity.name,
      activity.details,
      activity.url,
      activity.assets?.largeText,
      activity.assets?.smallText,
    ];
    for (const field of fields) {
      if (hasServerInviteInText(field, extraPatterns)) {
        return { matched: true, source: cleanStatusText(field ?? "").slice(0, 120) };
      }
    }
  }
  if (hasServerInviteInText(member.nickname, extraPatterns)) {
    return { matched: true, source: `pseudo serveur : ${member.nickname}` };
  }
  if (hasServerInviteInText(member.user?.globalName, extraPatterns)) {
    return { matched: true, source: `nom global : ${member.user.globalName}` };
  }
  return { matched: false, source: null };
}

/**
 * Automatically grants or removes role `935209498862317698` (overridable via `role.url_in_bio` /
 * `URL_IN_BIO_ROLE_ID`) whenever a member adds or removes the Dragon Ball FR server link
 * (`discord.gg/dragonballfr`, `.gg/dragonballfr`, `discord.com/invite/dragonballfr`,
 * `dragonballfr.com`) in their Discord Custom Status / Activity.
 *
 * Note: Discord Bot API does not expose the profile "About Me" bio field to bots; Custom Status
 * and Rich Presence activities are monitored in real time via `presenceUpdate` + every 15 min.
 */
@Discord()
@Bot("shenron")
@injectable()
export class BioRoleEvent {
  constructor(
    @inject(CronRegistry) private cron: CronRegistry,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  private extraPatterns(member: GuildMember): string[] {
    const out: string[] = [];
    if (env.SERVER_INVITE_URL?.trim()) out.push(env.SERVER_INVITE_URL.trim());
    if (member.guild?.vanityURLCode?.trim()) {
      out.push(`discord.gg/${member.guild.vanityURLCode.trim()}`);
    }
    return out;
  }

  async resolveRoleId(): Promise<string> {
    const configured = await this.settings.getSnowflake("role.url_in_bio").catch(() => undefined);
    return configured || env.URL_IN_BIO_ROLE_ID?.trim() || DEFAULT_URL_IN_BIO_ROLE_ID;
  }

  async sync(member: GuildMember): Promise<"added" | "removed" | "noop"> {
    if (member.guild.id !== env.GUILD_ID) return "noop";
    if (member.user?.bot) return "noop";
    if (!(await this.settings.getBool("features.bio_role", true))) return "noop";

    const roleId = await this.resolveRoleId();
    if (!roleId) return "noop";

    const extra = this.extraPatterns(member);
    const isOffline = !member.presence || member.presence.status === "offline";
    const { matched, source } = memberHasServerInvite(member, extra);
    const hasRole = member.roles.cache.has(roleId);

    // Offline guard: Discord hides custom status when a member is offline, so never strip
    // the role solely because presence is offline/unavailable.
    if (isOffline && !matched) return "noop";

    try {
      if (matched && !hasRole) {
        await member.roles.add(roleId, "Lien Dragon Ball FR détecté dans le statut/activité");
        await this.logRoleChange(member, roleId, true, source);
        return "added";
      }
      if (!matched && hasRole) {
        await member.roles.remove(roleId, "Lien Dragon Ball FR retiré du statut/activité");
        await this.logRoleChange(member, roleId, false, null);
        return "removed";
      }
    } catch (err) {
      logger.warn({ err, userId: member.id, roleId }, "bio-role sync failed");
    }
    return "noop";
  }

  private async logRoleChange(
    member: GuildMember,
    roleId: string,
    added: boolean,
    matchedText: string | null,
  ): Promise<void> {
    try {
      const { LogService } = await import("~/services/LogService");
      if (!container.isRegistered(LogService)) return;
      const logs = container.resolve(LogService);
      const embed = logs
        .makeEmbed(
          added
            ? "🔗 Rôle Soutien attribué (lien en statut)"
            : "🔗 Rôle Soutien retiré (lien retiré)",
          added ? 0x22c55e : 0x64748b,
        )
        .setThumbnail(member.user.displayAvatarURL())
        .addFields(
          {
            name: "Membre",
            value: formatWrittenIdentity({
              id: member.id,
              username: member.user.username,
              globalName: member.user.globalName,
              displayName: member.displayName,
            }),
            inline: true,
          },
          { name: "Rôle", value: `<@&${roleId}>`, inline: true },
          ...(matchedText
            ? [{ name: "Statut détecté", value: `\`${matchedText}\``, inline: false }]
            : []),
        );
      await logs.send(member.client, "members", embed);
    } catch {
      // Best-effort log
    }
  }

  @Once({ event: "clientReady" })
  async onReady([client]: [Client]) {
    this.cron.register({
      name: "bio-role-scan",
      description:
        "Scan des présences/statuts pour attribuer ou retirer automatiquement le rôle lien serveur",
      intervalMs: 15 * 60_000, // 15 min
      fn: () => this.scanAll(client),
    });
    await this.scanAll(client);
  }

  async scanAll(client: Client) {
    const guild = client.guilds.cache.get(env.GUILD_ID);
    if (!guild) return;
    const members = await guild.members
      .fetch({ withPresences: true })
      .catch(() => guild.members.fetch().catch(() => null));
    if (!members) return;
    for (const m of members.values()) {
      await this.sync(m);
    }
  }

  @On({ event: "presenceUpdate" })
  async onPresence([_oldP, newP]: ArgsOf<"presenceUpdate">) {
    const member = newP.member;
    if (member && member.guild.id === env.GUILD_ID) await this.sync(member);
  }

  @On({ event: "guildMemberUpdate" })
  async onMemberUpdate([oldM, newM]: ArgsOf<"guildMemberUpdate">) {
    if (newM.guild.id !== env.GUILD_ID || oldM.partial) return;
    if (oldM.nickname !== newM.nickname) {
      await this.sync(newM);
    }
  }
}
