import { inject, injectable } from "tsyringe";
import { Bot, ButtonComponent, Discord, Guard, Slash } from "discordx";
import { type ButtonInteraction, type CommandInteraction } from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { BackendClient } from "~/lib/backend-client";
import { LevelService } from "~/services/LevelService";
import {
  RACES,
  RACE_IDS,
  RACE_ROLE_IDS,
  getRace,
  type RaceId,
} from "@aphrody/shenron-config/races";
import { logger } from "~/lib/logger";
import {
  button,
  card,
  edit,
  reply,
  section,
  separator,
  text,
  type ContainerChild,
  type UiMessage,
} from "~/ui";

/**
 * /race — choisir/consulter sa race (système inspiré Xenoverse 2).
 * La race module la progression (XP, vocal, zéni, jeux) via @aphrody/shenron-config/races.
 * Utilise Components V2 (6 sections avec bouton 1-clic) pour éviter la limite de 5 boutons par ligne.
 */
@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class RaceCommands {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(LevelService) private levels: LevelService,
  ) {}

  private buildRaceCard(currentRace: string | null, bannerTitle?: string): UiMessage {
    const cur = getRace(currentRace);
    const accent = cur ? cur.color : "brand";
    const header = bannerTitle ?? "🐉 Choisis ta race";
    const intro = cur
      ? `Ta race actuelle : **${cur.emoji} ${cur.name}**\n*${cur.perk}*`
      : "Chaque race modifie ta **progression** (XP, vocal, zéni, jeux). Choisis la tienne en un clic :";

    const blocks: ContainerChild[] = [separator({ spacing: "small", divider: true })];

    for (const id of RACE_IDS) {
      const r = RACES[id];
      const active = cur?.id === id;
      blocks.push(
        section({
          lines: [
            `**${r.emoji} ${r.name}**${active ? "  ·  *(Active)*" : ""}`,
            `${r.perk}\n*${r.trait}*`,
          ],
          button: button({
            id: `race:set:${id}`,
            label: active ? "Actif" : "Choisir",
            style: active ? "success" : "secondary",
            disabled: active,
          }),
        }),
      );
    }

    return {
      components: [
        card({
          accent,
          title: header,
          lines: [intro],
          blocks,
        }),
      ],
    };
  }

  @Slash({
    name: "race",
    description: "Choisis ta race (modifie ta progression : XP, vocal, zéni, jeux)",
  })
  async race(interaction: CommandInteraction) {
    const u = await this.levels.getUser(interaction.user.id);
    await reply(interaction, this.buildRaceCard(u?.race ?? null));
  }

  @ButtonComponent({ id: /^race:set:(saiyan|humain|namek|mutant|cyborg|majin)$/ })
  async setRace(interaction: ButtonInteraction) {
    const id = interaction.customId.split(":")[2] as RaceId;
    const def = RACES[id];
    // Rôles de race et de palier : plusieurs appels REST, au-delà des 3 s
    // accordées à une interaction. On acquitte d'abord.
    await interaction.deferUpdate();
    await this.levels.ensureUser(interaction.user.id);
    await this.backend.rpc("users.setRace", {
      userId: interaction.user.id,
      race: id,
      raceChosenAt: Date.now(),
    });

    // Rôle Discord exclusif : pose celui de la race choisie, retire les autres.
    try {
      const member = await interaction.guild?.members.fetch(interaction.user.id);
      if (member) {
        const toRemove = RACE_ROLE_IDS.filter((r) => r !== def.roleId && member.roles.cache.has(r));
        if (toRemove.length) await member.roles.remove(toRemove, "Changement de race");
        if (!member.roles.cache.has(def.roleId))
          await member.roles.add(def.roleId, `Race : ${def.name}`);
        await this.levels.syncRaceLevelRoles(member, id);
      }
    } catch (err) {
      logger.warn({ err, race: id }, "race role assignment failed");
    }

    await edit(interaction, this.buildRaceCard(id, `${def.emoji} Tu es désormais ${def.name} !`));
  }
}
