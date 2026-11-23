// SPDX-License-Identifier: Apache-2.0
import { resolveApiUrl } from "@aphrody/shenron-config/public-urls";
import { injectable, inject } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash, SlashGroup, SlashOption } from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type ButtonInteraction,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { BackendClient } from "~/lib/backend-client";
import { botStaffPolicy } from "~/lib/env";
import { SHENRON_THEME } from "~/lib/embeds";

export interface MangaCandidatePair {
  sourceText: string | null;
  translatedText: string | null;
}

export interface MangaCandidateRow {
  id: number;
  pageId: string;
  candidateHash: string;
  status: "unreviewed" | "approved" | "rejected" | "published";
  reviewer?: string | null;
  payload: {
    image?: string | null;
    source: { url?: string | null };
    pipeline: { name: string; version: string };
    pairs?: MangaCandidatePair[];
    blocks?: Array<{ text?: string | null; translation?: string | null }>;
  };
}

const ASSETS = resolveApiUrl(Bun.env);

const STATUS_LABEL: Record<MangaCandidateRow["status"], string> = {
  unreviewed: "🕒 À relire",
  approved: "✅ Approuvé",
  rejected: "❌ Rejeté",
  published: "📖 Publié",
};

function extractPairs(payload: MangaCandidateRow["payload"]): MangaCandidatePair[] {
  if (Array.isArray(payload.pairs)) return payload.pairs;
  if (Array.isArray(payload.blocks)) {
    return payload.blocks.map((b) => ({
      sourceText: b.text ?? null,
      translatedText: b.translation ?? null,
    }));
  }
  return [];
}

