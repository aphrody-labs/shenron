// SPDX-License-Identifier: Apache-2.0
import { singleton, inject } from "tsyringe";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ContainerBuilder,
  MessageFlags,
  SectionBuilder,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder,
  ThumbnailBuilder,
  type GuildMember,
  type User,
} from "discord.js";
import { SettingsService } from "./SettingsService";

export type NameHistoryKind = "nick" | "username" | "globalName" | "initial";

export interface NameHistoryEntry {
  kind: NameHistoryKind;
  before: string | null;
  after: string | null;
  at: number;
  by?: string | null;
}

export const NAME_HISTORY_PREFIX = "engage.names.";
const MAX_ENTRIES_PER_USER = 50;
const DEDUPE_WINDOW_MS = 5_000;
const SITE_BASE = "https://dragonballfr.com";

const KIND_LABEL: Record<NameHistoryKind, string> = {
  nick: "Pseudo serveur",
  username: "Nom @utilisateur",
  globalName: "Nom global Discord",
  initial: "Arrivée sur le serveur",
};

/** Formats a member/user with mention + written display name + `@username` + ID for searchable logs. */
export function formatWrittenIdentity(opts: {
  id: string;
  username?: string | null;
  globalName?: string | null;
  displayName?: string | null;
}): string {
  const uname = opts.username?.trim() || null;
  const shown = opts.displayName?.trim() || opts.globalName?.trim() || null;
  if (shown && uname && shown.toLowerCase() !== uname.toLowerCase()) {
    return `<@${opts.id}> · **${shown}** (\`@${uname}\` · \`${opts.id}\`)`;
  }
  if (uname) {
    return `<@${opts.id}> · **@${uname}** (\`${opts.id}\`)`;
  }
  if (shown) {
    return `<@${opts.id}> · **${shown}** (\`${opts.id}\`)`;
  }
  return `<@${opts.id}> (\`${opts.id}\`)`;
}

/** Builds a Components V2 card displaying a user's chronological pseudo / username history. */
export function buildNameHistoryV2(opts: {
  user: Pick<User, "id" | "username"> & {
    globalName?: string | null;
    displayAvatarURL?: () => string;
  };
  member?: Pick<GuildMember, "displayName" | "nickname"> | null;
  entries: NameHistoryEntry[];
}): { flags: MessageFlags.IsComponentsV2; components: [ContainerBuilder] } {
  const { user, member, entries } = opts;
  const card = new ContainerBuilder().setAccentColor(0x38bdf8);

  const currentLines = [
    `-# 🏷️ HISTORIQUE DES PSEUDOS · SHENRON`,
    `### 👤 ${member?.displayName || user.globalName || user.username}`,
    `**Compte** : <@${user.id}> · \`@${user.username}\` (\`${user.id}\`)`,
    `**Pseudo serveur actuel** : ${member?.nickname ? `**${member.nickname}**` : "*(aucun surnom serveur)*"}`,
    `**Nom global Discord** : ${user.globalName ? `**${user.globalName}**` : "*(identique au @username)*"}`,
  ];

  const avatar = user.displayAvatarURL?.();
  if (avatar && /^https?:\/\//.test(avatar)) {
    card.addSectionComponents(
      new SectionBuilder()
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(currentLines.join("\n")))
        .setThumbnailAccessory(new ThumbnailBuilder().setURL(avatar).setDescription(user.username)),
    );
  } else {
    card.addTextDisplayComponents(new TextDisplayBuilder().setContent(currentLines.join("\n")));
  }

  card.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );

  if (entries.length === 0) {
    card.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        "*Aucun changement de pseudo enregistré pour ce compte jusqu'ici.*\n" +
          "-# Les changements de pseudo serveur, de nom global et de @username sont enregistrés automatiquement à partir de leur détection.",
      ),
    );
  } else {
    const ordered = [...entries].toSorted((a, b) => b.at - a.at).slice(0, 20);
    const lines = ordered.map((e) => {
      const unix = Math.floor(e.at / 1000);
      const kind = KIND_LABEL[e.kind] ?? e.kind;
      const byNote = e.by && e.by !== user.id ? ` · par <@${e.by}>` : "";
      if (e.kind === "initial") {
        return `• <t:${unix}:d> (<t:${unix}:R>) · **${kind}** : \`${e.after ?? "?"}\``;
      }
      const before = e.before ? `\`${e.before}\`` : "*(aucun)*";
      const after = e.after ? `\`${e.after}\`` : "*(réinitialisé)*";
      return `• <t:${unix}:d> (<t:${unix}:R>) · **${kind}** : ${before} → ${after}${byNote}`;
    });
    const extraNote =
      entries.length > ordered.length
        ? `\n-# … et ${entries.length - ordered.length} entrée(s) plus ancienne(s) (${entries.length} au total).`
        : `\n-# ${entries.length} entrée(s) enregistrée(s) au total.`;
    card.addTextDisplayComponents(
      new TextDisplayBuilder().setContent(
        `**Historique chronologique (du plus récent au plus ancien)**\n${lines.join("\n")}${extraNote}`.slice(
          0,
          2_200,
        ),
      ),
    );
  }

  card.addSeparatorComponents(
    new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small),
  );
  card.addActionRowComponents(
    new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setStyle(ButtonStyle.Link)
        .setLabel("Voir profil DBFR")
        .setEmoji("🐉")
        .setURL(`${SITE_BASE}/profile/${user.id}?member=1`),
    ),
  );

  return {
    flags: MessageFlags.IsComponentsV2,
    components: [card],
  };
}

@singleton()
export class NameHistoryService {
  constructor(@inject(SettingsService) private settings: SettingsService) {}

  async getHistory(userId: string): Promise<NameHistoryEntry[]> {
    const raw = await this.settings
      .getRaw(`${NAME_HISTORY_PREFIX}${userId}`)
      .catch(() => undefined);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw) as unknown;
      return Array.isArray(parsed) ? (parsed as NameHistoryEntry[]) : [];
    } catch {
      return [];
    }
  }

  async recordChange(
    userId: string,
    entry: Omit<NameHistoryEntry, "at"> & { at?: number },
  ): Promise<NameHistoryEntry[]> {
    const now = entry.at ?? Date.now();
    const list = await this.getHistory(userId);
    const last = list.at(-1);
    if (
      last &&
      last.kind === entry.kind &&
      last.after === entry.after &&
      Math.abs(now - last.at) < DEDUPE_WINDOW_MS
    ) {
      return list;
    }
    const next: NameHistoryEntry[] = [
      ...list,
      {
        kind: entry.kind,
        before: entry.before ?? null,
        after: entry.after ?? null,
        at: now,
        ...(entry.by ? { by: entry.by } : {}),
      },
    ].slice(-MAX_ENTRIES_PER_USER);
    await this.settings
      .set(`${NAME_HISTORY_PREFIX}${userId}`, JSON.stringify(next))
      .catch(() => null);
    return next;
  }

  /** Records an initial baseline name snapshot on join when the user has no entries yet. */
  async ensureInitialSnapshot(userId: string, label: string, at = Date.now()): Promise<void> {
    const existing = await this.getHistory(userId);
    if (existing.length > 0) return;
    await this.recordChange(userId, {
      kind: "initial",
      before: null,
      after: label,
      at,
    });
  }
}
