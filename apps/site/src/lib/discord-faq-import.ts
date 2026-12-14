import type { PostContentDoc } from "@aphrody/shenron-db/schema";

export interface DiscordAttachmentInput {
  id: string;
  url: string;
  filename: string;
  content_type?: string | null;
}

export interface DiscordMessageInput {
  id: string;
  content: string;
  timestamp: string;
  attachments?: DiscordAttachmentInput[];
}

export interface DiscordThreadInput {
  channel: { id: string; name: string };
  messages: DiscordMessageInput[];
}

type InlineNode = {
  type: "text";
  text: string;
  marks?: { type: "bold" | "italic" | "link"; attrs?: { href: string } }[];
};

/** Parse simple Discord markdown (`**bold**`, `*italic*`, URLs) into Tiptap inline nodes. */
function parseInlineMarkdown(line: string): InlineNode[] {
  const nodes: InlineNode[] = [];
  const tokenRe = /(\*\*[^*]+\*\*|\*[^*]+\*|https?:\/\/[^\s)]+)/g;
  let last = 0;
  let m: RegExpExecArray | null;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > last) {
      nodes.push({ type: "text", text: line.slice(last, m.index) });
    }
    const raw = m[0];
    if (raw.startsWith("**") && raw.endsWith("**")) {
      nodes.push({
        type: "text",
        text: raw.slice(2, -2),
        marks: [{ type: "bold" }],
      });
    } else if (raw.startsWith("*") && raw.endsWith("*")) {
      nodes.push({
        type: "text",
        text: raw.slice(1, -1),
        marks: [{ type: "italic" }],
      });
    } else if (raw.startsWith("http://") || raw.startsWith("https://")) {
      nodes.push({
        type: "text",
        text: raw,
        marks: [{ type: "link", attrs: { href: raw } }],
      });
    }
    last = tokenRe.lastIndex;
  }

  if (last < line.length) {
    nodes.push({ type: "text", text: line.slice(last) });
  }
  return nodes.filter((n) => n.text.length > 0);
}

/** Detect natural section headings inside Omar's Discord thread messages. */
function detectSectionHeading(text: string): string | null {
  const lower = text.toLowerCase();
  if (
    lower.startsWith("commençons par ce que dis le manga") ||
    lower.includes("commençons par ce que dis le manga")
  ) {
    return "1. Ce que dit le manga original";
  }
  if (lower.startsWith("dans l'animé dbz ainsi que dbz kai")) {
    return "2. Dans l'animé DBZ & Dragon Ball Kai";
  }
  if (lower.startsWith("niveau databook on est plutôt servi")) {
    return "3. Les Databooks officiels";
  }
  if (lower.startsWith("dans les magazines:")) {
    return "4. Magazines & guides (Manga de légende, V-Jump, Saikyo Jump)";
  }
  if (lower.includes("budokai 3 official game guide")) {
    return "5. Guides de jeux vidéo officiels";
  }
  return null;
}

/**
 * Convertit un fil Discord (messages chronologiques + pièces jointes résolues)
 * en document Tiptap structuré prêt à être publié dans la FAQ.
 */
export function discordThreadToFaqDoc(
  thread: DiscordThreadInput,
  assetMap: ReadonlyMap<string, string> = new Map(),
): {
  title: string;
  excerpt: string;
  cover: string | null;
  doc: PostContentDoc;
} {
  // L'API Discord renvoie du plus récent au plus ancien : on remet dans l'ordre du fil.
  const ordered = [...thread.messages].toSorted(
    (a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
  );

  const blocks: Record<string, unknown>[] = [];
  let cover: string | null = null;
  const seenSections = new Set<string>();

  for (const msg of ordered) {
    const rawContent = (msg.content ?? "").trim();
    const heading = rawContent ? detectSectionHeading(rawContent) : null;
    if (heading && !seenSections.has(heading)) {
      seenSections.add(heading);
      blocks.push({
        type: "heading",
        attrs: { level: 2 },
        content: [{ type: "text", text: heading }],
      });
    }

    if (rawContent) {
      const paragraphs = rawContent
        .split(/\r?\n\r?\n+/)
        .map((p) => p.trim())
        .filter(Boolean);

      for (const para of paragraphs) {
        const lines = para
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        const isQuoteBlock = lines.every(
          (l) =>
            /^(?:VF|VA|VO|VOST|VOSTFR|VOSTEN|DBZ VOSTFR|DBKAI VOSTFR|=)\s*[:=]?/i.test(l) ||
            l.startsWith(">"),
        );

        if (isQuoteBlock) {
          blocks.push({
            type: "blockquote",
            content: lines.map((l) => ({
              type: "paragraph",
              content: parseInlineMarkdown(l.replace(/^>\s?/, "")),
            })),
          });
        } else {
          for (const line of lines) {
            const inline = parseInlineMarkdown(line);
            if (inline.length > 0) {
              blocks.push({ type: "paragraph", content: inline });
            }
          }
        }
      }
    }

    const images = (msg.attachments ?? [])
      .filter((a) => !a.content_type || a.content_type.startsWith("image/"))
      .map((a) => ({
        src: assetMap.get(a.url) ?? assetMap.get(a.id) ?? a.url,
        alt: a.filename.replace(/\.[^.]+$/, ""),
      }));

    if (images.length > 0 && !cover) {
      cover = images[0]!.src;
    }

    if (images.length === 1) {
      blocks.push({
        type: "image",
        attrs: { src: images[0]!.src, alt: images[0]!.alt },
      });
    } else if (images.length > 1) {
      blocks.push({
        type: "gallery",
        attrs: { columns: Math.min(images.length, 3) },
        content: images.map((img) => ({
          type: "image",
          attrs: { src: img.src, alt: img.alt },
        })),
      });
    }
  }

  const firstText = ordered.find((m) => m.content?.trim())?.content.trim() ?? "";
  const excerpt = firstText.length > 200 ? `${firstText.slice(0, 197).trimEnd()}…` : firstText;

  return {
    title: thread.channel.name.trim() || "Dossier FAQ",
    excerpt,
    cover,
    doc: {
      type: "doc",
      content: blocks,
    },
  };
}
