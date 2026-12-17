import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashOption } from "discordx";
import { userTransformer } from "~/lib/slash-user";
import {
  ApplicationCommandOptionType,
  AttachmentBuilder,
  EmbedBuilder,
  type CommandInteraction,
  type User,
} from "discord.js";
import { createCanvas } from "@napi-rs/canvas";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { LevelService } from "~/services/LevelService";
import { formatXP } from "@aphrody/shenron-config/xp";
import { logger } from "~/lib/logger";
import { drawScanlines, rgba, textWithShadow, font } from "~/lib/canvas-kit";
import { formatCompact } from "~/render/text";

function kiComment(xp: number): { line: string; accent: string } {
  if (xp >= 1e15)
    return { line: "**DÉTECTEUR PULVÉRISÉ !** Puissance Divine détectée 💥", accent: "#f97316" };
  if (xp >= 1e12)
    return { line: "**PUISSANCE D'UN DIEU DE LA DESTRUCTION !** 🟣", accent: "#a855f7" };
  if (xp >= 1e9)
    return { line: "**ULTRA INSTINCT DÉTECTÉ !** Puissance cosmique ✨", accent: "#38bdf8" };
  if (xp >= 10_000_000) return { line: "**IT'S OVER 9'000'000 !** ⚡", accent: "#f59e0b" };
  if (xp >= 100_000)
    return { line: "Puissance hors normes — Super Saiyan détecté", accent: "#facc15" };
  if (xp >= 9_000) return { line: "**IT'S OVER 9000 !!** 😱", accent: "#dc2626" };
  if (xp >= 5_000) return { line: "Niveau Saiyan d'élite", accent: "#f87171" };
  if (xp >= 1_000) return { line: "Guerrier aguerri", accent: "#fb923c" };
  if (xp >= 500) return { line: "Compétent", accent: "#60a5fa" };
  return { line: "Négligeable (Saibaman tier)", accent: "#94a3b8" };
}

/** Formats the scouter primary display and optional exact sub-reading so huge XP never overflows. */
export function formatScouterKi(xp: number): { main: string; sub: string; overflow: boolean } {
  const safe = Number.isFinite(xp) ? Math.max(0, Math.trunc(xp)) : 0;
  if (safe >= 1e12) {
    return {
      main: formatCompact(safe, "fr"),
      sub: `POWER LEVEL · ${safe.toExponential(2).replace(".", ",")}`,
      overflow: true,
    };
  }
  return {
    main: formatXP(safe, "fr"),
    sub: "POWER LEVEL",
    overflow: false,
  };
}

