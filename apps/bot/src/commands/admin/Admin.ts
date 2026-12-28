import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashChoice, SlashGroup, SlashOption } from "discordx";
import {
  ApplicationCommandOptionType,
  MessageFlags,
  PermissionFlagsBits,
  type CommandInteraction,
  type User,
} from "discord.js";
import { getBotRuntimeInfo } from "@aphrody/shenron-discord-kit";
import { GuildOnly } from "~/guards/GuildOnly";
import { userTransformer } from "~/lib/slash-user";
import { BackendClient } from "~/lib/backend-client";
import { CronRegistry } from "~/lib/cron-registry";
import { getArenaStats } from "~/commands/games/Arena";
import { getBudokaiStats } from "~/commands/games/Budokai";
import { activeRpgSessions } from "~/commands/games/DragonBallRpg";
import { getLevelGamesStats } from "~/commands/games/LevelGames";
import { SettingsService } from "~/services/SettingsService";
import { MessageTemplateService } from "~/services/MessageTemplateService";
import { AchievementService } from "~/services/AchievementService";
import { CommandPermissionsService } from "~/services/CommandPermissionsService";
import { GuideNoticeService } from "~/services/GuideNoticeService";
import { LogService, type LogResolutionSource } from "~/services/LogService";
import { NameHistoryService, buildNameHistoryV2 } from "~/services/NameHistoryService";
import botPkg from "../../../package.json";
import {
  brandedEmbed,
  COLORS,
  errorEmbed,
  errorText,
  shenronEmbed,
  successEmbed,
  truncate,
} from "~/lib/embeds";

