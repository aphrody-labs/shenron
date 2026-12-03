import { container, singleton, inject } from "tsyringe";
import { Client, EmbedBuilder } from "discord.js";
import type { UrsafMode, UrsafNotice } from "@aphrody/shenron-api/bot-client";
import { BackendClient } from "~/lib/backend-client";
import { SettingsService } from "~/services/SettingsService";
import { LogService } from "~/services/LogService";
import { formatZeni } from "@aphrody/shenron-config/zeni";

export type { UrsafMode, UrsafNotice };

@singleton()
export class UrsafService {
  constructor(
    @inject(BackendClient) private backend: BackendClient,
    @inject(SettingsService) private settings: SettingsService,
  ) {}

  async mode(): Promise<UrsafMode> {
    const m = (await this.settings.getString("economy.ursaf.mode", "off")).toLowerCase();
    return m === "notice" || m === "collect" ? m : "off";
  }

  private async rates() {
    return {
      medium: await this.settings.getFloat("economy.ursaf.rate_medium", 0.25),
      high: await this.settings.getFloat("economy.ursaf.rate_high", 0.5),
      critical: await this.settings.getFloat("economy.ursaf.rate_critical", 0.9),
    };
  }

  async list(
    opts: { status?: string; userId?: string; limit?: number } = {},
  ): Promise<UrsafNotice[]> {
    return this.backend.rpcOr<UrsafNotice[]>("ursaf.list", opts as Record<string, unknown>, []);
  }

  async run(): Promise<{ mode: UrsafMode; created: number; collected: number }> {
    const mode = await this.mode();
    if (mode === "off") return { mode, created: 0, collected: 0 };
    const res = await this.backend.rpcOr<{
      created: number;
      collected: number;
      notices?: Array<{ notice: UrsafNotice; kind: "notified" | "collected" }>;
    }>("ursaf.run", { mode, rates: await this.rates() }, { created: 0, collected: 0, notices: [] });
    for (const item of res.notices ?? []) {
      await this.publish(item.notice, item.kind);
    }
    return { mode, created: res.created, collected: res.collected };
  }

  async cancel(id: number, by: string, note: string | null): Promise<UrsafNotice | null> {
    return this.backend.rpcOr<UrsafNotice | null>("ursaf.cancel", { id, by, note }, null);
  }

  private async publish(n: UrsafNotice, kind: "notified" | "collected") {
    try {
      const client = container.resolve(Client);
      const logs = container.resolve(LogService);
      const embed = new EmbedBuilder()
        .setColor(kind === "collected" ? 0xef4444 : 0xf59e0b)
        .setAuthor({ name: "URSAF · Union de Recouvrement des Saiyens et Autres Fraudeurs" })
        .setTitle(`Avis d'imposition ${n.reference}`)
        .setDescription(
          kind === "collected"
            ? `Recouvrement effectué sur le solde de <@${n.userId}>.`
            : `Avis émis pour <@${n.userId}> — aucun prélèvement (mode notification).`,
        )
        .addFields(
          { name: "Base imposable", value: formatZeni(n.taxable, "fr"), inline: true },
          { name: "Taux", value: `${Math.round(n.rate * 100)} %`, inline: true },
          {
            name: kind === "collected" ? "Recouvré" : "Montant de l'avis",
            value: formatZeni(kind === "collected" ? n.collected : n.amount, "fr"),
            inline: true,
          },
          { name: "Sévérité", value: n.severity, inline: true },
          {
            name: "Signalements",
            value: n.flagIds
              .map((i) => `#${i}`)
              .join(", ")
              .slice(0, 1000),
          },
        )
        .setFooter({ text: "Les zénis recouvrés sont détruits. Contestation : ticket au staff." })
        .setTimestamp(new Date());
      await logs.send(client, "economy", embed);
    } catch {
      /* client or log channel unavailable */
    }
  }
}