/** Mini-card scouter : lecture de ki unique (500×200px). */
export async function renderScouter(user: User, xp: number, accent: string): Promise<Buffer> {
  const W = 500 * 2;
  const H = 200 * 2;
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext("2d");
  ctx.scale(2, 2);

  // Fond noir façon scouter arrondi avec ciblage HUD
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, 500, 200, 18);
  ctx.clip();
  const grad = ctx.createLinearGradient(0, 0, 500, 200);
  grad.addColorStop(0, "#050708");
  grad.addColorStop(0.55, "#0b1114");
  grad.addColorStop(1, "#161d22");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 500, 200);

  // Halo radial subtil de lentille Scouter
  const lens = ctx.createRadialGradient(420, 48, 12, 420, 48, 220);
  lens.addColorStop(0, rgba(accent, 0.22));
  lens.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = lens;
  ctx.fillRect(0, 0, 500, 200);

  // Scanlines horizontales
  drawScanlines(ctx, 0, 0, 500, 200, rgba(accent, 0.12));

  // Réticule de ciblage Scouter en haut à droite
  ctx.save();
  ctx.strokeStyle = rgba(accent, 0.45);
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(452, 42, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.setLineDash([5, 4]);
  ctx.arc(452, 42, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(452, 14);
  ctx.lineTo(452, 24);
  ctx.moveTo(452, 60);
  ctx.lineTo(452, 70);
  ctx.moveTo(424, 42);
  ctx.lineTo(434, 42);
  ctx.moveTo(470, 42);
  ctx.lineTo(480, 42);
  ctx.stroke();
  ctx.restore();

  // Bordure arrondie + glow
  ctx.shadowColor = accent;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(4, 4, 492, 192, 15);
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Label
  ctx.fillStyle = accent;
  ctx.font = font("700 14px");
  ctx.textAlign = "left";
  ctx.fillText("« SCOUTER » CIBLE", 20, 28);
  ctx.fillText(`ID: ${user.id.slice(-6)}`, 20, 48);

  // Pseudo de la cible — Google Sans Flex 900 avec halo accent (glow néon).
  textWithShadow(ctx, user.username.toUpperCase().slice(0, 20), 20, 80, {
    font: font("900 24px"),
    color: "#f1f5f9",
    shadow: rgba(accent, 0.85),
    blur: 8,
  });

  // Ki affiché en font Scouter avec ajustement automatique pour ne jamais dépasser la carte (max 460px)
  const reading = formatScouterKi(xp);
  const maxTextWidth = 460;
  let kiText = reading.main;
  let size = 68;
  ctx.font = font(`700 ${size}px`);
  while (size > 26 && ctx.measureText(kiText).width > maxTextWidth) {
    size -= 2;
    ctx.font = font(`700 ${size}px`);
  }
  // Filet de sécurité supplémentaire si même à 26px la valeur brute dépassait encore
  if (ctx.measureText(kiText).width > maxTextWidth) {
    kiText = formatCompact(xp, "fr");
    size = 56;
    ctx.font = font(`700 ${size}px`);
    while (size > 26 && ctx.measureText(kiText).width > maxTextWidth) {
      size -= 2;
      ctx.font = font(`700 ${size}px`);
    }
  }

  ctx.textAlign = "right";
  ctx.shadowColor = accent;
  ctx.shadowBlur = 15;
  ctx.fillStyle = accent;
  ctx.fillText(kiText, 480, 158);
  ctx.shadowBlur = 0;

  // Sous-label aligné à droite dans les limites de la carte
  ctx.font = font("700 11px");
  ctx.fillStyle = rgba(accent, 0.78);
  ctx.fillText(reading.sub, 480, 178);
  ctx.textAlign = "left";
  ctx.restore();

  // `encode` async via libuv threadpool — mini-card 500×200 ~50 ms.
  return canvas.encode("png");
}

// Fonts : enregistrées par canvas-kit au chargement du module ci-dessus.

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly)
@injectable()
export class ScanCommand {
  constructor(@inject(LevelService) private levels: LevelService) {}

  @Slash({ name: "scan", description: "Scanne le ki d'un membre avec ton scouter" })
  async scan(
    @SlashOption(
      {
        name: "membre",
        description: "Cible du scan",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    const user = target ?? interaction.user;
    await interaction.deferReply();
    const data = await this.levels.getUser(user.id);
    const xp = data?.xp ?? 0;
    const { line, accent } = kiComment(xp);
    const reading = formatScouterKi(xp);
    const powerLine = reading.overflow
      ? `**Power Level :** \`${reading.main}\` *(${formatXP(xp, "fr")})*`
      : `**Power Level :** \`${formatXP(xp, "fr")}\``;

    const embed = new EmbedBuilder()
      .setTitle(`🔍 Scan de ${user.username}`)
      .setDescription(`${line}\n\n${powerLine}`)
      .setColor(Number.parseInt(accent.slice(1), 16));
    try {
      const buf = await renderScouter(user, xp, accent);
      const file = new AttachmentBuilder(buf, { name: "scouter.png" });
      await interaction.editReply({
        embeds: [embed.setImage("attachment://scouter.png")],
        files: [file],
      });
    } catch (err) {
      // The scouter card is decoration: a canvas failure still shows the reading.
      logger.warn({ err }, "scan render failed");
      await interaction.editReply({ embeds: [embed] }).catch(() => {});
    }
  }
}
