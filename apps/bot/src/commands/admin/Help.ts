// SPDX-License-Identifier: Apache-2.0
import { resolveSiteUrl } from "@aphrody/shenron-config/public-urls";
import {
  Bot,
  ButtonComponent,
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
  type ButtonInteraction,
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
  button,
  card,
  clip,
  customId,
  edit,
  link,
  reply,
  section,
  select,
  separator,
  text,
  LIMITS,
  type Accent,
  type ActionItem,
  type ContainerChild,
  type UiMessage,
  type UiRow,
} from "~/ui";

const SITE_URL = resolveSiteUrl(Bun.env);
const SHENRON_THUMBNAIL = {
  url: `${SITE_URL}/icon-512.png`,
  description: "Shenron — dragonballfr.com",
};

/** Pilot of the Components V2 kit (`~/ui`): interactive dashboard with sections, quick buttons, selects & links. */
export const HELP_MENU_NS = "help";
export const HELP_MENU_VERSION = 1;
const HELP_MENU_ID = customId(HELP_MENU_NS, HELP_MENU_VERSION, "category");
const HELP_DOC_MENU_ID = customId(HELP_MENU_NS, HELP_MENU_VERSION, "doc");
const HELP_BTN_HOME = customId(HELP_MENU_NS, HELP_MENU_VERSION, "btn", "home");
const helpCatBtnId = (key: string) => customId(HELP_MENU_NS, HELP_MENU_VERSION, "btn", "cat", key);
const helpDocBtnId = (id: string) => customId(HELP_MENU_NS, HELP_MENU_VERSION, "btn", "doc", id);

