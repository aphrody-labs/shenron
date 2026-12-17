import "./setup";
import { describe, expect, test } from "bun:test";

import { TICKET_KIND_LABELS, TICKET_KINDS } from "~/services/SettingsService";

describe("types de ticket", () => {
  test("chaque type a un libellé, dont la candidature staff", () => {
    expect(Object.keys(TICKET_KIND_LABELS).toSorted()).toEqual([...TICKET_KINDS].toSorted());
    expect(TICKET_KIND_LABELS.staff).toBe("Candidature staff");
  });

  test("le panel expose tous les types de ticket et ses libellés tiennent dans les limites", async () => {
    const source = await Bun.file(`${import.meta.dir}/../src/commands/ticket/Ticket.ts`).text();
    const { buildTicketPanelMessage } = await import("~/commands/ticket/Ticket");
    const panel = buildTicketPanelMessage();
    const serialized = JSON.stringify(panel.components ?? []);
    for (const kind of TICKET_KINDS) {
      expect(serialized).toContain(`"custom_id":"ticket:open:${kind}"`);
    }
    expect(TICKET_KINDS.length).toBeLessThanOrEqual(5);
    const promptBlock =
      source.match(
        /const CONTEXT_PROMPT:\s*Record<TicketKind,\s*string>\s*=\s*\{([\s\S]*?)\};/,
      )?.[1] ?? "";
    const prompts = [...promptBlock.matchAll(/^\s+[a-z]+: "([^"]+)",$/gm)].map(
      (match) => match[1]!,
    );
    expect(prompts).toHaveLength(TICKET_KINDS.length);
    for (const prompt of prompts) expect(prompt.length).toBeLessThanOrEqual(45);
    for (const label of Object.values(TICKET_KIND_LABELS))
      expect(label.length).toBeLessThanOrEqual(80);
  });
});
