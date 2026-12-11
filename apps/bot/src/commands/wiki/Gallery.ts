// SPDX-License-Identifier: Apache-2.0
import { injectable, inject } from "tsyringe";
import { Bot, Discord, Guard, Slash, SlashChoice, SlashOption } from "discordx";
import {
  ApplicationCommandOptionType,
  EmbedBuilder,
  MessageFlags,
  type CommandInteraction,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { CommandsChannelOnly } from "~/guards/CommandsChannelOnly";
import { FeatureEnabled } from "~/guards/FeatureEnabled";
import {
  BackendClient,
  type BotGalleryItem,
  type BotGalleryMediaKind,
  type BotGallerySort,
} from "~/lib/backend-client";
import { SHENRON_THEME } from "~/lib/embeds";
import {
  SITE_URL,
  clip,
  linkRow,
  sendPages,
  wikiAuthor,
  wikiFooter,
  type WikiPage,
} from "~/lib/wiki-embeds";

const KIND_LABELS: Record<BotGalleryMediaKind, string> = {
  image: "Image",
  video: "Video",
  svg: "Toriyama SVG",
  community: "Community",
};

function isRasterImageUrl(url: string | undefined): url is string {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  return !/\.svg(\?|$)/i.test(url) && !url.includes("/api/assets/toriyama-svg/");
}

function buildGalleryEmbed(
  item: BotGalleryItem,
  index: number,
  total: number,
  query?: string,
): EmbedBuilder {
  const title = item.titleJa ? `${item.title} · ${item.titleJa}` : item.title;
  const embed = new EmbedBuilder()
    .setAuthor(wikiAuthor("TV GALLERY · SHENRON"))
    .setTitle(clip(title, 256))
    .setURL(item.url || `${SITE_URL}/assets`)
    .setColor(SHENRON_THEME.orange)
    .addFields(
      { name: "Kind", value: KIND_LABELS[item.kind] ?? item.kind, inline: true },
      { name: "Series", value: item.series || "Dragon Ball", inline: true },
      { name: "Entity", value: item.entityType, inline: true },
    )
    .setFooter(
      wikiFooter(
        query
          ? `Result ${index + 1}/${total} for "${clip(query, 40)}"`
          : `Item ${index + 1}/${total}`,
      ),
    );

  if (item.tags.length > 0) {
    embed.setDescription(clip(item.tags.map((tag) => `\`${tag}\``).join(" "), 300));
  }
  if (isRasterImageUrl(item.thumbnailUrl)) {
    embed.setImage(item.thumbnailUrl);
  }
  return embed;
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly, CommandsChannelOnly, FeatureEnabled("features.wiki", "Le wiki"))
@injectable()
export class GalleryCommands {
  constructor(@inject(BackendClient) private backend: BackendClient) {}

  @Slash({
    name: "gallery",
    description: "Search the Dragon Ball TV Gallery (images, videos, Toriyama SVGs)",
  })
  async gallery(
    @SlashOption({
      name: "query",
      description: "Fuzzy search term (character, episode, manga, SVG)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    query: string | undefined,
    @SlashChoice(
      { name: "Image", value: "image" },
      { name: "Video", value: "video" },
      { name: "Toriyama SVG", value: "svg" },
      { name: "Community", value: "community" },
    )
    @SlashOption({
      name: "kind",
      description: "Filter by media kind",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    kind: BotGalleryMediaKind | undefined,
    @SlashOption({
      name: "series",
      description: "Filter by series (DB, DBZ, DBGT, DBS, DAIMA)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    series: string | undefined,
    @SlashChoice(
      { name: "Relevance", value: "relevance" },
      { name: "Newest", value: "newest" },
      { name: "Oldest", value: "oldest" },
      { name: "Title (A-Z)", value: "title_asc" },
      { name: "Title (Z-A)", value: "title_desc" },
    )
    @SlashOption({
      name: "sort",
      description: "Sort order",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    sort: BotGallerySort | undefined,
    interaction: CommandInteraction,
  ): Promise<void> {
    await interaction.deferReply();

    try {
      const response = await this.backend.gallery.search({
        q: query,
        kind,
        series,
        sort,
        limit: 12,
      });

      const galleryUrl = this.backend.gallery.pageUrl(query);
      if (response.items.length === 0) {
        await interaction.editReply({
          content: query
            ? `No TV Gallery items matched "${clip(query, 80)}".`
            : "No TV Gallery items found for this filter.",
          components: [
            linkRow([
              { label: "Open TV Gallery", url: galleryUrl },
              { label: "Browse Assets", url: "/assets" },
            ]),
          ],
        });
        return;
      }

      const pages: WikiPage[] = response.items.map((item, index) => {
        const composeUrl =
          item.composeUrl ||
          this.backend.assets.composeUrl({
            type: item.entityType,
            id: item.entityId,
            layout: "card",
            embed: true,
          });
        return {
          embeds: [buildGalleryEmbed(item, index, response.items.length, query).toJSON()],
          components: [
            linkRow([
              { label: "TV Gallery", url: galleryUrl },
              { label: "Compose Card", url: composeUrl },
              { label: "Assets", url: "/assets" },
            ]),
          ],
        };
      });

      await sendPages(interaction, pages);
    } catch {
      await interaction.editReply({
        content: "The TV Gallery API is temporarily unavailable.",
        flags: MessageFlags.SuppressEmbeds,
      });
    }
  }
}