/** Menus of messages sent before the id was versioned (`help:category`) still work. */
export const HELP_MENU_PATTERN = /^help:(?:v1:)?category$/;
export const HELP_DOC_MENU_PATTERN = /^help:(?:v1:)?doc$/;
export const HELP_BUTTON_PATTERN = /^help:v1:btn:(?:home|cat:[a-z0-9-]+|doc:[a-z0-9-]+)$/;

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
  /** Thematic documentation guide associated with this category. */
  relatedGuide?: HelpDocId;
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
    relatedGuide: "levels",
    cmds: new Set(["profil", "top", "stats", "scan", "boosts", "race", "trophees"]),
  },
  {
    key: "eco",
    i18n: "economy",
    icon: "💰",
    accent: "economy",
    relatedGuide: "races-fusion",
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
    relatedGuide: "rpg-combat",
    cmds: new Set(["rpg", "tower", "gravity", "duel", "fusion-duel", "budokai"]),
  },
  {
    key: "events",
    i18n: "events",
    icon: "☄️",
    accent: "economy",
    relatedGuide: "events-gacha",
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
    relatedGuide: "wiki-pws",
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
    relatedGuide: "rpg-combat",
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
    relatedGuide: "voice-tickets",
    cmds: new Set(["voc", "ticket", "close", "poll", "remind", "notifs", "notif-tiktok", "report"]),
  },
  {
    key: "giveaway",
    i18n: "community",
    icon: "🎁",
    accent: "economy",
    relatedGuide: "events-gacha",
    cmds: new Set(["giveaway", "invitations", "inviteur"]),
  },
  {
    key: "mod",
    i18n: "moderation",
    icon: "🛡️",
    accent: "staff",
    relatedGuide: "staff-mod",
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
    relatedGuide: "staff-mod",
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

const HOME_PILLARS: ReadonlyArray<{
  key: "rpg" | "events" | "wiki" | "profil";
  style: "primary" | "secondary";
}> = [
  { key: "rpg", style: "primary" },
  { key: "events", style: "secondary" },
  { key: "wiki", style: "secondary" },
  { key: "profil", style: "secondary" },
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
  topRow?: UiRow,
): UiRow[] {
  const rows: UiRow[] = [];
  if (topRow) rows.push(topRow);
  rows.push(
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
  );
  return rows;
}

/** The interactive Components V2 dashboard: emblem thumbnail, spotlight, 1-click pillars & tips. */
export function buildHomeView(lang: BotLang, canSeeMod: boolean, totalCmds: number): UiMessage {
  const tipLines = [t(lang, "help.tipLine")];
  if (canSeeMod) tipLines.push(t(lang, "help.staffBadge"));

  const blocks: ContainerChild[] = [
    separator({ spacing: "small", divider: true }),
    section({
      lines: [t(lang, "help.whatsNewBanner")],
      button: button({
        id: helpDocBtnId("whats-new"),
        label: t(lang, "help.buttons.discover"),
        emoji: "✨",
        style: "success",
      }),
    }),
    separator({ spacing: "small", divider: true }),
    ...HOME_PILLARS.map((pillar) =>
      section({
        lines: [t(lang, `help.pillars.${pillar.key}` as BotMessageKey)],
        button: button({
          id: helpCatBtnId(pillar.key),
          label: t(lang, "help.buttons.open"),
          style: pillar.style,
        }),
      }),
    ),
    separator({ spacing: "small", divider: true }),
    text(tipLines),
  ];

  return {
    components: [
      card({
        accent: "brand",
        title: `🐉 ${t(lang, "help.title")}`,
        lines: [t(lang, "help.intro")],
        thumbnail: SHENRON_THUMBNAIL,
        blocks,
        footer: tn(lang, "help.active", totalCmds),
        actions: navigation(lang, canSeeMod, "home"),
      }),
    ],
  };
}

/** Text budget of the command list, leaving room for the title, primer and footer. */
const LIST_BUDGET = LIMITS.textTotal - 900;

/** One category: domain accent, emblem thumbnail, primer, sorted commands & quick-nav buttons. */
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
  const relatedGuide = cat.relatedGuide ? findDocGuide(cat.relatedGuide, canSeeMod) : undefined;

  const quickButtons: ActionItem[] = [
    button({
      id: HELP_BTN_HOME,
      label: t(lang, "help.buttons.home"),
      emoji: "🏠",
      style: "secondary",
    }),
    relatedGuide &&
      button({
        id: helpDocBtnId(relatedGuide.id),
        label: clip(t(lang, "help.buttons.guide"), 80),
        emoji: relatedGuide.icon,
        style: "primary",
      }),
  ];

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
        thumbnail: SHENRON_THUMBNAIL,
        footer: tn(lang, "help.active", commands.length),
        actions: navigation(lang, canSeeMod, cat.key, undefined, actions(...quickButtons)),
      }),
    ],
  };
}