export function plancheImageUrl(row: MangaCandidateRow): string | null {
  const candidates = [row.payload.source.url, row.payload.image];
  for (const value of candidates) {
    if (!value) continue;
    if (/^https?:\/\//.test(value)) return value;
  }
  const image = row.payload.image;
  if (!image || image.includes("..")) return null;
  return `${ASSETS}/${image.replace(/^\.?\/*/, "")}`;
}

function clip(text: string | null, max: number): string {
  const value = (text ?? "").trim() || "—";
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`;
}

const EMBED_TEXT_BUDGET = 5_800;

function embedTextLength(embed: EmbedBuilder): number {
  const d = embed.data;
  return (
    (d.title?.length ?? 0) +
    (d.description?.length ?? 0) +
    (d.footer?.text.length ?? 0) +
    (d.fields ?? []).reduce((n, f) => n + f.name.length + f.value.length, 0)
  );
}

export function candidateEmbed(row: MangaCandidateRow): EmbedBuilder {
  const pairs = extractPairs(row.payload);
  const embed = new EmbedBuilder()
    .setColor(row.status === "unreviewed" ? SHENRON_THEME.gold : SHENRON_THEME.saiyanBlue)
    .setTitle(`Planche ${row.pageId} · candidat #${row.id}`)
    .setDescription(
      `${STATUS_LABEL[row.status]}${row.reviewer ? ` · ${row.reviewer}` : ""}\n` +
        `Pipeline : \`${row.payload.pipeline.name} ${row.payload.pipeline.version}\` · ` +
        `${pairs.length} bulle(s) traduite(s)`,
    )
    .setFooter({ text: `hash ${row.candidateHash.slice(0, 12)}` });
  let budget = EMBED_TEXT_BUDGET - embedTextLength(embed);
  let shown = 0;
  for (const [index, pair] of pairs.slice(0, 12).entries()) {
    const name = clip(`${index + 1}. ${pair.sourceText ?? "(source absente)"}`, 256);
    const value = clip(
      pair.translatedText,
      Math.min(1024, Math.max(40, budget - name.length - 80)),
    );
    if (name.length + value.length + 80 > budget) break;
    embed.addFields({ name, value });
    budget -= name.length + value.length;
    shown += 1;
  }
  if (pairs.length > shown) {
    embed.addFields({ name: "…", value: `${pairs.length - shown} bulle(s) non affichée(s).` });
  }
  const image = plancheImageUrl(row);
  if (image) embed.setImage(image);
  return embed;
}

function reviewButtons(id: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId(`scanlate:approve:${id}`)
      .setStyle(ButtonStyle.Success)
      .setLabel("Approuver et publier"),
    new ButtonBuilder()
      .setCustomId(`scanlate:reject:${id}`)
      .setStyle(ButtonStyle.Danger)
      .setLabel("Rejeter"),
  );
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@SlashGroup({
  name: "scanlate",
  description: "Revue des traductions de planches manga (staff)",
})
@SlashGroup("scanlate")
@injectable()
export class ScanlateCommands {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  private async denyNonStaff(
    interaction: CommandInteraction | ButtonInteraction,
  ): Promise<boolean> {
    if (botStaffPolicy().isStaff(interaction.user.id)) return false;
    await interaction.reply({
      content: "Réservé au staff.",
      flags: MessageFlags.Ephemeral,
    });
    return true;
  }

  @Slash({ name: "queue", description: "Candidats en attente de relecture" })
  async queue(interaction: CommandInteraction): Promise<void> {
    if (await this.denyNonStaff(interaction)) return;
    const res = await this.backend.rpcOr<{ rows: MangaCandidateRow[]; total: number }>(
      "scanlate.list",
      { status: "unreviewed", limit: 20 },
      { rows: [], total: 0 },
    );
    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle(`Scanlate · ${res.total} candidat(s) à relire`)
      .setDescription(
        res.rows.length === 0
          ? "Aucun candidat en attente."
          : res.rows
              .map(
                (row) =>
                  `**#${row.id}** · \`${row.pageId}\` · ${extractPairs(row.payload).length} bulle(s)`,
              )
              .join("\n"),
      )
      .setFooter({ text: "/scanlate voir <id> pour relire" });
    await interaction.reply({ embeds: [embed], flags: MessageFlags.Ephemeral });
  }

  @Slash({ name: "voir", description: "Relire un candidat (source, traduction, planche)" })
  async voir(
    @SlashOption({
      name: "id",
      description: "Numéro du candidat",
      type: ApplicationCommandOptionType.Integer,
      required: true,
      minValue: 1,
    })
    id: number,
    interaction: CommandInteraction,
  ): Promise<void> {
    if (await this.denyNonStaff(interaction)) return;
    const row = await this.backend.rpcOr<MangaCandidateRow | null>("scanlate.get", { id }, null);
    if (!row) {
      await interaction.reply({
        content: `Candidat #${id} introuvable.`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.reply({
      embeds: [candidateEmbed(row)],
      components: row.status === "unreviewed" ? [reviewButtons(row.id)] : [],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: /^scanlate:(approve|reject):\d+$/ })
  async review(interaction: ButtonInteraction): Promise<void> {
    if (await this.denyNonStaff(interaction)) return;
    const [, action, rawId] = interaction.customId.split(":");
    const id = Number(rawId);
    const reviewer = `discord:${interaction.user.id}`;
    const r = await this.backend.rpcOr<{
      ok: boolean;
      code?: string;
      pairsCount?: number;
      pageId?: string;
      row?: MangaCandidateRow | null;
    }>(
      action === "approve" ? "scanlate.approve" : "scanlate.reject",
      { id, reviewer },
      { ok: false, code: "not_found" },
    );
    let message: string;
    if (action === "approve") {
      message = r.ok
        ? `Candidat #${id} publié : ${r.pairsCount ?? 0} bulle(s) pour ${r.pageId ?? "?"}.`
        : r.code === "no_translation"
          ? `Candidat #${id} sans texte traduit : rien à publier.`
          : r.code === "not_found"
            ? `Candidat #${id} introuvable.`
            : `Candidat #${id} déjà traité.`;
    } else {
      message = r.ok
        ? `Candidat #${id} rejeté.`
        : r.code === "not_found"
          ? `Candidat #${id} introuvable.`
          : `Candidat #${id} déjà traité.`;
    }
    const row = r.row ?? (await this.backend.rpcOr<MangaCandidateRow | null>("scanlate.get", { id }, null));
    await interaction.update({
      content: message,
      embeds: row ? [candidateEmbed(row)] : [],
      components: [],
    });
  }
}
