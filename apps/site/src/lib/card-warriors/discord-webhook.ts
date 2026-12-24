// SPDX-License-Identifier: Apache-2.0
import "server-only";
import { getGameSettings } from "./db-settings";

/**
 * Best-effort Discord webhook announcer for major Card Warriors events (Suprêmatique pull,
 * Tenkaichi Champion, Flash Event launch). Never throws or blocks user flows.
 */
export async function sendCardWarriorsDiscordAnnouncement(params: {
  title: string;
  description: string;
  color?: number;
}): Promise<void> {
  try {
    const settings = await getGameSettings();
    const url = settings.discordWebhookUrl?.trim() ?? "";
    if (!url || !/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(url)) return;
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        embeds: [
          {
            title: params.title.slice(0, 180),
            description: params.description.slice(0, 1000),
            color: params.color ?? 0xf59e0b,
          },
        ],
      }),
    }).catch(() => {});
  } catch {
    // non-fatal announcement
  }
}