export function formatBytes(bytes: number): string {
  return bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.round(bytes / 1024)} KB`;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@SlashGroup({
  name: "admin",
  description: "Admin: outils transverses (reload caches, stats backend, reset membre)",
  defaultMemberPermissions: PermissionFlagsBits.Administrator,
})
@SlashGroup("admin")
@injectable()
export class AdminCommands {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
    @inject(MessageTemplateService) private templates: MessageTemplateService,
    @inject(AchievementService) private ach: AchievementService,
    @inject(CommandPermissionsService) private permissions: CommandPermissionsService,
    @inject(GuideNoticeService) private guideNotice: GuideNoticeService,
    @inject(CronRegistry) private crons: CronRegistry,
    @inject(LogService) private logs: LogService,
    @inject(NameHistoryService) private nameHistory: NameHistoryService,
  ) {}

  @Slash({
    name: "pseudos",
    description: "Voir tous les pseudos et noms d'utilisateur précédents d'un compte",
  })
  async pseudosHistory(
    @SlashOption(
      {
        name: "membre",
        description: "Membre (mention ou ID Discord, même s'il a quitté le serveur)",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const member = interaction.guild
      ? await interaction.guild.members.fetch(target.id).catch(() => null)
      : null;
    const entries = await this.nameHistory.getHistory(target.id);
    const payload = buildNameHistoryV2({ user: target, member, entries });
    await interaction.editReply({
      flags: payload.flags,
      components: payload.components,
    });
  }

  @Slash({
    name: "logs",
    description: "Inspecter, auto-lier, tester ou publier le bilan quotidien des logs",
  })
  async logsControl(
    @SlashChoice({ name: "status", value: "status" })
    @SlashChoice({ name: "autobind", value: "autobind" })
    @SlashChoice({ name: "test", value: "test" })
    @SlashChoice({ name: "digest", value: "digest" })
    @SlashOption({
      name: "action",
      description: "Afficher l'état, auto-lier, envoyer un test ou publier le bilan quotidien",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "status" | "autobind" | "test" | "digest" | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const mode = action ?? "status";

    if (mode === "digest") {
      const res = await this.logs.maybeSendDailyDigest(interaction.client, { force: true });
      await interaction.editReply({
        embeds: [
          res.sent
            ? successEmbed(
                "Bilan quotidien publié",
                `Le récapitulatif des logs du **${res.day}** a été publié dans le salon d'audit.`,
              )
            : errorEmbed(
                "Impossible de publier le bilan",
                "Aucun salon `audit` ou de repli n'est résolu. Lance `/admin logs action:autobind` d'abord.",
              ),
        ],
      });
      return;
    }

    if (mode === "autobind") {
      const res = await this.logs.autoBindGuildChannels(interaction.client, { persist: true });
      const lines = [
        res.bound.length > 0
          ? `**Nouveaux salons liés (${res.bound.length}) :**\n${res.bound.map((b) => `• \`${b.category}\` → <#${b.channelId}> (\`${b.settingKey}\`)`).join("\n")}`
          : "Aucun nouveau salon à lier automatiquement.",
        res.alreadyConfigured.length > 0
          ? `\n**Déjà configurés (${res.alreadyConfigured.length}) :** ${res.alreadyConfigured.map((c) => `\`${c}\``).join(", ")}`
          : "",
        res.unmatched.length > 0
          ? `\n**Sans salon dédié (${res.unmatched.length}) :** ${res.unmatched.map((c) => `\`${c}\``).join(", ")} *(utilisent les replis automatiques ou \`/config channel\`)*`
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      await interaction.editReply({
        embeds: [
          shenronEmbed({
            header: "LOGS SERVEUR",
            title: "Auto-liaison des salons de logs",
            color: res.bound.length > 0 ? COLORS.success : COLORS.info,
            description: truncate(lines, 3900),
          }),
        ],
      });
      return;
    }

    const routes = await this.logs.inspectAll(interaction.client);

    if (mode === "test") {
      const testedChannels = new Set<string>();
      const sent: string[] = [];
      const failed: string[] = [];
      for (const r of routes) {
        if (!r.channelId) continue;
        if (testedChannels.has(r.channelId)) continue;
        testedChannels.add(r.channelId);
        const testEmbed = this.logs
          .makeEmbed("✅ Test de journalisation Shenron", 0x22c55e)
          .setDescription(
            `Ce salon reçoit bien les logs de la catégorie **${r.label}** (\`${r.category}\`).`,
          )
          .addFields(
            { name: "Clé", value: `\`${r.settingKey}\``, inline: true },
            { name: "Source", value: r.source, inline: true },
            { name: "Déclenché par", value: `<@${interaction.user.id}>`, inline: true },
          );
        const ok = await this.logs.send(interaction.client, r.category, testEmbed);
        if (ok) sent.push(`✅ <#${r.channelId}> (\`${r.category}\`)`);
        else
          failed.push(
            `❌ <#${r.channelId}> (\`${r.category}\` : ${r.missingPerms.join(", ") || "échec envoi"})`,
          );
      }

      await interaction.editReply({
        embeds: [
          shenronEmbed({
            header: "TEST DES LOGS",
            title: `Résultat du test en direct (${sent.length} OK · ${failed.length} échec)`,
            color: failed.length === 0 && sent.length > 0 ? COLORS.success : COLORS.warning,
            description: truncate(
              [
                sent.length > 0 ? sent.join("\n") : "Aucun salon actif trouvé.",
                failed.length > 0 ? `\n**Échecs :**\n${failed.join("\n")}` : "",
              ]
                .filter(Boolean)
                .join("\n"),
              3900,
            ),
          }),
        ],
      });
      return;
    }

    const badge: Record<LogResolutionSource, string> = {
      setting: "Config",
      env: "Env",
      auto: "Auto",
      fallback: "Repli",
      none: "Aucun",
    };
    const lines = routes.map((r) => {
      const icon = r.canSend ? "✅" : r.channelId ? "⚠️" : "❌";
      const dest = r.channelId ? `<#${r.channelId}>` : "*non configuré*";
      const src =
        r.source === "fallback" && r.fallbackFrom
          ? `${badge[r.source]}→${r.fallbackFrom}`
          : badge[r.source];
      const permNote = r.missingPerms.length > 0 ? ` — *manque: ${r.missingPerms.join(", ")}*` : "";
      return `${icon} **${r.category}** → ${dest} \`[${src}]\`${permNote}`;
    });

    const readyCount = routes.filter((r) => r.canSend).length;
    await interaction.editReply({
      embeds: [
        shenronEmbed({
          header: "DIAGNOSTIC LOGS",
          title: `Routage des logs (${readyCount}/${routes.length} opérationnels)`,
          color: readyCount === routes.length ? COLORS.success : COLORS.warning,
          description: truncate(
            [
              ...lines,
              "",
              "*Utilise `/admin logs action:autobind` pour lier automatiquement tous les salons existants, ou `/admin logs action:test` pour envoyer un message test.*",
            ].join("\n"),
            3900,
          ),
        }),
      ],
    });
  }

  @Slash({
    name: "unfreeze",
    description: "Lister, dégeler ou geler les comptes bloqués par l'anti-cheat (XP/Zeni)",
  })
  async unfreezeControl(
    @SlashChoice({ name: "list", value: "list" })
    @SlashChoice({ name: "unfreeze", value: "unfreeze" })
    @SlashChoice({ name: "freeze", value: "freeze" })
    @SlashChoice({ name: "unfreeze_safe", value: "unfreeze_safe" })
    @SlashOption({
      name: "action",
      description:
        "Lister les comptes gelés, dégeler/geler un membre ou dégeler tous les faux positifs",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    action: "list" | "unfreeze" | "freeze" | "unfreeze_safe" | undefined,
    @SlashOption(
      {
        name: "member",
        nameLocalizations: { fr: "membre" },
        description: "Membre à dégeler ou geler (requis pour unfreeze / freeze)",
        type: ApplicationCommandOptionType.User,
        required: false,
      },
      userTransformer,
    )
    target: User | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const mode = action ?? (target ? "unfreeze" : "list");

    if (mode === "unfreeze" || mode === "freeze") {
      if (!target) {
        await interaction.editReply({
          embeds: [
            errorEmbed(
              "Membre requis",
              "Précise le paramètre `membre` pour dégeler ou geler un compte.",
            ),
          ],
        });
        return;
      }
      const frozen = mode === "freeze";
      const res = await this.backend.rpcOr<{ updated: number; frozen: boolean }>(
        "users.setFrozen",
        { userId: target.id, frozen, resolveFlags: !frozen },
        { updated: 0, frozen },
      );
      if (res.updated === 0) {
        await interaction.editReply({
          embeds: [
            brandedEmbed({
              title: "Membre introuvable",
              description: `<@${target.id}> n'a pas encore de profil enregistré en base.`,
              kind: "muted",
            }),
          ],
        });
        return;
      }
      await this.logs.send(
        interaction.client,
        "modNotify",
        this.logs
          .makeEmbed(
            frozen ? "🧊 Compte gelé (Anti-Cheat)" : "🔓 Compte dégelé (Anti-Cheat)",
            frozen ? 0xef4444 : 0x22c55e,
          )
          .addFields(
            { name: "Membre", value: `<@${target.id}> (\`${target.id}\`)`, inline: true },
            { name: "Par", value: `<@${interaction.user.id}>`, inline: true },
          ),
      );
      await interaction.editReply({
        embeds: [
          successEmbed(
            frozen ? "Compte gelé" : "Compte dégelé",
            frozen
              ? `<@${target.id}> est désormais gelé (gains XP et Zeni suspendus).`
              : `<@${target.id}> est dégelé : ses gains d'XP et de Zeni sont rétablis et ses alertes ouvertes ont été résolues.`,
          ),
        ],
      });
      return;
    }

    const frozenList = await this.backend.rpcOr<
      Array<{
        id: string;
        xp: number;
        zeni: number;
        messageCount: number;
        totalVoiceMs: number;
        race: string | null;
      }>
    >("users.listFrozen", { limit: 200 }, []);

    if (mode === "unfreeze_safe") {
      const SAFE_ZENI_CAP = 10_000_000_000;
      const toUnfreeze = frozenList.filter((u) => u.zeni < SAFE_ZENI_CAP);
      const skipped = frozenList.filter((u) => u.zeni >= SAFE_ZENI_CAP);
      if (toUnfreeze.length > 0) {
        await this.backend.rpcOr(
          "users.setFrozen",
          { userIds: toUnfreeze.map((u) => u.id), frozen: false, resolveFlags: true },
          { updated: 0 },
        );
      }
      await interaction.editReply({
        embeds: [
          successEmbed(
            "Dégel des faux positifs terminé",
            [
              `**${toUnfreeze.length}** compte(s) dégelé(s) : ${toUnfreeze.map((u) => `<@${u.id}>`).join(", ") || "aucun"}`,
              skipped.length > 0
                ? `\n**${skipped.length}** compte(s) conservé(s) gelé(s) (Zeni >= 10 Md) : ${skipped.map((u) => `<@${u.id}> (${u.zeni.toLocaleString("fr-FR")} Z)`).join(", ")}`
                : "",
            ]
              .filter(Boolean)
              .join("\n"),
          ),
        ],
      });
      return;
    }

    if (frozenList.length === 0) {
      await interaction.editReply({
        embeds: [
          successEmbed(
            "Aucun compte gelé",
            "Aucun membre n'est actuellement bloqué par l'anti-cheat.",
          ),
        ],
      });
      return;
    }

    const lines = frozenList.slice(0, 25).map((u) => {
      const hours = (u.totalVoiceMs / 3_600_000).toFixed(1);
      return `• <@${u.id}> (\`${u.id}\`) — XP: **${u.xp.toLocaleString("fr-FR")}** · Zeni: **${u.zeni.toLocaleString("fr-FR")}** · ${u.messageCount} msgs · ${hours}h voc`;
    });

    await interaction.editReply({
      embeds: [
        shenronEmbed({
          header: "ANTI-CHEAT",
          title: `Comptes gelés (${frozenList.length})`,
          color: COLORS.warning,
          description: truncate(
            [
              ...lines,
              "",
              "*Utilise `/admin unfreeze action:unfreeze membre:@...` pour dégeler un membre, ou `action:unfreeze_safe` pour dégeler tous les faux positifs.*",
            ].join("\n"),
            3900,
          ),
        }),
      ],
    });
  }

  @Slash({
    name: "health",
    description: "Diagnostic temps réel du bot (version, latence, crons, Canvas, sessions actives)",
  })
  async health(interaction: CommandInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const t0 = Date.now();
    const apiHealth = await this.backend.health().catch(() => ({ ok: false }));
    const apiLatencyMs = Date.now() - t0;

    const runtime = getBotRuntimeInfo();
    const uptimeSec = Math.floor(process.uptime());
    const h = Math.floor(uptimeSec / 3600);
    const m = Math.floor((uptimeSec % 3600) / 60);
    const s = uptimeSec % 60;
    const mem = process.memoryUsage();
    const jobs = this.crons.list();
    const failingJobs = jobs.filter((j) => Boolean(j.lastError));
    const runningJobs = jobs.filter((j) => j.running);
    const levelStats = getLevelGamesStats();
    const budokaiStats = getBudokaiStats();
    const arenaStats = getArenaStats();
    const canvasOk = Boolean((globalThis as Record<string, unknown>).shenronCanvasNativeOk ?? true);

    const embed = shenronEmbed({
      header: "TELEMETRIE BOT",
      title: `Diagnostic Shenron v${botPkg.version}`,
      color: apiHealth.ok && failingJobs.length === 0 ? COLORS.success : COLORS.warning,
      description: [
        `**Runtime :** Bun ${runtime.bunVersion} (${runtime.platform}-${runtime.arch}, ${runtime.isCompiled ? "compilé" : "source"})`,
        `**Uptime :** ${h}h ${m}m ${s}s · **RAM RSS :** ${formatBytes(mem.rss)} · **Canvas Skia :** ${canvasOk ? "Actif" : "Shim"}`,
        `**Gateway Discord :** ${Math.max(0, Math.round(interaction.client.ws.ping))} ms · **Serveurs :** ${interaction.client.guilds.cache.size}`,
        `**API Shenron :** ${apiHealth.ok ? "En ligne" : "Indisponible"} (${apiLatencyMs} ms) · \`${this.backend.baseUrl}\``,
        `**Tâches cron :** ${jobs.length} enregistrées · ${runningJobs.length} en cours · ${failingJobs.length} en erreur`,
        `**Sessions actives :** Gravité \`${levelStats.activeGravity}\` · Tour Karin \`${levelStats.activeTowers}\` · Duels \`${budokaiStats.activeDuels}\` · Tournois \`${budokaiStats.activeTournaments}\` · Arène Blitz \`${arenaStats.activeArenaBlitz}\` · RPG \`${activeRpgSessions.size}\``,
        failingJobs.length > 0
          ? `\n**Erreurs cron récentes :**\n${failingJobs
              .slice(0, 5)
              .map((j) => `• \`${j.name}\` : ${truncate(j.lastError ?? "", 120)}`)
              .join("\n")}`
          : "",
      ]
        .filter(Boolean)
        .join("\n"),
    });
    await interaction.editReply({ embeds: [embed] });
  }

  @Slash({
    name: "reload",
    description: "Recharger tous les caches runtime (settings, templates, permissions, succès)",
  })
  async reload(interaction: CommandInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const t0 = Date.now();
    try {
      this.settings.invalidate();
      this.permissions.invalidate();
      await this.templates.invalidate();
      await this.ach.refresh();
      const noticeRes = await this.guideNotice.sync(interaction.client, { force: true });
      await interaction.editReply({
        embeds: [
          successEmbed(
            "Caches rechargés",
            `Settings, templates, permissions, succès et notice webhook (${noticeRes.status}) rechargés en ${Date.now() - t0} ms.`,
          ),
        ],
      });
    } catch (err) {
      await interaction.editReply({ embeds: [errorEmbed("Rechargement échoué", errorText(err))] });
    }
  }

  @Slash({ name: "db-stats", description: "Statistiques du backend API Shenron" })
  async dbStats(interaction: CommandInteraction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const [health, stats] = await Promise.all([
        this.backend.health().catch(() => ({ ok: false })),
        this.backend.stats().catch(() => null),
      ]);
      const metrics: Record<string, unknown> = stats?.counts
        ? { databaseConnected: stats.databaseConnected, ...stats.counts }
        : stats
          ? (stats as unknown as Record<string, unknown>)
          : {};
      const lines = Object.entries(metrics)
        .filter(([, v]) => typeof v !== "object" || v === null)
        .map(([k, v]) => `${k.padEnd(20)} ${String(v)}`);
      const embed = shenronEmbed({
        header: "ADMINISTRATION",
        title: "📊 Backend API Shenron",
        color: health.ok ? COLORS.info : COLORS.warning,
        description: [
          `Statut API : **${health.ok ? "En ligne" : "Indisponible"}** · \`${this.backend.baseUrl}\``,
          lines.length > 0
            ? `\`\`\`\n${truncate(lines.join("\n"), 3800)}\n\`\`\``
            : "Aucune métrique.",
        ].join("\n"),
      });
      await interaction.editReply({ embeds: [embed] });
    } catch (err) {
      await interaction.editReply({
        embeds: [errorEmbed("Statistiques indisponibles", errorText(err))],
      });
    }
  }

  @Slash({
    name: "reset-user",
    description:
      "DANGER: supprimer entièrement un membre de la DB (cascade XP/zeni/inventaire/succès)",
  })
  async resetUser(
    @SlashOption(
      {
        name: "membre",
        description: "Membre à wipe",
        type: ApplicationCommandOptionType.User,
        required: true,
      },
      userTransformer,
    )
    target: User,
    @SlashOption({
      name: "confirm",
      description: "Tapez 'CONFIRM' pour valider la suppression irréversible",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    confirm: string,
    interaction: CommandInteraction,
  ) {
    if (confirm.trim() !== "CONFIRM") {
      await interaction.reply({
        embeds: [
          errorEmbed(
            "Confirmation invalide",
            "Tape exactement `CONFIRM` (en majuscules) pour valider.",
          ),
        ],
        flags: MessageFlags.Ephemeral,
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    try {
      const deleted = await this.backend.rpcOr<boolean>(
        "users.reset",
        { userId: target.id },
        false,
      );
      await interaction.editReply({
        embeds: [
          deleted
            ? successEmbed(
                "Membre supprimé",
                `<@${target.id}> et toutes ses données (XP, zeni, inventaire, succès) ont été supprimés.\n\nLes logs modération sont conservés.`,
              )
            : brandedEmbed({
                title: "Membre absent",
                description: `<@${target.id}> n'avait aucune donnée en base.`,
                kind: "muted",
              }),
        ],
      });
    } catch (err) {
      await interaction.editReply({ embeds: [errorEmbed("Suppression échouée", errorText(err))] });
    }
  }
}
