// SPDX-License-Identifier: Apache-2.0
/**
 * Native Discord Context Menus (right-click on messages and members):
 *   - Message -> "Vérifier le canon": instant canon check via CanonService
 *   - User    -> "Profil Dragon Ball FR": quick Dragon Ball FR profile card
 *   - User    -> "Scanner le Ki (Scouter)": instant Scouter Canvas scan
 *
 * Context menus have their own Discord slots (5 Message + 5 User) and consume 0 slash command slots.
 */
import { inject, injectable } from "tsyringe";
import { Bot, ContextMenu, Discord, Guard } from "discordx";
import {
  ApplicationCommandType,
  AttachmentBuilder,
  EmbedBuilder,
  MessageFlags,
  type MessageContextMenuCommandInteraction,
  type UserContextMenuCommandInteraction,
} from "discord.js";
import { RACES, type RaceId } from "@aphrody/shenron-config/races";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { GuildOnly } from "~/guards/GuildOnly";
import { SHENRON_THEME, brandedEmbed, errorEmbed, renderProgressBar } from "~/lib/embeds";
import { logger } from "~/lib/logger";
import { SITE_URL, clip, wikiAuthor, wikiFooter } from "~/lib/wiki-embeds";
import { levelFromXp } from "~/lib/xp";
import { CanonService, EMOJI_RANG, couleurHex } from "~/services/CanonService";
import { LevelService } from "~/services/LevelService";
import { formatScouterKi, renderScouter } from "~/commands/fun/Scan";

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class ContextMenuCommands {
  constructor(
    @inject(CanonService) private canon: CanonService,
    @inject(LevelService) private levels: LevelService,
  ) {}

  @ContextMenu({
    name: "Check canon",
    nameLocalizations: { fr: "Vérifier le canon", ja: "正史チェック" },
    type: ApplicationCommandType.Message,
  })
  async verifyMessageCanon(interaction: MessageContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const raw = interaction.targetMessage.content.trim();
    if (raw.length < 3) {
      await interaction.editReply({
        embeds: [
          errorEmbed(
            "Message vide",
            "Sélectionne un message contenant une affirmation ou une question sur Dragon Ball.",
          ),
        ],
      });
      return;
    }

    const query = raw.slice(0, 260);
    const verdict = await this.canon.verifier(query).catch(() => null);
    if (!verdict) {
      await interaction.editReply({
        embeds: [
          errorEmbed(
            "Arbitre indisponible",
            `L'arbitre canonique ne répond pas pour l'instant. Consulte ${SITE_URL}/wiki/canon.`,
          ),
        ],
      });
      return;
    }

    const r = verdict.verdict;
    const isFallback = r.origin === "fallback" || r.nature === "troll";
    const color = isFallback ? 0x9ca3af : couleurHex(r.color, r.tier);
    const refs = (verdict.references ?? [])
      .slice(0, 3)
      .map((ref) => `• **${ref.source}** — *${clip(ref.textFr ?? ref.text, 120)}*`);

    const embed = new EmbedBuilder()
      .setColor(color)
      .setAuthor(wikiAuthor("ARBITRE DE CANONICITÉ · CLIC DROIT"))
      .setTitle(
        `${isFallback ? "⚪" : EMOJI_RANG[r.tier]} 【${r.tierLabel.toUpperCase()}】 ${clip(query, 180)}`,
      )
      .setURL(`${SITE_URL}/wiki/canon?q=${encodeURIComponent(query)}`)
      .setDescription(
        [
          isFallback
            ? ""
            : `> **Autorité canonique :** \`${renderProgressBar(r.score, 100, 10)} (${r.score}/100)\``,
          `**Verdict :** ${clip(r.verdict, 600)}`,
          r.explanation ? `\n${clip(r.explanation, 500)}` : "",
          refs.length > 0 ? `\n**Sources :**\n${refs.join("\n")}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      )
      .setFooter(wikiFooter("dragonballfr.com/wiki/canon · Vérification canonique"));

    await interaction.editReply({ embeds: [embed] });
  }

  @ContextMenu({
    name: "Dragon Ball FR profile",
    nameLocalizations: { fr: "Profil Dragon Ball FR", ja: "ドラゴンボールFRプロフィール" },
    type: ApplicationCommandType.User,
  })
  async viewUserProfile(interaction: UserContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    if (target.bot) {
      await interaction.editReply({
        embeds: [errorEmbed("Profil indisponible", "Les bots ne possèdent pas de fiche guerrier.")],
      });
      return;
    }

    const [userRow, rank] = await Promise.all([
      this.levels.getUser(target.id).catch(() => undefined),
      this.levels.rankOf(target.id).catch(() => null),
    ]);
    const xp = userRow?.xp ?? 0;
    const level = levelFromXp(xp);
    const zeni = userRow?.zeni ?? 0;
    const raceId = (userRow?.race as RaceId | null) ?? null;
    const raceName = raceId && RACES[raceId] ? RACES[raceId].name : "Non choisie";
    const voiceHours = Math.round(((userRow?.totalVoiceMs ?? 0) / 3_600_000) * 10) / 10;

    const embed = brandedEmbed({
      title: `Fiche Guerrier — ${target.displayName ?? target.username}`,
      description: [
        `**Niveau :** ${level} · **Rang serveur :** ${rank ? `#${rank}` : "Non classé"}`,
        `**Race :** ${raceName} · **Zénis :** ${formatZeni(zeni, "fr")}`,
        `**XP totale :** ${xp.toLocaleString("fr-FR")} · **Messages :** ${(userRow?.messageCount ?? 0).toLocaleString("fr-FR")} · **Vocal :** ${voiceHours} h`,
        "",
        `[Voir la fiche complète sur dragonballfr.com](${SITE_URL}/profile/${target.id})`,
      ].join("\n"),
      kind: "brand",
      footer: "Utilise /profil pour afficher la carte Canvas complète dans le salon",
    }).setThumbnail(target.displayAvatarURL({ size: 256 }));

    await interaction.editReply({ embeds: [embed] });
  }

  @ContextMenu({
    name: "Scan Ki (Scouter)",
    nameLocalizations: { fr: "Scanner le Ki (Scouter)", ja: "戦闘力スキャン" },
    type: ApplicationCommandType.User,
  })
  async scanUserKi(interaction: UserContextMenuCommandInteraction): Promise<void> {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const target = interaction.targetUser;
    const userRow = await this.levels.getUser(target.id).catch(() => undefined);
    const xp = userRow?.xp ?? 0;
    const ki = formatScouterKi(xp);
    const accent = ki.overflow ? "#ef4444" : xp >= 25_000 ? "#facc15" : "#22c55e";

    try {
      const png = await renderScouter(target, xp, accent);
      const file = new AttachmentBuilder(png, { name: `scouter-${target.id}.png` });
      const embed = new EmbedBuilder()
        .setColor(ki.overflow ? SHENRON_THEME.majinRed : SHENRON_THEME.kiGreen)
        .setTitle(`Scouter — ${target.displayName ?? target.username}`)
        .setDescription(
          `Puissance détectée : **${ki.main}**${ki.sub ? ` *(${ki.sub})*` : ""}${ki.overflow ? " — **SURCHARGE DU SCOUTER !**" : ""}`,
        )
        .setImage(`attachment://scouter-${target.id}.png`);
      await interaction.editReply({ embeds: [embed], files: [file] });
    } catch (err) {
      logger.warn({ err, targetId: target.id }, "context-menu scan: canvas fallback to embed");
      await interaction.editReply({
        embeds: [
          brandedEmbed({
            title: `Scouter — ${target.displayName ?? target.username}`,
            description: `Puissance détectée : **${ki.main}**${ki.sub ? ` *(${ki.sub})*` : ""}`,
            kind: ki.overflow ? "error" : "success",
          }),
        ],
      });
    }
  }
}
