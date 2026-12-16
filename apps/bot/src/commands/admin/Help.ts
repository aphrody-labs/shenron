import { resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import {
  Bot,
  Discord,
  Guard,
  MetadataStorage,
  SelectMenuComponent,
  Slash,
  SlashChoice,
  SlashOption,
  type DApplicationCommand,
} from "discordx";
import {
  ApplicationCommandOptionType,
  PermissionsBitField,
  type AutocompleteInteraction,
  type BaseInteraction,
  type CommandInteraction,
  type LocaleString,
  type StringSelectMenuInteraction,
} from "discord.js";
import { env } from "~/lib/env";
import { GuildOnly } from "~/guards/GuildOnly";
import {
  CATEGORY_PRIMERS,
  COMMAND_DOCS,
  findDocGuide,
  visibleDocGuides,
  type HelpDocGuide,
  type HelpDocId,
} from "~/lib/help-docs";
import {
  discordLocalizations,
  interactionLang,
  t,
  tn,
  type BotLang,
  type BotMessageKey,
} from "~/lib/i18n";
import {
  actions,
  card,
  clip,
  customId,
  edit,
  link,
  reply,
  select,
  LIMITS,
  type Accent,
  type UiMessage,
} from "~/ui";

const SITE_URL = resolveSiteUrl(Bun.env);

/** Pilot of the Components V2 kit (`~/ui`): `/help` is a card, category + documentation selects, and link buttons. */
export const HELP_MENU_NS = "help";
export const HELP_MENU_VERSION = 1;
const HELP_MENU_ID = customId(HELP_MENU_NS, HELP_MENU_VERSION, "category");
const HELP_DOC_MENU_ID = customId(HELP_MENU_NS, HELP_MENU_VERSION, "doc");
/** Menus of messages sent before the id was versioned (`help:category`) still work. */
export const HELP_MENU_PATTERN = /^help:(?:v1:)?category$/;
export const HELP_DOC_MENU_PATTERN = /^help:(?:v1:)?doc$/;

type CategoryI18n =
  | "profile"
  | "economy"
  | "rpg"
  | "events"
  | "lore"
  | "games"
  | "support"
  | "community"
  | "moderation"
  | "admin"
  | "other";

export interface CategoryDef {
  /** Select value, kept stable (`tests/ui-help.test.ts`). */
  key: string;
  /** Dictionary group: `help.category.<i18n>.{title,description}`. */
  i18n: CategoryI18n;
  icon: string;
  accent: Accent;
  /** Top-level command or group names (`/shop`, `/config ...`) of the category. */
  cmds: Set<string>;
  modOnly?: boolean;
}

/** Key of the catch-all category holding the public commands no category lists. */
export const OTHER_CATEGORY = "autres";

export const CATEGORIES: CategoryDef[] = [
  {
    key: "profil",
    i18n: "profile",
    icon: "⚡",
    accent: "level",
    cmds: new Set(["profil", "top", "stats", "scan", "boosts", "race", "trophees"]),
  },
  {
    key: "eco",
    i18n: "economy",
    icon: "💰",
    accent: "economy",
    cmds: new Set([
      "solde",
      "daily",
      "quetes",
      "fusion",
      "fusion-synergie",
      "top-fusions",
      "defusion",
    ]),
  },
  {
    key: "rpg",
    i18n: "rpg",
    icon: "⚔️",
    accent: "games",
    cmds: new Set(["rpg", "tower", "gravity", "duel", "fusion-duel", "budokai"]),
  },
  {
    key: "events",
    i18n: "events",
    icon: "☄️",
    accent: "economy",
    cmds: new Set([
      "raid",
      "dragonballs",
      "race-war",
      "weekly-challenge",
      "capsule-pull",
      "capsule-box",
      "chamber",
      "debate",
    ]),
  },
  {
    key: "wiki",
    i18n: "lore",
    icon: "📜",
    accent: "lore",
    cmds: new Set([
      "ask",
      "wiki",
      "pws",
      "vs",
      "canon",
      "databooks",
      "races",
      "planete",
      "gallery",
      "scanlate",
    ]),
  },
  {
    key: "fun",
    i18n: "games",
    icon: "🎮",
    accent: "games",
    cmds: new Set([
      "dbdle",
      "guess-episode",
      "guess-technique",
      "canon-quiz",
      "arena",
      "pendu",
      "morpion",
      "bingo",
      "pfc",
      "saiyan",
      "villain",
      "gay",
      "raciste",
    ]),
  },
  {
    key: "tickets",
    i18n: "support",
    icon: "🎫",
    accent: "brand",
    cmds: new Set(["voc", "ticket", "close", "poll", "remind", "notifs", "notif-tiktok", "report"]),
  },
  {
    key: "giveaway",
    i18n: "community",
    icon: "🎁",
    accent: "economy",
    cmds: new Set(["giveaway", "invitations", "inviteur"]),
  },
  {
    key: "mod",
    i18n: "moderation",
    icon: "🛡️",
    accent: "staff",
    cmds: new Set([
      "warn",
      "unwarn",
      "warns",
      "clearwarns",
      "mute",
      "unmute",
      "jail",
      "unjail",
      "jail-setup",
      "ban",
      "tempban",
      "unban",
      "kick",
      "clear",
      "purge",
      "role",
      "sstats",
      "slowmode",
      "lock",
      "unlock",
      "lockdown",
      "nick",
      "note",
      "staff-note",
      "dossier",
    ]),
    modOnly: true,
  },
  {
    key: "admin",
    i18n: "admin",
    icon: "⚙️",
    accent: "staff",
    cmds: new Set([
      "niveau",
      "zeni",
      "custom",
      "ticket-panel",
      "announce",
      "role-panel",
      "shop-item",
      "ids",
      "config",
      "succes",
      "admin",
      "goal",
      "train",
      "tiktok",
    ]),
    modOnly: true,
  },
  {
    key: OTHER_CATEGORY,
    i18n: "other",
    icon: "📦",
    accent: "brand",
    cmds: new Set(),
  },
];

/** Top-level name of a slash command: its group for a subcommand, else its own name. */
export function rootName(c: Pick<DApplicationCommand, "group" | "name">): string {
  return c.group ?? c.name;
}

function getLabelOf(c: DApplicationCommand): string {
  if (c.group && c.subgroup) return `/${c.group} ${c.subgroup} ${c.name}`;
  if (c.group) return `/${c.group} ${c.name}`;
  return `/${c.name}`;
}

function getSyntaxOf(c: DApplicationCommand): string {
  const base = getLabelOf(c);
  const opts = (c.options ?? []).map((o) => (o.required ? `<${o.name}>` : `[${o.name}]`));
  return opts.length > 0 ? `${base} ${opts.join(" ")}` : base;
}

function getGuildCommands(guildId: string): DApplicationCommand[] {
  const all = MetadataStorage.instance.applicationCommandSlashesFlat;
  return all.filter((c) => {
    const guilds = c.guilds ?? [];
    if (guilds.length === 0) return true;
    return guilds.some((g) => (Array.isArray(g) ? g.includes(guildId) : g === guildId));
  });
}

/** Top-level names restricted by Discord permissions (`defaultMemberPermissions`) or modOnly categories. */
function staffOnlyRoots(): Set<string> {
  const out = new Set<string>();
  for (const c of MetadataStorage.instance.applicationCommandSlashesFlat) {
    if (!c.group && c.defaultMemberPermissions != null) out.add(c.name);
  }
  for (const g of MetadataStorage.instance.applicationCommandSlashGroups) {
    const perms = (g.payload as { defaultMemberPermissions?: unknown }).defaultMemberPermissions;
    if (!g.root && perms != null) out.add(g.name);
  }
  for (const cat of CATEGORIES) {
    if (cat.modOnly) {
      for (const cmd of cat.cmds) out.add(cmd);
    }
  }
  return out;
}

/**
 * Commands shown in `cat`. A staff-only command (Discord default permissions) never shows
 * to a member without the moderation view; listed commands follow their category; the
 * catch-all gets every remaining public command, so no new command goes undocumented.
 */
export function commandsOfCategory<T extends Pick<DApplicationCommand, "group" | "name">>(
  cat: CategoryDef,
  commands: readonly T[],
  staffOnly: ReadonlySet<string>,
  canSeeMod: boolean,
): T[] {
  const listed = new Set(CATEGORIES.flatMap((c) => [...c.cmds]));
  return commands.filter((c) => {
    const root = rootName(c);
    if (staffOnly.has(root) && !canSeeMod) return false;
    if (cat.key === OTHER_CATEGORY) return !listed.has(root) && !staffOnly.has(root);
    if (cat.key === "admin" && !listed.has(root) && staffOnly.has(root)) return true;
    return cat.cmds.has(root);
  });
}

function canSeeModeration(interaction: BaseInteraction): boolean {
  const perms = interaction.memberPermissions ?? new PermissionsBitField();
  return (
    perms.has(PermissionsBitField.Flags.ModerateMembers) ||
    perms.has(PermissionsBitField.Flags.Administrator)
  );
}

function visibleCategories(canSeeMod: boolean): CategoryDef[] {
  return CATEGORIES.filter((cat) => !cat.modOnly || canSeeMod);
}

const categoryTitle = (lang: BotLang, cat: CategoryDef) =>
  t(lang, `help.category.${cat.i18n}.title` as BotMessageKey);
const categoryDescription = (lang: BotLang, cat: CategoryDef) =>
  t(lang, `help.category.${cat.i18n}.description` as BotMessageKey);

function navigation(
  lang: BotLang,
  canSeeMod: boolean,
  currentCategoryKey: string,
  currentDocId?: string,
) {
  return [
    actions(
      select({
        id: HELP_MENU_ID,
        placeholder: `🔮 ${t(lang, "help.placeholder")}`,
        options: [
          {
            label: t(lang, "help.home.label"),
            value: "home",
            description: t(lang, "help.home.description"),
            emoji: "🐉",
            default: currentCategoryKey === "home" && !currentDocId,
          },
          ...visibleCategories(canSeeMod).map((cat) => ({
            label: categoryTitle(lang, cat),
            value: cat.key,
            description: categoryDescription(lang, cat),
            emoji: cat.icon,
            default: currentCategoryKey === cat.key && !currentDocId,
          })),
        ],
      }),
    ),
    actions(
      select({
        id: HELP_DOC_MENU_ID,
        placeholder: `📘 ${t(lang, "help.docPlaceholder")}`,
        options: visibleDocGuides(canSeeMod).map((guide) => ({
          label: clip(guide.title[lang], 100),
          value: guide.id,
          description: clip(guide.summary[lang], 100),
          emoji: guide.icon,
          default: currentDocId === guide.id,
        })),
      }),
    ),
    actions(
      link({ url: SITE_URL, label: t(lang, "help.links.site"), emoji: "🌐" }),
      link({ url: `${SITE_URL}/wiki/canon`, label: t(lang, "help.links.wiki"), emoji: "📜" }),
      link({
        url: `${SITE_URL}/wiki/databooks`,
        label: t(lang, "help.links.databooks"),
        emoji: "📚",
      }),
    ),
  ];
}

/** The overview: what's new highlights plus every category visible to the member. */
export function buildHomeView(lang: BotLang, canSeeMod: boolean, totalCmds: number): UiMessage {
  return {
    components: [
      card({
        accent: "brand",
        title: `🐉 ${t(lang, "help.title")}`,
        lines: [
          t(lang, "help.intro"),
          "",
          t(lang, "help.whatsNewBanner"),
          "",
          ...visibleCategories(canSeeMod).map(
            (cat) =>
              `> ${cat.icon} **${categoryTitle(lang, cat)}**\n> └ *${categoryDescription(lang, cat)}*`,
          ),
        ],
        footer: tn(lang, "help.active", totalCmds),
        actions: navigation(lang, canSeeMod, "home"),
      }),
    ],
  };
}

/** Text budget of the command list, leaving room for the title, primer and footer. */
const LIST_BUDGET = LIMITS.textTotal - 850;

/** One category: its primer and commands, whole lines only (a cut would break the markdown). */
export function buildCategoryView(
  lang: BotLang,
  cat: CategoryDef,
  commands: readonly DApplicationCommand[],
  canSeeMod: boolean,
  locale?: LocaleString,
): UiMessage {
  const lines = commands
    .map((c) => {
      const description =
        (locale ? c.descriptionLocalizations?.[locale] : undefined) ||
        c.description ||
        t(lang, "help.noDescription");
      return `• **\`${getLabelOf(c)}\`** — ${clip(description, 130)}`;
    })
    .toSorted();
  const kept: string[] = [];
  let size = 0;
  for (const line of lines) {
    if (size + line.length + 1 > LIST_BUDGET) break;
    kept.push(line);
    size += line.length + 1;
  }
  const hidden = lines.length - kept.length;
  const primer = CATEGORY_PRIMERS[cat.key]?.[lang] ?? categoryDescription(lang, cat);
  return {
    components: [
      card({
        accent: cat.accent,
        title: `${cat.icon} ${categoryTitle(lang, cat)}`,
        lines: [
          `*${primer}*`,
          "",
          ...(kept.length > 0 ? kept : [`*${t(lang, "help.empty")}*`]),
          ...(hidden > 0 ? [tn(lang, "help.more", hidden)] : []),
        ],
        footer: tn(lang, "help.active", commands.length),
        actions: navigation(lang, canSeeMod, cat.key),
      }),
    ],
  };
}

/** One full thematic documentation guide selected from the documentation menu or `/help guide:<topic>`. */
export function buildDocView(lang: BotLang, guide: HelpDocGuide, canSeeMod: boolean): UiMessage {
  return {
    components: [
      card({
        accent: guide.accent,
        title: `${guide.icon} ${guide.title[lang]}`,
        lines: [`*${guide.summary[lang]}*`, "", ...guide.sections[lang]],
        footer: t(lang, "help.docFooter"),
        actions: navigation(lang, canSeeMod, "", guide.id),
      }),
    ],
  };
}

/** Detailed reference card for a specific slash command (`/help command:<name>`). */
export function buildCommandDocView(
  lang: BotLang,
  rawQuery: string,
  commands: readonly DApplicationCommand[],
  canSeeMod: boolean,
  locale?: LocaleString,
): UiMessage {
  const normalized = rawQuery.trim().replace(/^\/+/, "").toLowerCase();
  const root = normalized.split(/\s+/)[0] ?? normalized;
  const staffOnly = staffOnlyRoots();

  const matching =
    staffOnly.has(root) && !canSeeMod
      ? []
      : commands.filter((c) => rootName(c).toLowerCase() === root);

  if (matching.length === 0) {
    return {
      components: [
        card({
          accent: "error",
          title: `🐉 ${t(lang, "help.title")}`,
          lines: [t(lang, "help.commandNotFound", { name: root || "?" })],
          footer: t(lang, "help.docFooter"),
          actions: navigation(lang, canSeeMod, "home"),
        }),
      ],
    };
  }

  const doc = COMMAND_DOCS[root];
  const cat = CATEGORIES.find((c) => c.cmds.has(root));
  const syntaxLines = matching
    .map((c) => {
      const description =
        (locale ? c.descriptionLocalizations?.[locale] : undefined) ||
        c.description ||
        t(lang, "help.noDescription");
      return `• \`${getSyntaxOf(c)}\` — ${clip(description, 120)}`;
    })
    .toSorted()
    .slice(0, 12);

  const body: string[] = [];
  if (doc) {
    body.push(`*${doc.summary}*`, "");
  }
  body.push(`**${t(lang, "help.commandUsageLabel")}**`, ...syntaxLines);

  if (doc) {
    body.push("", `**${t(lang, "help.commandMechanicsLabel")}**`, doc.mechanics);
    if (doc.examples.length > 0) {
      body.push(
        "",
        `**${t(lang, "help.commandExamplesLabel")}**`,
        ...doc.examples.map((ex) => `• \`${ex}\``),
      );
    }
    if (doc.tip) {
      body.push("", `**${t(lang, "help.commandTipLabel")} :** ${doc.tip}`);
    }
    const relatedGuide = findDocGuide(doc.guideId, canSeeMod);
    if (relatedGuide) {
      body.push("", t(lang, "help.commandRelatedGuide", { guide: relatedGuide.title[lang] }));
    }
  }

  return {
    components: [
      card({
        accent: cat?.accent ?? "brand",
        title: `${cat?.icon ?? "📖"} /${root}`,
        lines: body,
        footer: t(lang, "help.docFooter"),
        actions: navigation(lang, canSeeMod, cat?.key ?? "", doc?.guideId),
      }),
    ],
  };
}

function handleCommandAutocomplete(interaction: AutocompleteInteraction) {
  const canSeeMod = canSeeModeration(interaction);
  const staffOnly = staffOnlyRoots();
  const query = interaction.options.getFocused().trim().replace(/^\/+/, "").toLowerCase();
  const onGuild = getGuildCommands(env.GUILD_ID);

  const byRoot = new Map<string, string>();
  for (const c of onGuild) {
    const root = rootName(c);
    if (staffOnly.has(root) && !canSeeMod) continue;
    if (!byRoot.has(root)) {
      const desc =
        COMMAND_DOCS[root]?.summary ??
        c.descriptionLocalizations?.[interaction.locale] ??
        c.description ??
        "";
      byRoot.set(root, desc);
    }
  }

  const choices = [...byRoot.entries()]
    .filter(
      ([root, desc]) =>
        !query || root.toLowerCase().includes(query) || desc.toLowerCase().includes(query),
    )
    .toSorted(([a], [b]) => {
      const aStarts = query && a.toLowerCase().startsWith(query) ? 0 : 1;
      const bStarts = query && b.toLowerCase().startsWith(query) ? 0 : 1;
      return aStarts - bStarts || a.localeCompare(b);
    })
    .slice(0, 25)
    .map(([root, desc]) => ({
      name: clip(`/${root} — ${desc}`, 100),
      value: root,
    }));

  return interaction.respond(choices);
}

@Discord()
@Bot("shenron")
@Guard(GuildOnly)
export class HelpCommand {
  @Slash({
    name: "help",
    description: t("en", "commands.help.description"),
    descriptionLocalizations: discordLocalizations("commands.help.description"),
  })
  async help(
    @SlashOption({
      name: "command",
      nameLocalizations: discordLocalizations("commands.help.commandName"),
      description: t("en", "commands.help.commandDescription"),
      descriptionLocalizations: discordLocalizations("commands.help.commandDescription"),
      type: ApplicationCommandOptionType.String,
      required: false,
      autocomplete: handleCommandAutocomplete,
    })
    command: string | CommandInteraction | undefined,
    @SlashChoice({ name: "What's new — Overview", value: "whats-new" })
    @SlashChoice({ name: "Levels, XP, Boosts & Formulas", value: "levels" })
    @SlashChoice({ name: "6 Races, Fusion & Senzu Beans", value: "races-fusion" })
    @SlashChoice({ name: "Webhook RPG, Tower, Gravity & Budokai", value: "rpg-combat" })
    @SlashChoice({ name: "Raids, Dragon Balls, Race War & Gacha", value: "events-gacha" })
    @SlashChoice({ name: "Encyclopedia, PWS, Canon & Website", value: "wiki-pws" })
    @SlashChoice({ name: "Voice Tempo v2, Beerus Tickets & Utilities", value: "voice-tickets" })
    @SlashChoice({ name: "Staff — Mod Pro, AutoMod & Separated Logs", value: "staff-mod" })
    @SlashOption({
      name: "guide",
      nameLocalizations: discordLocalizations("commands.help.guideName"),
      description: t("en", "commands.help.guideDescription"),
      descriptionLocalizations: discordLocalizations("commands.help.guideDescription"),
      type: ApplicationCommandOptionType.String,
      required: false,
    })
    guide?: HelpDocId,
    interaction?: CommandInteraction,
  ) {
    // Support legacy single-argument unit-test calls: `new HelpCommand().help(interaction)`.
    let resolvedInteraction = interaction;
    let resolvedCommand: string | undefined;
    let resolvedGuide = guide;
    if (!resolvedInteraction && command && typeof command === "object") {
      resolvedInteraction = command;
      resolvedCommand = undefined;
      resolvedGuide = undefined;
    } else if (typeof command === "string") {
      resolvedCommand = command;
    }
    if (!resolvedInteraction) return;

    const lang = interactionLang(resolvedInteraction);
    const canSeeMod = canSeeModeration(resolvedInteraction);
    const onGuild = getGuildCommands(env.GUILD_ID);

    if (resolvedCommand?.trim()) {
      await reply(
        resolvedInteraction,
        buildCommandDocView(lang, resolvedCommand, onGuild, canSeeMod, resolvedInteraction.locale),
      );
      return;
    }

    if (resolvedGuide) {
      const docGuide = findDocGuide(resolvedGuide, canSeeMod);
      if (docGuide) {
        await reply(resolvedInteraction, buildDocView(lang, docGuide, canSeeMod));
        return;
      }
    }

    await reply(resolvedInteraction, buildHomeView(lang, canSeeMod, onGuild.length));
  }

  @SelectMenuComponent({ id: HELP_MENU_PATTERN })
  async onSelectCategory(interaction: StringSelectMenuInteraction) {
    const lang = interactionLang(interaction);
    const selectedKey = interaction.values[0];
    const onGuild = getGuildCommands(env.GUILD_ID);
    const canSeeMod = canSeeModeration(interaction);

    // A hidden category (moderation, admin) stays hidden even from a crafted selection.
    const cat = visibleCategories(canSeeMod).find((c) => c.key === selectedKey);
    if (selectedKey === "home" || !cat) {
      await edit(interaction, buildHomeView(lang, canSeeMod, onGuild.length));
      return;
    }

    const matched = commandsOfCategory(cat, onGuild, staffOnlyRoots(), canSeeMod);
    await edit(interaction, buildCategoryView(lang, cat, matched, canSeeMod, interaction.locale));
  }

  @SelectMenuComponent({ id: HELP_DOC_MENU_PATTERN })
  async onSelectDoc(interaction: StringSelectMenuInteraction) {
    const lang = interactionLang(interaction);
    const selectedId = interaction.values[0];
    const onGuild = getGuildCommands(env.GUILD_ID);
    const canSeeMod = canSeeModeration(interaction);

    // Staff documentation stays hidden from regular members even on a crafted select value.
    const guide = findDocGuide(selectedId, canSeeMod);
    if (!guide) {
      await edit(interaction, buildHomeView(lang, canSeeMod, onGuild.length));
      return;
    }

    await edit(interaction, buildDocView(lang, guide, canSeeMod));
  }
}