/** One full thematic documentation guide with visual separators and book-style Prev/Home/Next buttons. */
export function buildDocView(lang: BotLang, guide: HelpDocGuide, canSeeMod: boolean): UiMessage {
  const visible = visibleDocGuides(canSeeMod);
  const idx = visible.findIndex((g) => g.id === guide.id);
  const prevGuide =
    visible.length > 1 ? visible[(idx - 1 + visible.length) % visible.length] : undefined;
  const nextGuide = visible.length > 1 ? visible[(idx + 1) % visible.length] : undefined;

  const pagerRow = actions(
    prevGuide &&
      button({
        id: helpDocBtnId(prevGuide.id),
        label: t(lang, "help.buttons.prevGuide"),
        emoji: "⬅️",
        style: "secondary",
      }),
    button({
      id: HELP_BTN_HOME,
      label: t(lang, "help.buttons.home"),
      emoji: "🏠",
      style: "primary",
    }),
    nextGuide &&
      nextGuide.id !== prevGuide?.id &&
      button({
        id: helpDocBtnId(nextGuide.id),
        label: t(lang, "help.buttons.nextGuide"),
        emoji: "➡️",
        style: "secondary",
      }),
  );

  return {
    components: [
      card({
        accent: guide.accent,
        title: `${guide.icon} ${guide.title[lang]}`,
        lines: [`*${guide.summary[lang]}*`],
        thumbnail: SHENRON_THUMBNAIL,
        blocks: [separator({ spacing: "small", divider: true }), text(guide.sections[lang])],
        footer: t(lang, "help.docFooter"),
        actions: navigation(lang, canSeeMod, "", guide.id, pagerRow),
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
          thumbnail: SHENRON_THUMBNAIL,
          footer: t(lang, "help.docFooter"),
          actions: navigation(
            lang,
            canSeeMod,
            "home",
            undefined,
            actions(
              button({
                id: HELP_BTN_HOME,
                label: t(lang, "help.buttons.home"),
                emoji: "🏠",
                style: "primary",
              }),
            ),
          ),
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

  const headerLines: string[] = [];
  if (doc) headerLines.push(`*${doc.summary}*`);

  const detailBlocks: ContainerChild[] = [
    separator({ spacing: "small", divider: true }),
    text([`**${t(lang, "help.commandUsageLabel")}**`, ...syntaxLines]),
  ];

  const relatedGuide = doc?.guideId ? findDocGuide(doc.guideId, canSeeMod) : undefined;
  if (doc) {
    const extra: string[] = [`**${t(lang, "help.commandMechanicsLabel")}**`, doc.mechanics];
    if (doc.examples.length > 0) {
      extra.push(
        "",
        `**${t(lang, "help.commandExamplesLabel")}**`,
        ...doc.examples.map((ex) => `• \`${ex}\``),
      );
    }
    if (doc.tip) {
      extra.push("", `**${t(lang, "help.commandTipLabel")} :** ${doc.tip}`);
    }
    if (relatedGuide) {
      extra.push("", t(lang, "help.commandRelatedGuide", { guide: relatedGuide.title[lang] }));
    }
    detailBlocks.push(separator({ spacing: "small", divider: true }), text(extra));
  }

  const quickButtons: ActionItem[] = [
    button({
      id: HELP_BTN_HOME,
      label: t(lang, "help.buttons.home"),
      emoji: "🏠",
      style: "secondary",
    }),
    cat &&
      (!cat.modOnly || canSeeMod) &&
      button({
        id: helpCatBtnId(cat.key),
        label: clip(`${t(lang, "help.buttons.category")} · ${categoryTitle(lang, cat)}`, 80),
        emoji: cat.icon,
        style: "secondary",
      }),
    relatedGuide &&
      button({
        id: helpDocBtnId(relatedGuide.id),
        label: clip(t(lang, "help.buttons.guide"), 80),
        emoji: relatedGuide.icon,
        style: "primary",
      }),
  ];

  return {
    components: [
      card({
        accent: cat?.accent ?? "brand",
        title: `${cat?.icon ?? "📖"} /${root}`,
        lines: headerLines,
        thumbnail: SHENRON_THUMBNAIL,
        blocks: detailBlocks,
        footer: t(lang, "help.docFooter"),
        actions: navigation(
          lang,
          canSeeMod,
          cat?.key ?? "",
          doc?.guideId,
          actions(...quickButtons),
        ),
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

  @ButtonComponent({ id: HELP_BUTTON_PATTERN })
  async onQuickButton(interaction: ButtonInteraction) {
    const lang = interactionLang(interaction);
    const canSeeMod = canSeeModeration(interaction);
    const onGuild = getGuildCommands(env.GUILD_ID);
    const parts = interaction.customId.split(":");
    const kind = parts[3];
    const target = parts[4];

    if (kind === "cat" && target) {
      const cat = visibleCategories(canSeeMod).find((c) => c.key === target);
      if (cat) {
        const matched = commandsOfCategory(cat, onGuild, staffOnlyRoots(), canSeeMod);
        await edit(
          interaction,
          buildCategoryView(lang, cat, matched, canSeeMod, interaction.locale),
        );
        return;
      }
    } else if (kind === "doc" && target) {
      const guide = findDocGuide(target, canSeeMod);
      if (guide) {
        await edit(interaction, buildDocView(lang, guide, canSeeMod));
        return;
      }
    }

    await edit(interaction, buildHomeView(lang, canSeeMod, onGuild.length));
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
