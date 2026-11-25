/**
 * Importe un fil Discord exporté (ex. `1562126052673978378`) comme post FAQ publié.
 *
 * Usage :
 *   bun apps/site/scripts/import-discord-faq.ts --file <thread.json> [--upload] [--dry-run]
 */
import { readFileSync } from "node:fs";
import { eq } from "drizzle-orm";
import { renderToHTMLString } from "@tiptap/static-renderer/pm/html-string";
import { faqPosts, users } from "@aphrody/shenron-db/schema";
import { slugify } from "@aphrody/shenron-config/slug";
import { buildExtensions } from "../src/components/editor/schema";
import { discordThreadToFaqDoc, type DiscordThreadInput } from "../src/lib/discord-faq-import";

const args = process.argv.slice(2);
const fileIdx = args.indexOf("--file");
const filePath = fileIdx >= 0 ? args[fileIdx + 1] : undefined;
const shouldUpload = args.includes("--upload");
const dryRun = args.includes("--dry-run");

if (!filePath) {
  console.error(
    "Usage: bun apps/site/scripts/import-discord-faq.ts --file <thread.json> [--upload] [--dry-run]",
  );
  process.exit(1);
}

const thread = JSON.parse(
  readFileSync(filePath, "utf8").replace(/^\uFEFF/, ""),
) as DiscordThreadInput;
const assetMap = new Map<string, string>();

if (shouldUpload) {
  const apiUrl =
    process.env.SHENRON_PUBLIC_API_URL ?? process.env.NEXT_PUBLIC_SHENRON_API_URL ?? "";
  const token = process.env.SHENRON_ADMIN_TOKEN ?? "";
  if (!apiUrl || !token) {
    console.error("SHENRON_PUBLIC_API_URL et SHENRON_ADMIN_TOKEN requis pour --upload");
    process.exit(1);
  }
  const seenUrls = new Set<string>();
  for (const msg of thread.messages) {
    for (const att of msg.attachments ?? []) {
      if (seenUrls.has(att.url)) continue;
      seenUrls.add(att.url);
      const res = await fetch(att.url);
      if (!res.ok) {
        console.warn("Skip attachment", att.filename, res.status);
        continue;
      }
      const bytes = await res.arrayBuffer();
      const form = new FormData();
      form.append(
        "file",
        new File([bytes], att.filename, { type: att.content_type ?? "image/png" }),
      );
      form.append("subdir", "faq");
      const up = await fetch(`${apiUrl}/api/assets/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const json = (await up.json().catch(() => ({}))) as { path?: string };
      if (up.ok && json.path) {
        assetMap.set(att.url, json.path);
      }
    }
  }
}

const built = discordThreadToFaqDoc(thread, assetMap);
const html = renderToHTMLString({
  extensions: buildExtensions("article"),
  content: built.doc as never,
});
const plainText = html
  .replace(/<[^>]*>/g, " ")
  .replace(/\s+/g, " ")
  .trim();
const wordCount = plainText ? plainText.split(/\s+/).length : 0;
const readingMinutes = Math.max(1, Math.round(wordCount / 220));
const slug = slugify(built.title);

if (dryRun) {
  console.log(
    JSON.stringify(
      {
        title: built.title,
        slug,
        excerpt: built.excerpt,
        cover: built.cover,
        wordCount,
        readingMinutes,
        blocksCount: built.doc.content?.length ?? 0,
      },
      null,
      2,
    ),
  );
  process.exit(0);
}

const { db } = await import("../src/lib/db");
const adminUser = await db.query.users.findFirst({
  where: eq(users.roleAdmin, true),
  columns: { id: true },
});
if (!adminUser) {
  console.error("Aucun utilisateur admin trouvé en base.");
  process.exit(1);
}

const existing = await db.query.faqPosts.findFirst({
  where: eq(faqPosts.slug, slug),
  columns: { id: true },
});

const values = {
  slug,
  title: built.title,
  excerpt: built.excerpt,
  body: plainText,
  contentJson: built.doc,
  contentHtml: html,
  cover: built.cover,
  coverAlt: built.title,
  tags: ["kid-buu", "majin-buu", "canon", "databooks"],
  published: true,
  status: "published" as const,
  publishedAt: new Date(),
  featured: true,
  pinned: true,
  showAskerAnonymous: false,
  readingMinutes,
  wordCount,
  updatedAt: new Date(),
};

if (existing) {
  await db.update(faqPosts).set(values).where(eq(faqPosts.id, existing.id));
  console.log("Updated FAQ post:", slug, existing.id);
} else {
  const [inserted] = await db
    .insert(faqPosts)
    .values({ ...values, authorId: adminUser.id })
    .returning({ id: faqPosts.id });
  console.log("Created FAQ post:", slug, inserted?.id);
}
