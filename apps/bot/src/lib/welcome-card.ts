// SPDX-License-Identifier: Apache-2.0
/**
 * Welcome card entry point for `JoinLeave.ts`: delegates to the shared 2x Toriyama
 * Canvas renderer (`~/render` kind `"welcome"`) running on the render worker pool.
 */
import { renderCardOnPool } from "~/render";

export interface WelcomeCardInput {
  username: string;
  displayName?: string | null;
  avatarUrl: string | null;
  memberCount: number;
  guildName: string;
  inviterName?: string | null;
}

export async function renderWelcomeCard(input: WelcomeCardInput): Promise<Buffer> {
  const formattedCount = new Intl.NumberFormat("fr-FR").format(Math.max(1, input.memberCount));
  const rendered = await renderCardOnPool("welcome", {
    username: input.displayName?.trim() || input.username,
    avatarUrl: input.avatarUrl,
    memberCount: input.memberCount,
    guildName: input.guildName || "Dragon Ball FR",
    labels: {
      eyebrow: "NOUVEAU COMBATTANT",
      memberBadge: `MEMBRE #${formattedCount}`,
      secondaryChip: input.inviterName?.trim()
        ? `INVITÉ PAR ${input.inviterName.trim().slice(0, 18)}`
        : input.guildName || "DRAGON BALL FR",
      onboardingHint: "Choisis ta race avec /race · /hub · dragonballfr.com",
    },
  });
  return rendered.buffer;
}
