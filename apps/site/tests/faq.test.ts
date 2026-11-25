import { describe, expect, test } from "bun:test";
import { renderToHTMLString } from "@tiptap/static-renderer/pm/html-string";
import { SITE_SECTIONS } from "@aphrody/shenron-config/wiki-launch";
import { ADMIN_PAGES } from "../src/components/admin/admin-pages";
import { buildExtensions } from "../src/components/editor/schema";
import { discordThreadToFaqDoc } from "../src/lib/discord-faq-import";
import { parseTarget, SOCIAL_KIND_LABELS } from "../src/lib/social-shared";

describe("FAQ publique", () => {
  test("est enregistrée dans SITE_SECTIONS (communaute, public) et ADMIN_PAGES", () => {
    const entry = SITE_SECTIONS.find((s) => s.key === "faq");
    expect(entry).toBeDefined();
    expect(entry?.href).toBe("/faq");
    expect(entry?.group).toBe("communaute");
    expect(entry?.defaultMode).toBe("public");

    expect(ADMIN_PAGES.faq.route).toBe("/admin/faq");
    expect(ADMIN_PAGES.faqNew.route).toBe("/admin/faq/new");
    expect(ADMIN_PAGES.faqEdit.route).toBe("/admin/faq/[id]");
  });

  test("supporte le type social 'faq' pour likes et commentaires", () => {
    expect(parseTarget("faq:clv123456")).toEqual({ kind: "faq", id: "clv123456" });
    expect(SOCIAL_KIND_LABELS.faq).toBe("FAQ");
  });

  test("convertit un fil Discord en document Tiptap valide et le rend en HTML", () => {
    const sample = {
      channel: {
        id: "1562126052673978378",
        name: "Kid Buu/Majin Buu pur: L'ennemi le plus terrifiant",
      },
      messages: [
        {
          id: "2",
          timestamp: "2026-10-20T15:38:21.325Z",
          content:
            'Commençons par ce que dis le manga:\n\nVF: **"Maintenant c\'est le mal à l\'état pur!"**\nVO: **"悪そのものの存在に…"**',
          attachments: [
            {
              id: "a1",
              url: "https://cdn.example.com/1.jpg",
              filename: "1.jpg",
              content_type: "image/jpeg",
            },
            {
              id: "a2",
              url: "https://cdn.example.com/2.png",
              filename: "2.png",
              content_type: "image/png",
            },
          ],
        },
        {
          id: "1",
          timestamp: "2026-10-20T15:31:13.856Z",
          content: "Bienvenue sur DBFR, aujourd'hui le sujet est l'ampleur de l'ennemi, Majin Buu.",
          attachments: [
            {
              id: "a0",
              url: "https://cdn.example.com/cover.jpg",
              filename: "cover.jpg",
              content_type: "image/jpeg",
            },
          ],
        },
      ],
    };

    const assetMap = new Map([
      ["https://cdn.example.com/cover.jpg", "/assets/wiki/faq/cover.webp"],
    ]);
    const result = discordThreadToFaqDoc(sample, assetMap);

    expect(result.title).toBe("Kid Buu/Majin Buu pur: L'ennemi le plus terrifiant");
    expect(result.cover).toBe("/assets/wiki/faq/cover.webp");
    expect(result.doc.type).toBe("doc");

    const html = renderToHTMLString({
      extensions: buildExtensions("article"),
      content: result.doc as never,
    });
    expect(html).toContain("1. Ce que dit le manga original");
    expect(html).toContain("<blockquote>");
    expect(html).toContain("/assets/wiki/faq/cover.webp");
  });
});
