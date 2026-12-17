// SPDX-License-Identifier: Apache-2.0
import { injectable } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashOption } from "discordx";
import { ApplicationCommandOptionType, EmbedBuilder, type CommandInteraction } from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { SITE_URL, clip, wikiAuthor, wikiFooter } from "~/lib/wiki-embeds";

interface PwsApiEntry {
  id: string;
  rank: number;
  tiedWithPrev: boolean;
  tieGroupLabel: string | null;
  name: string;
  formLabel: string;
  sagaLabel: string;
  tierLabel: string | null;
  wikiSlug: string;
  imageUrl: string | null;
  officialPowerNote: string | null;
  justification: string;
  source: string;
}

interface PwsApiLink {
  fromId: string;
  toId: string;
  op: string;
  source: string;
  note?: string;
}

@Discord()
@Bot("shenron")
@injectable()
export class PwsCommands {
  @Slash({
    name: "pws",
    description: "Consulter le rang PWS officiel d'un personnage sur dragonballfr.com",
  })
  @Guard(GuildOnly, CommandsChannelOnly)
  async pws(
    @SlashOption({
      name: "personnage",
      description: "Nom du personnage ou forme (ex. Kid Buu, Black Freezer, Goku MUI)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    personnage: string,
    interaction: CommandInteraction,
  ): Promise<void> {
    await interaction.deferReply();
    try {
      const res = await fetch(`${SITE_URL}/api/pws?q=${encodeURIComponent(personnage)}&limit=5`, {
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        await interaction.editReply("Impossible de joindre le classement PWS pour le moment.");
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        entries?: PwsApiEntry[];
        totalRanked?: number;
      };
      const entries = data.entries ?? [];
      if (entries.length === 0) {
        await interaction.editReply(
          `Aucun combattant trouvé pour « ${personnage} » sur ${SITE_URL}/pws.`,
        );
        return;
      }

      const top = entries[0]!;
      const embed = new EmbedBuilder()
        .setColor(0xfbbf24)
        .setAuthor(wikiAuthor("CLASSEMENT PWS OFFICIEL"))
        .setTitle(`#${top.rank}${top.tiedWithPrev ? " =" : ""} — ${top.name}`)
        .setURL(`${SITE_URL}/pws?char=${encodeURIComponent(top.wikiSlug)}`)
        .setDescription(
          [
            `**Forme / Version :** ${top.formLabel}`,
            `**Saga :** ${top.sagaLabel}`,
            top.tierLabel ? `**Palier :** ${top.tierLabel}` : "",
            top.tieGroupLabel ? `**Groupe Ex-æquo :** ${top.tieGroupLabel}` : "",
            top.officialPowerNote ? `**Battle Power officiel :** \`${top.officialPowerNote}\`` : "",
            "",
            clip(top.justification, 450),
          ]
            .filter(Boolean)
            .join("\n"),
        )
        .addFields({ name: "Source", value: clip(top.source, 250) })
        .setFooter(
          wikiFooter(
            `Rang #${top.rank} sur ${data.totalRanked ?? entries.length} classés · dragonballfr.com/pws`,
          ),
        );

      if (top.imageUrl?.startsWith("http")) {
        embed.setThumbnail(top.imageUrl);
      }

      if (entries.length > 1) {
        embed.addFields({
          name: "Autres versions correspondantes",
          value: entries
            .slice(1, 5)
            .map(
              (e) =>
                `• **#${e.rank}${e.tiedWithPrev ? " =" : ""}** ${e.name} — *${clip(e.formLabel, 60)}* (${e.sagaLabel})`,
            )
            .join("\n"),
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch {
      await interaction.editReply("Erreur lors de la consultation du classement PWS.");
    }
  }

  @Slash({
    name: "vs",
    description: "Comparer deux combattants en 1v1 selon le classement PWS dragonballfr.com",
  })
  @Guard(GuildOnly, CommandsChannelOnly)
  async vs(
    @SlashOption({
      name: "combattant1",
      description: "Premier combattant (ex. Kid Buu)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    combattant1: string,
    @SlashOption({
      name: "combattant2",
      description: "Second combattant (ex. Buuhan)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    combattant2: string,
    interaction: CommandInteraction,
  ): Promise<void> {
    await interaction.deferReply();
    try {
      const res = await fetch(
        `${SITE_URL}/api/pws?vs=${encodeURIComponent(`${combattant1},${combattant2}`)}`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!res.ok) {
        await interaction.editReply("Impossible de joindre le comparateur PWS pour le moment.");
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        left?: PwsApiEntry | null;
        right?: PwsApiEntry | null;
        directLinks?: PwsApiLink[];
      };

      if (!data.left || !data.right) {
        await interaction.editReply(
          `Combattant introuvable (${!data.left ? combattant1 : combattant2}). Consulte ${SITE_URL}/pws.`,
        );
        return;
      }

      const left = data.left;
      const right = data.right;
      const verdict =
        left.rank === right.rank
          ? `Égalité ex-æquo au rang #${left.rank} !`
          : left.rank < right.rank
            ? `${left.name} (#${left.rank}) devance ${right.name} (#${right.rank}) de ${right.rank - left.rank} rang(s).`
            : `${right.name} (#${right.rank}) devance ${left.name} (#${left.rank}) de ${left.rank - right.rank} rang(s).`;

      const embed = new EmbedBuilder()
        .setColor(0x22d3ee)
        .setAuthor(wikiAuthor("COMPARATEUR PWS 1v1"))
        .setTitle(`${left.name} vs ${right.name}`)
        .setURL(`${SITE_URL}/pws?vs=${encodeURIComponent(`${left.id},${right.id}`)}`)
        .setDescription(`**Verdict DBFR :** ${verdict}`)
        .addFields(
          {
            name: `#${left.rank}${left.tiedWithPrev ? " =" : ""} ${left.name}`,
            value: [
              `*${clip(left.formLabel, 80)}*`,
              `Saga : ${left.sagaLabel}`,
              left.tierLabel ? `Palier : ${left.tierLabel}` : "",
              left.officialPowerNote ? `BP : \`${left.officialPowerNote}\`` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            inline: true,
          },
          {
            name: `#${right.rank}${right.tiedWithPrev ? " =" : ""} ${right.name}`,
            value: [
              `*${clip(right.formLabel, 80)}*`,
              `Saga : ${right.sagaLabel}`,
              right.tierLabel ? `Palier : ${right.tierLabel}` : "",
              right.officialPowerNote ? `BP : \`${right.officialPowerNote}\`` : "",
            ]
              .filter(Boolean)
              .join("\n"),
            inline: true,
          },
        )
        .setFooter(wikiFooter("Ouvrir le face-à-face complet sur dragonballfr.com/pws"));

      if (data.directLinks && data.directLinks.length > 0) {
        embed.addFields({
          name: "Preuves directes",
          value: data.directLinks
            .slice(0, 3)
            .map((l) => `• **${l.op}** (${l.source})${l.note ? ` — ${clip(l.note, 100)}` : ""}`)
            .join("\n"),
        });
      }

      await interaction.editReply({ embeds: [embed] });
    } catch {
      await interaction.editReply("Erreur lors de la comparaison PWS 1v1.");
    }
  }
}
