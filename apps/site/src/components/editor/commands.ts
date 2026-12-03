/**
 * Catalogue **unique** des actions d'édition.
 *
 * Barre d'outils, menu « / », feuille d'insertion mobile et palette de commandes
 * lisent tous cette liste : une action ajoutée ici apparaît partout, avec le même
 * libellé, la même icône et le même raccourci. C'est ce qui évite la dérive
 * historique entre les quatre éditeurs du site (chacun avec ses propres boutons).
 */
import type { Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Baseline,
  Bold,
  Code,
  Code2,
  Columns2,
  Columns3,
  Eye,
  FileCode2,
  Gauge,
  Heading2,
  Heading3,
  Heading4,
  Highlighter,
  ImagePlus,
  Images,
  Info,
  Italic,
  Keyboard,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  ListTree,
  Maximize2,
  Minus,
  MonitorPlay,
  MousePointerClick,
  Palette,
  PanelTop,
  Pilcrow,
  Quote,
  Redo2,
  RemoveFormatting,
  Search,
  SeparatorHorizontal,
  Strikethrough,
  Subscript as SubIcon,
  Superscript as SupIcon,
  Table as TableIcon,
  Trash2,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";

import { EDITOR_PRESETS, type PresetName } from "./schema";
import type { CalloutKind } from "./nodes/blocks";

/** Group ids; the labels live in `richEditor.groups.<group>`. */
export type ActionGroup =
  | "history"
  | "structure"
  | "format"
  | "color"
  | "alignment"
  | "lists"
  | "media"
  | "layout"
  | "universe"
  | "tools";

/** Boîtes de dialogue pilotées par l'éditeur (ouvertes par les actions). */
export type EditorDialogs = {
  link: () => void;
  image: () => void;
  gallery: () => void;
  banner: () => void;
  embed: () => void;
  ki: () => void;
  button: () => void;
  color: () => void;
  table: () => void;
  find: () => void;
  shortcuts: () => void;
  fullscreen: () => void;
  source: () => void;
  preview: () => void;
};

export type ActionCtx = { editor: Editor; ui: EditorDialogs };

/** Translator scoped to the `richEditor` namespace. */
export type EditorTranslate = (key: string) => string;

/**
 * Action as declared here: ids only. The label lives in `richEditor.actions.<id>`,
 * the optional hint in `richEditor.actionHints.<hint>`; `actionsFor` resolves them.
 */
type ActionDef = Omit<EditorAction, "label" | "hint" | "groupLabel" | "run"> & {
  /** Key of the short phrase shown in the insert menu. */
  hint?: string;
  run: (ctx: ActionCtx, t: EditorTranslate) => void;
};

export type EditorAction = {
  id: string;
  label: string;
  /** Phrase courte affichée dans le menu d'insertion. */
  hint?: string;
  groupLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: ActionGroup;
  /** Mots-clés supplémentaires pour la recherche du menu « / ». */
  keywords?: string[];
  /** Raccourci affiché (à titre indicatif : Tiptap gère les siens). */
  shortcut?: string;
  /** Capacité du preset requise pour proposer l'action. */
  requires?: "typography" | "media" | "layout" | "tables" | "code" | "universe" | "headings";
  /** Présente dans le menu d'insertion (« / » et feuille mobile). */
  insert?: boolean;
  /** Épinglée dans la barre compacte mobile. */
  essential?: boolean;
  run: (ctx: ActionCtx) => void;
  isActive?: (editor: Editor) => boolean;
  isDisabled?: (editor: Editor) => boolean;
};

const CALLOUTS: { kind: CalloutKind; id: string }[] = [
  { kind: "info", id: "calloutInfo" },
  { kind: "success", id: "calloutSuccess" },
  { kind: "warn", id: "calloutWarn" },
  { kind: "danger", id: "calloutDanger" },
  { kind: "neutral", id: "calloutNeutral" },
];

/** Toutes les actions connues, dans l'ordre d'affichage de la barre d'outils. */
const ALL_ACTIONS: ActionDef[] = [
  /* ---- Historique ------------------------------------------------------- */
  {
    id: "undo",
    icon: Undo2,
    group: "history",
    shortcut: "Ctrl+Z",
    run: ({ editor }) => editor.chain().focus().undo().run(),
    isDisabled: (e) => !e.can().undo(),
  },
  {
    id: "redo",
    icon: Redo2,
    group: "history",
    shortcut: "Ctrl+Shift+Z",
    run: ({ editor }) => editor.chain().focus().redo().run(),
    isDisabled: (e) => !e.can().redo(),
  },

  /* ---- Structure -------------------------------------------------------- */
  {
    id: "paragraph",
    icon: Pilcrow,
    group: "structure",
    hint: "paragraph",
    insert: true,
    run: ({ editor }) => editor.chain().focus().setParagraph().run(),
    isActive: (e) => e.isActive("paragraph"),
  },
  {
    id: "h2",
    icon: Heading2,
    group: "structure",
    requires: "headings",
    shortcut: "Ctrl+Alt+2",
    hint: "h2",
    insert: true,
    essential: true,
    run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    isActive: (e) => e.isActive("heading", { level: 2 }),
  },
  {
    id: "h3",
    icon: Heading3,
    group: "structure",
    requires: "headings",
    shortcut: "Ctrl+Alt+3",
    insert: true,
    run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    isActive: (e) => e.isActive("heading", { level: 3 }),
  },
  {
    id: "h4",
    icon: Heading4,
    group: "structure",
    requires: "headings",
    shortcut: "Ctrl+Alt+4",
    insert: true,
    run: ({ editor }) => editor.chain().focus().toggleHeading({ level: 4 }).run(),
    isActive: (e) => e.isActive("heading", { level: 4 }),
  },

  /* ---- Mise en forme ---------------------------------------------------- */
  {
    id: "bold",
    icon: Bold,
    group: "format",
    shortcut: "Ctrl+B",
    essential: true,
    run: ({ editor }) => editor.chain().focus().toggleBold().run(),
    isActive: (e) => e.isActive("bold"),
  },
  {
    id: "italic",
    icon: Italic,
    group: "format",
    shortcut: "Ctrl+I",
    essential: true,
    run: ({ editor }) => editor.chain().focus().toggleItalic().run(),
    isActive: (e) => e.isActive("italic"),
  },
  {
    id: "underline",
    icon: UnderlineIcon,
    group: "format",
    shortcut: "Ctrl+U",
    run: ({ editor }) => editor.chain().focus().toggleUnderline().run(),
    isActive: (e) => e.isActive("underline"),
  },
  {
    id: "strike",
    icon: Strikethrough,
    group: "format",
    shortcut: "Ctrl+Shift+S",
    run: ({ editor }) => editor.chain().focus().toggleStrike().run(),
    isActive: (e) => e.isActive("strike"),
  },
  {
    id: "highlight",
    icon: Highlighter,
    group: "format",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().toggleHighlight().run(),
    isActive: (e) => e.isActive("highlight"),
  },
  {
    id: "subscript",
    icon: SubIcon,
    group: "format",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().toggleSubscript().run(),
    isActive: (e) => e.isActive("subscript"),
  },
  {
    id: "superscript",
    icon: SupIcon,
    group: "format",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().toggleSuperscript().run(),
    isActive: (e) => e.isActive("superscript"),
  },
  {
    id: "code",
    icon: Code,
    group: "format",
    requires: "code",
    shortcut: "Ctrl+E",
    run: ({ editor }) => editor.chain().focus().toggleCode().run(),
    isActive: (e) => e.isActive("code"),
  },
  {
    id: "clearFormat",
    icon: RemoveFormatting,
    group: "format",
    run: ({ editor }) => editor.chain().focus().unsetAllMarks().clearNodes().run(),
  },

  /* ---- Couleur ---------------------------------------------------------- */
  {
    id: "color",
    icon: Palette,
    group: "color",
    requires: "typography",
    run: ({ ui }) => ui.color(),
    isActive: (e) => e.isActive("textStyle"),
  },

  /* ---- Alignement ------------------------------------------------------- */
  {
    id: "alignLeft",
    icon: AlignLeft,
    group: "alignment",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().setTextAlign("left").run(),
    isActive: (e) => e.isActive({ textAlign: "left" }),
  },
  {
    id: "alignCenter",
    icon: AlignCenter,
    group: "alignment",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().setTextAlign("center").run(),
    isActive: (e) => e.isActive({ textAlign: "center" }),
  },
  {
    id: "alignRight",
    icon: AlignRight,
    group: "alignment",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().setTextAlign("right").run(),
    isActive: (e) => e.isActive({ textAlign: "right" }),
  },
  {
    id: "alignJustify",
    icon: AlignJustify,
    group: "alignment",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().setTextAlign("justify").run(),
    isActive: (e) => e.isActive({ textAlign: "justify" }),
  },

  /* ---- Listes & blocs --------------------------------------------------- */
  {
    id: "bulletList",
    icon: List,
    group: "lists",
    shortcut: "Ctrl+Shift+8",
    insert: true,
    essential: true,
    run: ({ editor }) => editor.chain().focus().toggleBulletList().run(),
    isActive: (e) => e.isActive("bulletList"),
  },
  {
    id: "orderedList",
    icon: ListOrdered,
    group: "lists",
    shortcut: "Ctrl+Shift+7",
    insert: true,
    run: ({ editor }) => editor.chain().focus().toggleOrderedList().run(),
    isActive: (e) => e.isActive("orderedList"),
  },
  {
    id: "blockquote",
    icon: Quote,
    group: "lists",
    insert: true,
    run: ({ editor }) => editor.chain().focus().toggleBlockquote().run(),
    isActive: (e) => e.isActive("blockquote"),
  },
  {
    id: "codeBlock",
    icon: Code2,
    group: "lists",
    requires: "code",
    insert: true,
    run: ({ editor }) => editor.chain().focus().toggleCodeBlock().run(),
    isActive: (e) => e.isActive("codeBlock"),
  },
  {
    id: "hr",
    icon: Minus,
    group: "lists",
    insert: true,
    hint: "hr",
    run: ({ editor }) => editor.chain().focus().setHorizontalRule().run(),
  },

  /* ---- Liens & médias --------------------------------------------------- */
  {
    id: "link",
    icon: Link2,
    group: "media",
    shortcut: "Ctrl+K",
    essential: true,
    run: ({ ui }) => ui.link(),
    isActive: (e) => e.isActive("link"),
  },
  {
    id: "unlink",
    icon: Link2Off,
    group: "media",
    run: ({ editor }) => editor.chain().focus().extendMarkRange("link").unsetLink().run(),
    isDisabled: (e) => !e.isActive("link"),
  },
  {
    id: "image",
    icon: ImagePlus,
    group: "media",
    requires: "media",
    hint: "image",
    insert: true,
    essential: true,
    run: ({ ui }) => ui.image(),
  },
  {
    id: "gallery",
    icon: Images,
    group: "media",
    requires: "media",
    hint: "gallery",
    insert: true,
    run: ({ ui }) => ui.gallery(),
  },
  {
    id: "banner",
    icon: PanelTop,
    group: "media",
    requires: "media",
    hint: "banner",
    insert: true,
    run: ({ ui }) => ui.banner(),
  },
  {
    id: "embed",
    icon: MonitorPlay,
    group: "media",
    requires: "media",
    hint: "embed",
    insert: true,
    run: ({ ui }) => ui.embed(),
  },
  {
    id: "table",
    icon: TableIcon,
    group: "media",
    requires: "tables",
    hint: "table",
    insert: true,
    run: ({ editor, ui }) => {
      if (editor.isActive("table")) ui.table();
      else editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
    },
    isActive: (e) => e.isActive("table"),
  },
  {
    id: "tableDelete",
    icon: Trash2,
    group: "media",
    requires: "tables",
    run: ({ editor }) => editor.chain().focus().deleteTable().run(),
    isDisabled: (e) => !e.isActive("table"),
  },

  /* ---- Mise en page ----------------------------------------------------- */
  ...CALLOUTS.map<ActionDef>(({ kind, id }) => ({
    id,
    icon: Info,
    group: "layout",
    requires: "layout",
    insert: true,
    hint: "callout",
    keywords: ["encadré", "callout", "alerte", kind],
    run: ({ editor }) => editor.chain().focus().toggleCallout(kind).run(),
    isActive: (e) => e.isActive("callout", { kind }),
  })),
  {
    id: "columns2",
    icon: Columns2,
    group: "layout",
    requires: "layout",
    insert: true,
    run: ({ editor }) => editor.chain().focus().insertColumns(2).run(),
  },
  {
    id: "columns3",
    icon: Columns3,
    group: "layout",
    requires: "layout",
    insert: true,
    run: ({ editor }) => editor.chain().focus().insertColumns(3).run(),
  },
  {
    id: "details",
    icon: ListTree,
    group: "layout",
    requires: "layout",
    insert: true,
    hint: "details",
    keywords: ["accordéon", "details", "catégorie", "spoiler"],
    run: ({ editor }, t) => editor.chain().focus().insertDetailsSection(t("newSectionTitle")).run(),
  },
  {
    id: "spacer",
    icon: SeparatorHorizontal,
    group: "layout",
    requires: "layout",
    insert: true,
    hint: "spacer",
    run: ({ editor }) => editor.chain().focus().insertSpacer(48).run(),
  },

  /* ---- Univers ---------------------------------------------------------- */
  {
    id: "ki",
    icon: Gauge,
    group: "universe",
    requires: "universe",
    insert: true,
    hint: "ki",
    keywords: ["ki", "puissance", "power level"],
    run: ({ ui }) => ui.ki(),
  },
  {
    id: "actionButton",
    icon: MousePointerClick,
    group: "universe",
    requires: "universe",
    insert: true,
    hint: "actionButton",
    run: ({ ui }) => ui.button(),
  },

  /* ---- Outils ----------------------------------------------------------- */
  {
    id: "find",
    icon: Search,
    group: "tools",
    shortcut: "Ctrl+F",
    run: ({ ui }) => ui.find(),
  },
  {
    id: "source",
    icon: FileCode2,
    group: "tools",
    run: ({ ui }) => ui.source(),
  },
  {
    id: "preview",
    icon: Eye,
    group: "tools",
    run: ({ ui }) => ui.preview(),
  },
  {
    id: "fullscreen",
    icon: Maximize2,
    group: "tools",
    shortcut: "F11",
    run: ({ ui }) => ui.fullscreen(),
  },
  {
    id: "shortcuts",
    icon: Keyboard,
    group: "tools",
    shortcut: "Ctrl+/",
    run: ({ ui }) => ui.shortcuts(),
  },
  {
    id: "textStyleReset",
    icon: Baseline,
    group: "color",
    requires: "typography",
    run: ({ editor }) => editor.chain().focus().unsetColor().unsetHighlight().run(),
  },
];

/**
 * Actions available for a preset, with their labels resolved by `t`
 * (`useTranslations("richEditor")`).
 */
export function actionsFor(preset: PresetName, t: EditorTranslate): EditorAction[] {
  const p = EDITOR_PRESETS[preset];
  const available = ALL_ACTIONS.filter((a) => {
    switch (a.requires) {
      case "headings":
        return p.headings.length > 0;
      case "typography":
        return p.typography;
      case "media":
        return p.media;
      case "layout":
        return p.layout;
      case "tables":
        return p.tables;
      case "code":
        return p.code;
      case "universe":
        return p.universe;
      default:
        return true;
    }
  });
  return available.map(({ hint, run, ...def }) => ({
    ...def,
    label: t(`actions.${def.id}`),
    hint: hint ? t(`actionHints.${hint}`) : undefined,
    groupLabel: t(`groups.${def.group}`),
    // Declared with the `Shift` token; shown with the reader's key name.
    shortcut: def.shortcut?.replace("Shift", t("shortcuts.keyShift")),
    run: (ctx) => run(ctx, t),
  }));
}

/** Sous-ensemble proposé dans le menu « / » et la feuille d'insertion mobile. */
export function insertActionsFor(preset: PresetName, t: EditorTranslate): EditorAction[] {
  return actionsFor(preset, t).filter((a) => a.insert);
}

/** Recherche floue simple (libellé + mots-clés + groupe). */
export function matchAction(action: EditorAction, query: string): boolean {
  const q = query
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (!q) return true;
  const hay = [action.label, action.hint ?? "", action.groupLabel, ...(action.keywords ?? [])]
    .join(" ")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  return q.split(/\s+/).every((token) => hay.includes(token));
}
