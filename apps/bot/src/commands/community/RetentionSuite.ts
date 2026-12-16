// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  MessageFlags,
  type ButtonInteraction,
  type CommandInteraction,
  type User,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { userTransformer } from "~/lib/slash-user";
import { SettingsService } from "~/services/SettingsService";
import { EconomyService } from "~/services/EconomyService";
import { LevelService } from "~/services/LevelService";
import {
  CAPSULE_CARDS,
  CAPSULE_MULTI_COST,
  CAPSULE_PULL_COST,
  CHAMBER_MILESTONES,
  RARITY_META,
  debateForDate,
  renderCapsulePullCard,
  rollCapsuleCard,
  type CapsuleCardDef,
  type CapsuleRarity,
} from "~/lib/capsule-collection";
import { todayDateKey } from "~/lib/daily-rewards";
import { SHENRON_THEME, renderProgressBar } from "~/lib/embeds";
import { formatZeni } from "@aphrody/shenron-config/zeni";
import { randomInt } from "~/lib/xp";

interface TradeOffer {
  id: string;
  fromId: string;
  toId: string;
  cardId: string;
  accepted: boolean;
}

const activeTrades = new Map<string, TradeOffer>();

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class RetentionSuiteCommands {
  constructor(
    @inject(SettingsService) private settings: SettingsService,
    @inject(EconomyService) private eco: EconomyService,
    @inject(LevelService) private levels: LevelService,
  ) {}

  private async getCollection(userId: string): Promise<Record<string, number>> {
    const raw = await this.settings.getRaw(`engage.capsule.box.${userId}`);
    if (!raw) return {};
    try {
      return JSON.parse(raw) as Record<string, number>;
    } catch {
      return {};
    }
  }

  private async saveCollection(userId: string, box: Record<string, number>): Promise<void> {
    await this.settings.set(`engage.capsule.box.${userId}`, JSON.stringify(box));
  }

  // ─── 1. /capsule-pull (FR: /invoquer) — Gacha 100 % Zénis ────────────────

  @Slash({
    name: "capsule-pull",
    nameLocalizations: { fr: "invoquer" },
    description: "Invocation Capsule Corp (100 % Zénis) : tire des cartes Dragon Ball (N → LR ULTRA)",
  })
  async capsulePull(
    @SlashChoice(
      { name: "Tirage Simple (500 Ƶ)", value: "single" },
      { name: "Multi ×5 — SR+ garanti (2 250 Ƶ)", value: "multi" },
    )
    @SlashOption({
      name: "mode",
      nameLocalizations: { fr: "mode" },
      description: "Tirage simple ou Multi ×5",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    mode: "single" | "multi" | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();
    const isMulti = mode === "multi";
    const cost = isMulti ? CAPSULE_MULTI_COST : CAPSULE_PULL_COST;
    const user = await this.levels.getUser(interaction.user.id);
    if ((user?.zeni ?? 0) < cost) {
      await interaction.editReply({
        content: `💰 Il te faut **${formatZeni(cost, "fr")}** pour cette invocation (solde actuel : **${formatZeni(user?.zeni ?? 0, "fr")}**).`,
      });
      return;
    }

    const paid = await this.eco.removeZeni(interaction.user.id, cost);
    if (!paid) {
      await interaction.editReply({
        content: `💰 Solde insuffisant pour payer **${formatZeni(cost, "fr")}**.`,
      });
      return;
    }

    const pulled: CapsuleCardDef[] = isMulti
      ? [
          rollCapsuleCard(),
          rollCapsuleCard(),
          rollCapsuleCard(),
          rollCapsuleCard(),
          rollCapsuleCard("SR"),
        ]
      : [rollCapsuleCard()];

    const box = await this.getCollection(interaction.user.id);
    let refundZeni = 0;
    const lines: string[] = [];
    for (const c of pulled) {
      const prev = box[c.id] ?? 0;
      box[c.id] = prev + 1;
      const isNew = prev === 0;
      if (!isNew) refundZeni += RARITY_META[c.rarity].dupZeni;
      lines.push(
        `${isNew ? "✨ **NEW**" : "♻️ Doublon"} · **[${c.rarity}] ${c.name}** — *${c.title}* *(KI ${c.power.toLocaleString("fr-FR")})*`,
      );
    }
    await this.saveCollection(interaction.user.id, box);
    if (refundZeni > 0) {
      await this.eco
        .creditZeni(interaction.user.id, refundZeni, {
          source: "other",
          propagateFusion: false,
        })
        .catch(() => {});
    }

    const buf = await renderCapsulePullCard(
      pulled,
      interaction.user.displayName ?? interaction.user.username,
    );
    const file = new AttachmentBuilder(buf, { name: `capsule-${Date.now()}.png` });
    const ownedCount = Object.values(box).filter((n) => n > 0).length;

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.gold)
      .setTitle(isMulti ? "✨ MULTI-INVOCATION CAPSULE CORP ×5 !" : "✨ INVOCATION CAPSULE CORP !")
      .setDescription(
        [
          ...lines,
          "",
          refundZeni > 0
            ? `♻️ Doublons convertis : +**${formatZeni(refundZeni, "fr")}**`
            : "🎉 Que des nouvelles cartes !",
          `📚 Collection : **${ownedCount} / ${CAPSULE_CARDS.length}** cartes débloquées`,
        ].join("\n"),
      )
      .setImage(`attachment://${file.name}`)
      .setFooter({ text: "100 % Zénis · Zéro pay-to-win · /collection pour échanger" });

    await interaction.editReply({ embeds: [embed], files: [file] });
  }

  // ─── 2. /capsule-box (FR: /collection) — Collection & Échanges ───────────

  @Slash({
    name: "capsule-box",
    nameLocalizations: { fr: "collection" },
    description: "Consulter ta collection de cartes Capsule Corp ou offrir/échanger une carte",
  })
  async capsuleBox(
    @SlashChoice(
      { name: "Toutes", value: "ALL" },
      { name: "LR · ULTRA", value: "LR" },
      { name: "SSR · Légende", value: "SSR" },
      { name: "SR · Super Rare", value: "SR" },
      { name: "R · Rare", value: "R" },
      { name: "N · Commune", value: "N" },
    )
    @SlashOption({
      name: "rarity",
      nameLocalizations: { fr: "rarete" },
      description: "Filtrer par rareté",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    rarity: "ALL" | CapsuleRarity | undefined,
    @SlashOption(
      {
        name: "target",
        nameLocalizations: { fr: "membre" },
        description: "Membre à consulter ou à qui transférer un doublon",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    @SlashOption({
      name: "card",
      nameLocalizations: { fr: "carte" },
      description: "ID de carte à offrir au membre cible (ex: ssr_gohan_ssj2)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    cardId: string | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply();

    if (cardId && target) {
      if (target.bot || target.id === interaction.user.id) {
        await interaction.editReply({ content: "Choisis un autre membre valide pour l'échange !" });
        return;
      }
      const box = await this.getCollection(interaction.user.id);
      const card = CAPSULE_CARDS.find((c) => c.id === cardId.trim().toLowerCase());
      if (!card || (box[card.id] ?? 0) < 1) {
        await interaction.editReply({
          content: `Tu ne possèdes pas la carte \`${cardId}\`. Vérifie son identifiant dans \`/collection\`.`,
        });
        return;
      }
      const id = `tr-${Date.now().toString(36)}-${randomInt(10, 99)}`;
      activeTrades.set(id, {
        id,
        fromId: interaction.user.id,
        toId: target.id,
        cardId: card.id,
        accepted: false,
      });
      setTimeout(() => activeTrades.delete(id), 120_000);

      const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`captrade:accept:${id}`)
          .setLabel(`Accepter [${card.rarity}] ${card.name}`)
          .setEmoji("🤝")
          .setStyle(ButtonStyle.Success),
      );
      await interaction.editReply({
        content: `🤝 <@${interaction.user.id}> propose de transférer **[${card.rarity}] ${card.name} — ${card.title}** à <@${target.id}> !`,
        components: [row],
      });
      return;
    }

    const viewed = target ?? interaction.user;
    const box = await this.getCollection(viewed.id);
    const ownedTotal = Object.values(box).filter((n) => n > 0).length;
    const filtered = CAPSULE_CARDS.filter(
      (c) => (box[c.id] ?? 0) > 0 && (!rarity || rarity === "ALL" || c.rarity === rarity),
    );

    const lines =
      filtered.length === 0
        ? ["*Aucune carte dans cette catégorie — lance `/invoquer` pour tirer tes premières cartes !*"]
        : filtered.slice(0, 20).map(
            (c) =>
              `**[${c.rarity}] ${c.name}** *(${c.title})* ×${box[c.id]} · \`${c.id}\``,
          );

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.saiyanBlue)
      .setTitle(`🃏 COLLECTION CAPSULE CORP · ${viewed.displayName ?? viewed.username}`)
      .setDescription(
        [
          `Progression : **${ownedTotal} / ${CAPSULE_CARDS.length}** cartes (**${Math.round((ownedTotal / CAPSULE_CARDS.length) * 100)} %**)`,
          `\`${renderProgressBar(ownedTotal, CAPSULE_CARDS.length, 14)}\``,
          "",
          ...lines,
        ].join("\n"),
      )
      .setFooter({ text: "Échange : /collection membre:@ami carte:<id> · Invocation : /invoquer" });

    await interaction.editReply({ embeds: [embed] });
  }

  @ButtonComponent({ id: /^captrade:accept:[a-z0-9-]+$/ })
  async onAcceptTrade(interaction: ButtonInteraction) {
    const id = interaction.customId.slice("captrade:accept:".length);
    const offer = activeTrades.get(id);
    if (!offer || offer.accepted) {
      await interaction.reply({ content: "Offre expirée ou déjà acceptée.", flags: MessageFlags.Ephemeral });
      return;
    }
    if (interaction.user.id !== offer.toId) {
      await interaction.reply({
        content: `Seul <@${offer.toId}> peut accepter cette carte !`,
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    const fromBox = await this.getCollection(offer.fromId);
    if ((fromBox[offer.cardId] ?? 0) < 1) {
      await interaction.reply({ content: "L'expéditeur ne possède plus cette carte.", flags: MessageFlags.Ephemeral });
      return;
    }
    offer.accepted = true;
    fromBox[offer.cardId] = (fromBox[offer.cardId] ?? 1) - 1;
    if (fromBox[offer.cardId] === 0) delete fromBox[offer.cardId];
    const toBox = await this.getCollection(offer.toId);
    toBox[offer.cardId] = (toBox[offer.cardId] ?? 0) + 1;
    await Promise.all([
      this.saveCollection(offer.fromId, fromBox),
      this.saveCollection(offer.toId, toBox),
    ]);
    const card = CAPSULE_CARDS.find((c) => c.id === offer.cardId);
    await interaction.update({
      content: `✅ Échange terminé ! <@${offer.toId}> a reçu **[${card?.rarity}] ${card?.name}** de <@${offer.fromId}> !`,
      components: [],
    });
  }

  // ─── 3. /chamber (FR: /salle-esprit) — Paliers d'entraînement vocal ──────

  @Slash({
    name: "chamber",
    nameLocalizations: { fr: "salle-esprit" },
    description: "Salle de l'Esprit et du Temps : paliers d'entraînement vocal continu & coffres",
  })
  async chamber(interaction: CommandInteraction) {
    await interaction.deferReply();
    const dateKey = todayDateKey();
    const raw = await this.settings.getRaw(`engage.chamber.${interaction.user.id}`);
    let minutesToday = 0;
    let claimed: number[] = [];
    if (raw) {
      try {
        const parsed = JSON.parse(raw) as { dateKey?: string; minutes?: number; claimed?: number[] };
        if (parsed.dateKey === dateKey) {
          minutesToday = parsed.minutes ?? 0;
          claimed = parsed.claimed ?? [];
        }
      } catch {}
    }

    const user = await this.levels.getUser(interaction.user.id);
    const totalHours = Math.round(((user?.totalVoiceMs ?? 0) / 3_600_000) * 10) / 10;

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.saiyanBlue)
      .setTitle("⏳ SALLE DE L'ESPRIT ET DU TEMPS — ENTRAÎNEMENT VOCAL")
      .setDescription(
        [
          `Aujourd'hui : **${minutesToday} min** d'entraînement vocal actif *(total carrière : **${totalHours} h**)*.`,
          "*Reste actif en vocal (non-AFK) pour débloquer automatiquement tes coffres du jour :*",
          "",
          ...CHAMBER_MILESTONES.map((m) => {
            const done = claimed.includes(m.minutes) || minutesToday >= m.minutes;
            const reward = `${formatZeni(m.zeni, "fr")}${m.senzu > 0 ? ` + **${m.senzu} Haricot Senzu 🌿**` : ""}`;
            return `${done ? "✅" : "⏳"} **${m.label}** — ${reward}\n> \`${renderProgressBar(Math.min(minutesToday, m.minutes), m.minutes, 12)}\` (${Math.min(minutesToday, m.minutes)}/${m.minutes} min)`;
          }),
        ].join("\n"),
      )
      .setFooter({ text: "Les coffres sont crédités automatiquement pendant tes sessions vocales !" });

    await interaction.editReply({ embeds: [embed] });
  }

  // ─── 4. /debate (FR: /debat) — Débat Dragon Ball du Jour ─────────────────

  @Slash({
    name: "debate",
    nameLocalizations: { fr: "debat" },
    description: "Débat Dragon Ball du jour : vote entre deux camps et gagne +50 Ƶ",
  })
  async debate(interaction: CommandInteraction) {
    await interaction.deferReply();
    const payload = await this.buildDebatePayload(todayDateKey());
    await interaction.editReply(payload);
  }

  async buildDebatePayload(dateKey: string) {
    const topic = debateForDate(dateKey);
    const raw = await this.settings.getRaw(`engage.debate.votes.${dateKey}`);
    const votes: Record<string, "A" | "B"> = raw ? (JSON.parse(raw) as Record<string, "A" | "B">) : {};
    const countA = Object.values(votes).filter((v) => v === "A").length;
    const countB = Object.values(votes).filter((v) => v === "B").length;
    const total = countA + countB;
    const pctA = total > 0 ? Math.round((countA / total) * 100) : 50;
    const pctB = total > 0 ? 100 - pctA : 50;

    const embed = new EmbedBuilder()
      .setColor(SHENRON_THEME.orange)
      .setTitle(`🔥 DÉBAT DRAGON BALL DU JOUR · ${dateKey}`)
      .setDescription(
        [
          `### ${topic.question}`,
          `*${topic.context}*`,
          "",
          `🅰️ **${topic.optionA}** — **${pctA} %** (${countA} vote${countA > 1 ? "s" : ""})`,
          `\`${renderProgressBar(countA, Math.max(1, total), 14)}\``,
          "",
          `🅱️ **${topic.optionB}** — **${pctB} %** (${countB} vote${countB > 1 ? "s" : ""})`,
          `\`${renderProgressBar(countB, Math.max(1, total), 14)}\``,
        ].join("\n"),
      )
      .setFooter({ text: `Total : ${total} vote(s) · +50 Ƶ offerts pour ton vote du jour !` });

    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setCustomId(`debate:vote:${dateKey}:A`)
        .setLabel(`Camp A : ${topic.optionA.slice(0, 60)}`)
        .setEmoji("🅰️")
        .setStyle(ButtonStyle.Primary),
      new ButtonBuilder()
        .setCustomId(`debate:vote:${dateKey}:B`)
        .setLabel(`Camp B : ${topic.optionB.slice(0, 60)}`)
        .setEmoji("🅱️")
        .setStyle(ButtonStyle.Danger),
    );

    return { embeds: [embed], components: [row] };
  }

  @ButtonComponent({ id: /^debate:vote:\d{4}-\d{2}-\d{2}:(A|B)$/ })
  async onDebateVote(interaction: ButtonInteraction) {
    const [, , dateKey, side] = interaction.customId.split(":");
    if (!dateKey || (side !== "A" && side !== "B")) return;
    const kvKey = `engage.debate.votes.${dateKey}`;
    const raw = await this.settings.getRaw(kvKey);
    const votes: Record<string, "A" | "B"> = raw ? (JSON.parse(raw) as Record<string, "A" | "B">) : {};
    const firstVote = !votes[interaction.user.id];
    votes[interaction.user.id] = side;
    await this.settings.set(kvKey, JSON.stringify(votes));

    if (firstVote) {
      await this.eco
        .creditZeni(interaction.user.id, 50, { source: "other", propagateFusion: false })
        .catch(() => {});
    }

    const payload = await this.buildDebatePayload(dateKey);
    await interaction.update(payload);
    if (firstVote) {
      await interaction.followUp({
        content: `🗳️ Vote enregistré pour le **Camp ${side}** ! (+**50 Ƶ** offerts !)`,
        flags: MessageFlags.Ephemeral,
      });
    }
  }
}
