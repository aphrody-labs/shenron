// SPDX-License-Identifier: Apache-2.0
import { injectable } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashOption } from "discordx";
import { ApplicationCommandOptionType, type CommandInteraction } from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { SITE_URL, clip } from "~/lib/wiki-embeds";
import { renderCardOnPool } from "~/render";
import {
  actions,
  canvasFile,
  card,
  edit,
  link,
  section,
  separator,
  text,
  type ContainerChild,
} from "~/ui";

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
        await edit(
          interaction,
          card({
            accent: "error",
            lines: ["Impossible de joindre le classement PWS pour le moment."],
          }),
        );
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        entries?: PwsApiEntry[];
        totalRanked?: number;
      };
      const entries = data.entries ?? [];
      if (entries.length === 0) {
        await edit(
          interaction,
          card({
            accent: "staff",
            lines: [`Aucun combattant trouvé pour « **${personnage}** ».`],
            actions: actions(
              link({ label: "Ouvrir le classement PWS", url: `${SITE_URL}/pws`, emoji: "⚡" }),
            ),
          }),
        );
        return;
      }

      const top = entries[0]!;
      const pwsUrl = `${SITE_URL}/pws?char=${encodeURIComponent(top.wikiSlug)}`;
      const headerLines = [
        `**Forme :** ${top.formLabel}  ·  **Saga :** ${top.sagaLabel}`,
        top.tierLabel ? `**Palier :** ${top.tierLabel}` : "",
        top.tieGroupLabel ? `**Groupe Ex-æquo :** ${top.tieGroupLabel}` : "",
        top.officialPowerNote ? `**Battle Power officiel :** \`${top.officialPowerNote}\`` : "",
      ].filter(Boolean);

      const blocks: ContainerChild[] = [
        separator({ spacing: "small", divider: true }),
        text(
          [clip(top.justification, 500), `\n-# 📜 Source : ${clip(top.source, 220)}`].join("\n"),
        ),
      ];

      if (entries.length > 1) {
        blocks.push(
          separator({ spacing: "small", divider: true }),
          text(
            [
              "**Autres versions correspondantes**",
              ...entries
                .slice(1, 5)
                .map(
                  (e) =>
                    `• **#${e.rank}${e.tiedWithPrev ? " =" : ""}** ${e.name} — *${clip(e.formLabel, 60)}* (${e.sagaLabel})`,
                ),
            ].join("\n"),
          ),
        );
      }

      await edit(
        interaction,
        card({
          accent: 0xfbbf24,
          title: `⚡ #${top.rank}${top.tiedWithPrev ? " =" : ""} — ${top.name}`,
          lines: headerLines,
          thumbnail: top.imageUrl?.startsWith("http")
            ? { url: top.imageUrl, description: top.name }
            : undefined,
          blocks,
          footer: `Rang #${top.rank} sur ${data.totalRanked ?? entries.length} classés · dragonballfr.com/pws`,
          actions: actions(
            link({ label: "Voir sur le PWS", url: pwsUrl, emoji: "⚡" }),
            link({ label: "Classement complet", url: `${SITE_URL}/pws`, emoji: "🏆" }),
          ),
        }),
      );
    } catch {
      await edit(
        interaction,
        card({
          accent: "error",
          lines: ["Erreur lors de la consultation du classement PWS."],
        }),
      );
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
        await edit(
          interaction,
          card({
            accent: "error",
            lines: ["Impossible de joindre le comparateur PWS pour le moment."],
          }),
        );
        return;
      }
      const data = (await res.json()) as {
        ok?: boolean;
        left?: PwsApiEntry | null;
        right?: PwsApiEntry | null;
        directLinks?: PwsApiLink[];
      };

      if (!data.left || !data.right) {
        await edit(
          interaction,
          card({
            accent: "staff",
            lines: [`Combattant introuvable (**${!data.left ? combattant1 : combattant2}**).`],
            actions: actions(
              link({ label: "Explorer le PWS", url: `${SITE_URL}/pws`, emoji: "⚡" }),
            ),
          }),
        );
        return;
      }

      const left = data.left;
      const right = data.right;
      const vsUrl = `${SITE_URL}/pws?vs=${encodeURIComponent(`${left.id},${right.id}`)}`;
      const verdict =
        left.rank === right.rank
          ? `Égalité ex-æquo au rang #${left.rank} !`
          : left.rank < right.rank
            ? `**${left.name}** (#${left.rank}) devance **${right.name}** (#${right.rank}) de **${right.rank - left.rank}** rang(s).`
            : `**${right.name}** (#${right.rank}) devance **${left.name}** (#${left.rank}) de **${left.rank - right.rank}** rang(s).`;

      const fighterBlock = (f: PwsApiEntry, winner: boolean): ContainerChild => {
        const lines = [
          `**${winner ? "👑 " : ""}#${f.rank}${f.tiedWithPrev ? " =" : ""} ${f.name}**`,
          `*${clip(f.formLabel, 80)}* · ${f.sagaLabel}${f.tierLabel ? ` · ${f.tierLabel}` : ""}`,
          f.officialPowerNote ? `Battle Power : \`${f.officialPowerNote}\`` : "",
        ].filter(Boolean);
        return f.imageUrl?.startsWith("http")
          ? section({
              lines: [lines.join("\n")],
              thumbnail: { url: f.imageUrl, description: f.name },
            })
          : text(lines.join("\n"));
      };

      const blocks: ContainerChild[] = [
        separator({ spacing: "small", divider: true }),
        fighterBlock(left, left.rank < right.rank),
        fighterBlock(right, right.rank < left.rank),
      ];

      if (data.directLinks && data.directLinks.length > 0) {
        blocks.push(
          separator({ spacing: "small", divider: true }),
          text(
            [
              "**📜 Preuves directes**",
              ...data.directLinks
                .slice(0, 3)
                .map(
                  (l) => `• **${l.op}** (${l.source})${l.note ? ` — ${clip(l.note, 100)}` : ""}`,
                ),
            ].join("\n"),
          ),
        );
      }

      const plainVerdict =
        left.rank === right.rank
          ? `Égalité ex-æquo au rang #${left.rank}`
          : left.rank < right.rank
            ? `${left.name} (#${left.rank}) devance ${right.name} (#${right.rank}) de ${right.rank - left.rank} rang(s)`
            : `${right.name} (#${right.rank}) devance ${left.name} (#${left.rank}) de ${left.rank - right.rank} rang(s)`;

      const winner: "left" | "right" | "tie" =
        left.rank === right.rank ? "tie" : left.rank < right.rank ? "left" : "right";

      const vsCard = await renderCardOnPool("versus", {
        left: {
          name: left.name,
          subtitle: [left.formLabel, left.sagaLabel].filter(Boolean).join(" · "),
          rankLabel: `${winner === "left" ? "★ " : ""}#${left.rank}${left.tiedWithPrev ? " =" : ""}`,
          metaLine: left.officialPowerNote
            ? `BP · ${left.officialPowerNote}`
            : (left.tierLabel ?? null),
          imageUrl: left.imageUrl,
        },
        right: {
          name: right.name,
          subtitle: [right.formLabel, right.sagaLabel].filter(Boolean).join(" · "),
          rankLabel: `${winner === "right" ? "★ " : ""}#${right.rank}${right.tiedWithPrev ? " =" : ""}`,
          metaLine: right.officialPowerNote
            ? `BP · ${right.officialPowerNote}`
            : (right.tierLabel ?? null),
          imageUrl: right.imageUrl,
        },
        winner,
        labels: {
          eyebrow: "DUEL PWS 1V1",
          versus: "VS",
          verdict: plainVerdict,
        },
      }).catch(() => null);

      const mediaImg = vsCard
        ? canvasFile(vsCard.buffer, "pws-versus.png", `${left.name} vs ${right.name}`)
        : null;

      await edit(
        interaction,
        card({
          accent: 0x22d3ee,
          title: `⚔️ ${left.name} vs ${right.name}`,
          lines: [`**Verdict DBFR :** ${verdict}`],
          media: mediaImg ? [mediaImg] : undefined,
          blocks,
          actions: actions(
            link({ label: "Ouvrir le face-à-face sur DBFR", url: vsUrl, emoji: "⚔️" }),
          ),
        }),
      );
    } catch {
      await edit(
        interaction,
        card({
          accent: "error",
          lines: ["Erreur lors de la comparaison PWS 1v1."],
        }),
      );
    }
  }
}
