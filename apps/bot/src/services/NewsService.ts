import { singleton, inject } from "tsyringe";
import type { Message } from "discord.js";
import { BackendClient } from "~/lib/backend-client";
import { logger } from "~/lib/logger";

const NEWS_TITLE_MAX = 140;
const NEWS_EXCERPT_MAX = 600;

export interface DBNews {
  id: number;
  sourceId: string;
  sourceUrl: string;
  title: string;
  titleJa: string | null;
  excerpt: string | null;
  category: string | null;
  publishedAt: Date;
  fetchedAt: Date;
  image: string | null;
}

@singleton()
export class NewsService {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  async getLatestNews(limit = 10): Promise<DBNews[]> {
    return this.backend.rpcOr<DBNews[]>("news.latest", { limit }, []);
  }

  async saveNews(news: Omit<DBNews, "id" | "fetchedAt">) {
    try {
      await this.backend.rpc("news.upsert", {
        ...news,
        publishedAt: news.publishedAt.toISOString(),
        fetchedAt: new Date().toISOString(),
      });
    } catch (e) {
      logger.error(`[NewsService] Failed to save news: ${e instanceof Error ? e.message : e}`);
    }
  }

  private extractImage(message: Message): string | null {
    const att = message.attachments.find((a) => (a.contentType ?? "").startsWith("image/"));
    if (att) return att.url;
    for (const e of message.embeds) {
      if (e.image?.url) return e.image.url;
      if (e.thumbnail?.url) return e.thumbnail.url;
    }
    return null;
  }

  async saveFromDiscord(message: Message, category = "Annonce"): Promise<boolean> {
    const raw = (message.content ?? "").trim();
    const embedText = message.embeds
      .map((e) => [e.title, e.description].filter(Boolean).join("\n"))
      .join("\n")
      .trim();
    const body = raw || embedText;
    const image = this.extractImage(message);

    const stripTokens = (s: string) =>
      s
        .replace(/<a?:(\w+):\d+>/g, ":$1:")
        .replace(/<[@#][!&]?\d+>/g, "")
        .replace(/@everyone|@here/g, "")
        .replace(/[ \t]+/g, " ")
        .trim();
    const titleLine = (s: string) =>
      stripTokens(s)
        .replace(/^[#>*\-\s]+/, "")
        .trim();

    const lines = body.split("\n").map(stripTokens);
    const nonEmpty = lines.filter(Boolean);

    if (nonEmpty.length === 0 && !image) return false;

    const channelName =
      message.channel && "name" in message.channel
        ? (message.channel.name ?? "Annonce")
        : "Annonce";
    const title = (titleLine(nonEmpty[0] ?? "") || message.embeds[0]?.title || channelName).slice(
      0,
      NEWS_TITLE_MAX,
    );
    const firstIdx = lines.findIndex(Boolean);
    const excerpt =
      lines
        .slice(firstIdx + 1)
        .join("\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, NEWS_EXCERPT_MAX) || null;

    await this.saveNews({
      sourceId: `discord:${message.channelId}`,
      sourceUrl: message.url,
      title,
      titleJa: null,
      excerpt,
      category,
      publishedAt: message.createdAt,
      image,
    });
    return true;
  }

  async deleteBySourceUrl(url: string) {
    await this.backend.rpc("news.deleteBySourceUrl", { url }).catch(() => null);
  }

  async syncFromSitemap(url: string, sourceId: string) {
    logger.info(`[NewsService] Syncing news from ${url} (${sourceId})`);
  }
}
