// SPDX-License-Identifier: Apache-2.0
import { DEFAULT_PUBLIC_ORIGINS, resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import { injectable, inject } from "tsyringe";
import {
  Bot,
  ButtonComponent,
  Discord,
  Guard,
  Slash,
  SlashChoice,
  SlashOption,
} from "discordx";
import {
  ActionRowBuilder,
  ApplicationCommandOptionType,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionFlagsBits,
  type ButtonInteraction,
  type CommandInteraction,
  type Role,
} from "discord.js";
import { GuildOnly } from "~/guards/GuildOnly";
import { AdminOnly } from "~/guards/AdminOnly";
import { EconomyService } from "~/services/EconomyService";

type ShopType = "card" | "badge" | "color" | "title" | "banner";

function publicSiteBase(): string {
  const raw = resolveSiteUrl(process.env).replace(/\/+$/, "");
  return /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(?::\d+)?$/i.test(raw)
    ? DEFAULT_PUBLIC_ORIGINS.site
    : raw;
}

/**
 * Boutique publique, inventaire et édition de carte sont désormais gérés 100 % sur dragonballfr.com.
 * On conserve :
 * - les redirections propres pour d'anciens boutons `shop:open` / `shop:eprofil` déjà postés sur Discord,
 * - la commande admin `/shop-item` pour gérer les items côté DB.
 */
@Discord()
@Bot("shenron")
@Guard(GuildOnly)
@injectable()
export class ShopPanelCommands {
  constructor(@inject(EconomyService) private eco: EconomyService) {}

  @ButtonComponent({ id: "shop:open" })
  async legacyOpenShop(interaction: ButtonInteraction) {
    const site = publicSiteBase();
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setLabel("Ouvrir la Boutique sur dragonballfr.com")
        .setEmoji("🏪")
        .setStyle(ButtonStyle.Link)
        .setURL(`${site}/shop`),
    );
    await interaction.reply({
      content:
        "🏪 La **Boutique Capsule Corp** (thèmes, bannières, cadres, citations, titres, badges & couleurs) est désormais disponible directement sur le site, synchronisée en temps réel avec Discord !",
      components: [row],
      flags: MessageFlags.Ephemeral,
    });
  }

  @ButtonComponent({ id: "shop:eprofil" })
  async legacyOpenProfile(interaction: ButtonInteraction) {
    const site = publicSiteBase();
    const row = new ActionRowBuilder<ButtonBuilder>().addComponents(
      new ButtonBuilder()
        .setLabel("Ouvrir mon Studio & Inventaire")
        .setEmoji("🎨")
        .setStyle(ButtonStyle.Link)
        .setURL(`${site}/profile/${interaction.user.id}`),
    );
    await interaction.reply({
      content:
        "🎨 Ton **inventaire** et le **Studio de Carte de Profil** se gèrent désormais directement sur **dragonballfr.com**, avec synchronisation instantanée sur `/profil` !",
      components: [row],
      flags: MessageFlags.Ephemeral,
    });
  }

  // ─────────────────────────────────────────────────────────────────
  // /shop-item — admin : add / set-role / toggle
  // ─────────────────────────────────────────────────────────────────
  @Slash({
    name: "shop-item",
    description: "Admin: ajouter/modifier un objet du shop",
    defaultMemberPermissions: PermissionFlagsBits.Administrator,
  })
  @Guard(AdminOnly)
  async shopItem(
    @SlashChoice({ name: "add", value: "add" })
    @SlashChoice({ name: "set-role", value: "set-role" })
    @SlashChoice({ name: "toggle", value: "toggle" })
    @SlashOption({
      name: "action",
      description: "add | set-role | toggle",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    action: "add" | "set-role" | "toggle",
    @SlashOption({
      name: "cle",
      description: "Clé unique (ex: titre_legendaire)",
      type: ApplicationCommandOptionType.String,
      required: true,
    })
    key: string,
    @SlashChoice({ name: "card", value: "card" })
    @SlashChoice({ name: "badge", value: "badge" })
    @SlashChoice({ name: "color", value: "color" })
    @SlashChoice({ name: "title", value: "title" })
    @SlashChoice({ name: "banner", value: "banner" })
    @SlashOption({
      name: "type",
      description: "Type (requis pour add)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    type: ShopType | undefined,
    @SlashOption({
      name: "nom",
      description: "Nom affiché (requis pour add)",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    name: string | undefined,
    @SlashOption({
      name: "prix",
      description: "Prix en zéni (requis pour add)",
      type: ApplicationCommandOptionType.Integer,
      required: false,
      minValue: 1,
    })
    price: number | undefined,
    @SlashOption({
      name: "role",
      description: "Rôle attribué à l'achat (set-role / add)",
      type: ApplicationCommandOptionType.Role,
      required: false,
    })
    role: Role | undefined,
    @SlashOption({
      name: "description",
      description: "Description courte",
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    description: string | undefined,
    interaction: CommandInteraction,
  ) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    if (action === "add") {
      if (!type || !name || price == null) {
        await interaction.editReply("❌ `type`, `nom` et `prix` sont requis pour `add`.");
        return;
      }
      await this.eco.upsertShopItem({
        key,
        type,
        name,
        price,
        roleId: role?.id ?? null,
        description: description ?? null,
        enabled: true,
      });
      await interaction.editReply(
        `✅ Item **${key}** (${type}, ${price}z) créé/mis à jour${role ? ` avec rôle <@&${role.id}>` : ""}.`,
      );
      return;
    }
    if (action === "set-role") {
      const ok = await this.eco.setShopItemRole(key, role?.id ?? null);
      await interaction.editReply(
        ok
          ? `✅ Rôle ${role ? `<@&${role.id}>` : "*(retiré)*"} associé à **${key}**.`
          : `❌ Item **${key}** introuvable.`,
      );
      return;
    }
    const item = await this.eco.getShopItem(key);
    if (!item) {
      await interaction.editReply(`❌ Item **${key}** introuvable.`);
      return;
    }
    await this.eco.upsertShopItem({
      key: item.key,
      type: item.type,
      name: item.name,
      description: item.description,
      price: item.price,
      roleId: item.roleId,
      enabled: !item.enabled,
    });
    await interaction.editReply(`✅ Item **${key}** ${!item.enabled ? "activé" : "désactivé"}.`);
  }
}
