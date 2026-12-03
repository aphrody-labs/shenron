/* oxlint-disable react/set-state-in-effect -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

/**
 * Boîtes de dialogue du module d'édition — une par action qui demande une
 * saisie (lien, image, vidéo, badge Ki, bouton, couleur, tableau, recherche).
 *
 * Toutes partagent `EditorPanel` : popover centré sur grand écran, **feuille
 * glissante en bas d'écran sur mobile**, piège de focus, fermeture à Échap.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Columns2,
  ImagePlus,
  Loader2,
  Rows3,
  Trash2,
} from "lucide-react";

import {
  EditorPanel,
  PanelButton,
  PanelField,
  SegmentedControl,
  panelInputClass,
} from "./primitives";
import type { FigurePlacement, FigureSize } from "../nodes/blocks";
import { cn } from "@aphrody/shenron-ui/lib/utils";

/** Example values shown in the URL fields (addresses, not language). */
const URL_PLACEHOLDERS = {
  link: "https://dragonballfr.com/wiki/…",
  image: "https://…/image.webp",
  video: "https://www.youtube.com/watch?v=…",
  internalPath: "/wiki/sagas/…",
} as const;
/** Sample letter drawn on each highlight swatch to preview the highlighted text. */
const HIGHLIGHT_SAMPLE = "A";

/* -------------------------------------------------------------------------- */
/* Lien                                                                       */
/* -------------------------------------------------------------------------- */

export function LinkDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [href, setHref] = useState("");
  const [label, setLabel] = useState("");
  const [hadSelection, setHadSelection] = useState(false);

  useEffect(() => {
    if (!open) return;
    const current = (editor.getAttributes("link").href as string) ?? "";
    const { from, to } = editor.state.selection;
    const selected = from !== to;
    setHadSelection(selected);
    setHref(current);
    setLabel(selected ? editor.state.doc.textBetween(from, to, " ") : "");
  }, [editor, open]);

  const apply = () => {
    const url = href.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      onClose();
      return;
    }
    // Une saisie sans protocole vise le web public, pas une route locale.
    const normalized = /^(https?:|mailto:|\/|#)/i.test(url) ? url : `https://${url}`;
    if (!hadSelection && label.trim()) {
      editor
        .chain()
        .focus()
        .insertContent({
          type: "text",
          text: label.trim(),
          marks: [{ type: "link", attrs: { href: normalized } }],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange("link").setLink({ href: normalized }).run();
    }
    onClose();
  };

  return (
    <EditorPanel
      title={t("link.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          {editor.isActive("link") && (
            <PanelButton
              variant="danger"
              onClick={() => {
                editor.chain().focus().extendMarkRange("link").unsetLink().run();
                onClose();
              }}
            >
              {t("link.remove")}
            </PanelButton>
          )}
          <PanelButton onClick={onClose}>{tCommon("cancel")}</PanelButton>
          <PanelButton variant="primary" onClick={apply}>
            {t("link.apply")}
          </PanelButton>
        </>
      }
    >
      {!hadSelection && (
        <PanelField label={t("link.displayText")}>
          <input
            className={panelInputClass}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={t("link.displayTextPlaceholder")}
          />
        </PanelField>
      )}
      <PanelField label={t("link.address")} hint={t("link.addressHint")}>
        <input
          className={panelInputClass}
          value={href}
          onChange={(e) => setHref(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder={URL_PLACEHOLDERS.link}
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
        />
      </PanelField>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Image / figure                                                             */
/* -------------------------------------------------------------------------- */

const SIZES: FigureSize[] = ["sm", "md", "lg", "full"];
const PLACEMENTS: FigurePlacement[] = ["left", "center", "right"];

export function ImageDialog({
  editor,
  open,
  onClose,
  mode,
  upload,
  uploading,
  uploadError,
  allowLayout,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
  /** `figure` = image mise en page, `gallery` = grille, `banner` = bandeau titré. */
  mode: "figure" | "gallery" | "banner";
  upload: (files: File[]) => Promise<string[]>;
  uploading: boolean;
  uploadError: string | null;
  allowLayout: boolean;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [url, setUrl] = useState("");
  const [alt, setAlt] = useState("");
  const [size, setSize] = useState<FigureSize>("md");
  const [placement, setPlacement] = useState<FigurePlacement>("center");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setUrl("");
      setAlt("");
    }
  }, [open]);

  const insert = useCallback(
    (paths: string[]) => {
      const clean = paths.filter(Boolean);
      if (!clean.length) return;
      if (mode === "gallery") editor.chain().focus().insertGallery(clean).run();
      else if (mode === "banner") editor.chain().focus().insertBanner(clean[0]!).run();
      else
        for (const src of clean) {
          editor.chain().focus().insertFigure({ src, alt, placement, size }).run();
        }
      onClose();
    },
    [alt, editor, mode, onClose, placement, size],
  );

  const title = t(
    mode === "gallery"
      ? "image.titleGallery"
      : mode === "banner"
        ? "image.titleBanner"
        : "image.titleFigure",
  );

  return (
    <EditorPanel
      title={title}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton onClick={onClose}>{tCommon("cancel")}</PanelButton>
          <PanelButton
            variant="primary"
            disabled={!url.trim()}
            onClick={() => insert([url.trim()])}
          >
            {t("image.insertUrl")}
          </PanelButton>
        </>
      }
    >
      <button
        type="button"
        onClick={() => fileRef.current?.click()}
        disabled={uploading}
        className={cn(
          "mb-4 flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-white/15 px-4 py-8 text-center transition-colors",
          "hover:border-dbz-orange hover:bg-dbz-orange/5 disabled:opacity-50",
        )}
      >
        {uploading ? (
          <Loader2 className="size-6 animate-spin text-dbz-orange" />
        ) : (
          <ImagePlus className="size-6 text-white/50" />
        )}
        <span className="text-[14px] font-medium text-white">
          {uploading ? t("image.uploading") : t("image.pickFromDevice")}
        </span>
        <span className="text-[12px] text-white/45">{t("image.formats")}</span>
      </button>
      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        multiple={mode !== "banner"}
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = "";
          if (files.length) insert(await upload(files));
        }}
      />

      {uploadError && (
        <p role="alert" className="mb-3 text-[13px] text-red-400">
          {uploadError}
        </p>
      )}

      <PanelField label={t("image.urlLabel")}>
        <input
          className={panelInputClass}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder={URL_PLACEHOLDERS.image}
          inputMode="url"
        />
      </PanelField>

      {mode === "figure" && (
        <>
          <PanelField label={t("image.alt")} hint={t("image.altHint")}>
            <input
              className={panelInputClass}
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              placeholder={t("image.altPlaceholder")}
            />
          </PanelField>
          {allowLayout && (
            <>
              <PanelField label={t("image.size")}>
                <SegmentedControl
                  ariaLabel={t("image.sizeLabel")}
                  value={size}
                  options={SIZES.map((value) => ({ value, label: t(`image.sizes.${value}`) }))}
                  onChange={setSize}
                />
              </PanelField>
              <PanelField label={t("image.placement")}>
                <SegmentedControl
                  ariaLabel={t("image.placementLabel")}
                  value={placement}
                  options={PLACEMENTS.map((value) => ({
                    value,
                    label: t(`image.placements.${value}`),
                  }))}
                  onChange={setPlacement}
                />
              </PanelField>
            </>
          )}
        </>
      )}
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Vidéo                                                                      */
/* -------------------------------------------------------------------------- */

/** Normalise une URL YouTube (watch / short / youtu.be / live) vers l'embed sans cookie. */
function toEmbedUrl(url: string): string {
  const value = url.trim();
  const yt = value.match(
    /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([\w-]{11})/,
  );
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`;
  const dailymotion = value.match(/dailymotion\.com\/video\/([a-z0-9]+)/i);
  if (dailymotion) return `https://www.dailymotion.com/embed/video/${dailymotion[1]}`;
  return value;
}

export function EmbedDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (open) setUrl("");
  }, [open]);

  const apply = () => {
    const src = toEmbedUrl(url);
    if (!src) return;
    editor.chain().focus().insertEmbed(src).run();
    onClose();
  };

  return (
    <EditorPanel
      title={t("embed.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton onClick={onClose}>{tCommon("cancel")}</PanelButton>
          <PanelButton variant="primary" disabled={!url.trim()} onClick={apply}>
            {t("embed.insert")}
          </PanelButton>
        </>
      }
    >
      <PanelField label={t("embed.url")} hint={t("embed.urlHint")}>
        <input
          className={panelInputClass}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder={URL_PLACEHOLDERS.video}
          inputMode="url"
        />
      </PanelField>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Badge Ki & bouton                                                          */
/* -------------------------------------------------------------------------- */

export function KiDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [ctx, setCtx] = useState("");
  const [value, setValue] = useState("");
  useEffect(() => {
    if (open) {
      setCtx("");
      setValue("");
    }
  }, [open]);

  const apply = () => {
    if (!value.trim()) return;
    editor
      .chain()
      .focus()
      .insertKiBadge({ ctx: ctx.trim() || "Ki", value: value.trim() })
      .run();
    onClose();
  };

  return (
    <EditorPanel
      title={t("ki.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton onClick={onClose}>{tCommon("cancel")}</PanelButton>
          <PanelButton variant="primary" disabled={!value.trim()} onClick={apply}>
            {t("toolbar.insert")}
          </PanelButton>
        </>
      }
    >
      <PanelField label={t("ki.context")} hint={t("ki.contextHint")}>
        <input
          className={panelInputClass}
          value={ctx}
          onChange={(e) => setCtx(e.target.value)}
          placeholder={t("ki.contextPlaceholder")}
        />
      </PanelField>
      <PanelField label={t("ki.value")}>
        <input
          className={panelInputClass}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              apply();
            }
          }}
          placeholder="8 000"
        />
      </PanelField>
      <p className="text-[12px] text-white/45">{t("ki.help")}</p>
    </EditorPanel>
  );
}

export function ButtonDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [label, setLabel] = useState("");
  const [href, setHref] = useState("");
  useEffect(() => {
    if (open) {
      setLabel("");
      setHref("");
    }
  }, [open]);

  const apply = () => {
    editor
      .chain()
      .focus()
      .insertActionButton({ label: label.trim() || "Bouton", href: href.trim() || "#" })
      .run();
    onClose();
  };

  return (
    <EditorPanel
      title={t("button.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton onClick={onClose}>{tCommon("cancel")}</PanelButton>
          <PanelButton variant="primary" disabled={!label.trim()} onClick={apply}>
            {t("toolbar.insert")}
          </PanelButton>
        </>
      }
    >
      <PanelField label={t("button.label")}>
        <input
          className={panelInputClass}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder={t("button.labelPlaceholder")}
        />
      </PanelField>
      <PanelField label={t("button.destination")}>
        <input
          className={panelInputClass}
          value={href}
          onChange={(e) => setHref(e.target.value)}
          placeholder={URL_PLACEHOLDERS.internalPath}
          inputMode="url"
        />
      </PanelField>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Couleur                                                                    */
/* -------------------------------------------------------------------------- */

/* Or, orange, rouge et vert sont relevés sur la couverture de tankōbon
   (172cebb7^:docs/reference/couverture-analyse-visuelle.md) : ce sont les encres du support, pas
   des nuances choisies. Le rouge est la version éclaircie du rouge du titre —
   l'aplat exact (#de0b36) tombe à 3,97:1 sur le fond du site, et ceci colore
   du TEXTE. Le bleu de case n'entre pas dans cette liste pour la même raison :
   à 3,05:1, il n'est lisible qu'en aplat de décor. */
const PALETTE = [
  { value: "#fefd03", id: "gold" },
  { value: "#e78220", id: "orange" },
  { value: "#f10c3b", id: "red" },
  { value: "#4cc2ff", id: "blue" },
  { value: "#2e9b41", id: "green" },
  { value: "#a855f7", id: "violet" },
  { value: "#f472b6", id: "pink" },
  { value: "#ffffff", id: "white" },
  { value: "#9ca3af", id: "grey" },
] as const;

export function ColorDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const [custom, setCustom] = useState("#e78220");

  return (
    <EditorPanel
      title={t("color.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton
            onClick={() => {
              editor.chain().focus().unsetColor().unsetHighlight().run();
              onClose();
            }}
          >
            {t("color.reset")}
          </PanelButton>
          <PanelButton variant="primary" onClick={onClose}>
            {t("color.done")}
          </PanelButton>
        </>
      }
    >
      <PanelField label={t("color.textColor")}>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-9">
          {PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              title={t(`color.palette.${c.id}`)}
              aria-label={t("color.textSwatch", { color: t(`color.palette.${c.id}`) })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().setColor(c.value).run()}
              className="size-10 rounded-lg border border-white/15 transition-transform hover:scale-105 sm:size-9"
              style={{ backgroundColor: c.value }}
            />
          ))}
        </div>
      </PanelField>

      <PanelField label={t("color.highlight")}>
        <div className="grid grid-cols-5 gap-2 sm:grid-cols-9">
          {PALETTE.map((c) => (
            <button
              key={c.value}
              type="button"
              title={t(`color.palette.${c.id}`)}
              aria-label={t("color.highlightSwatch", { color: t(`color.palette.${c.id}`) })}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => editor.chain().focus().toggleHighlight({ color: c.value }).run()}
              className="grid size-10 place-items-center rounded-lg border border-white/15 text-[11px] font-bold text-black transition-transform hover:scale-105 sm:size-9"
              style={{ backgroundColor: c.value }}
            >
              {HIGHLIGHT_SAMPLE}
            </button>
          ))}
        </div>
      </PanelField>

      <PanelField label={t("color.custom")}>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            aria-label={t("color.customPicker")}
            className="h-11 w-16 cursor-pointer rounded-lg border border-white/15 bg-transparent p-1"
          />
          <PanelButton onClick={() => editor.chain().focus().setColor(custom).run()}>
            {t("color.applyToText")}
          </PanelButton>
          <PanelButton
            onClick={() => editor.chain().focus().toggleHighlight({ color: custom }).run()}
          >
            {t("color.highlightAction")}
          </PanelButton>
        </div>
      </PanelField>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Tableau                                                                    */
/* -------------------------------------------------------------------------- */

export function TableDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const actions: {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    run: () => void;
    danger?: boolean;
  }[] = [
    {
      label: t("table.rowAbove"),
      icon: ArrowUp,
      run: () => editor.chain().focus().addRowBefore().run(),
    },
    {
      label: t("table.rowBelow"),
      icon: ArrowDown,
      run: () => editor.chain().focus().addRowAfter().run(),
    },
    {
      label: t("table.columnLeft"),
      icon: ChevronLeft,
      run: () => editor.chain().focus().addColumnBefore().run(),
    },
    {
      label: t("table.columnRight"),
      icon: ChevronRight,
      run: () => editor.chain().focus().addColumnAfter().run(),
    },
    {
      label: t("table.mergeSplit"),
      icon: Columns2,
      run: () => editor.chain().focus().mergeOrSplit().run(),
    },
    {
      label: t("table.toggleHeader"),
      icon: Rows3,
      run: () => editor.chain().focus().toggleHeaderRow().run(),
    },
    {
      label: t("table.deleteRow"),
      icon: Trash2,
      run: () => editor.chain().focus().deleteRow().run(),
      danger: true,
    },
    {
      label: t("table.deleteColumn"),
      icon: Trash2,
      run: () => editor.chain().focus().deleteColumn().run(),
      danger: true,
    },
    {
      label: t("table.deleteTable"),
      icon: Trash2,
      run: () => {
        editor.chain().focus().deleteTable().run();
        onClose();
      },
      danger: true,
    },
  ];

  return (
    <EditorPanel title={t("table.title")} open={open} onClose={onClose}>
      <div className="grid grid-cols-2 gap-2">
        {actions.map((a) => (
          <button
            key={a.label}
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={a.run}
            className={cn(
              "flex h-12 items-center gap-2 rounded-lg border border-white/12 px-3 text-left text-[13px] font-medium transition-colors",
              a.danger
                ? "text-red-300 hover:border-red-400/40 hover:bg-red-500/10"
                : "text-white/80 hover:border-dbz-orange/50 hover:bg-white/5",
            )}
          >
            <a.icon className="size-4 shrink-0" />
            {a.label}
          </button>
        ))}
      </div>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Rechercher / remplacer                                                     */
/* -------------------------------------------------------------------------- */

type Match = { from: number; to: number };

/** Positions de toutes les occurrences dans le document (texte plat, insensible à la casse). */
function findMatches(editor: Editor, needle: string): Match[] {
  if (!needle) return [];
  const out: Match[] = [];
  const query = needle.toLowerCase();
  editor.state.doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return true;
    const hay = node.text.toLowerCase();
    let idx = hay.indexOf(query);
    while (idx !== -1) {
      out.push({ from: pos + idx, to: pos + idx + needle.length });
      idx = hay.indexOf(query, idx + Math.max(1, needle.length));
    }
    return true;
  });
  return out;
}

export function FindReplaceDialog({
  editor,
  open,
  onClose,
}: {
  editor: Editor;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("richEditor");
  const tCommon = useTranslations("common");
  const [needle, setNeedle] = useState("");
  const [replacement, setReplacement] = useState("");
  const [cursor, setCursor] = useState(0);

  const matches = useMemo(
    () => (open ? findMatches(editor, needle) : []),
    // La liste dépend du document : on la recalcule à chaque frappe de recherche.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [editor, needle, open, replacement],
  );

  const goTo = useCallback(
    (index: number) => {
      const m = matches[index];
      if (!m) return;
      setCursor(index);
      editor.chain().focus().setTextSelection({ from: m.from, to: m.to }).scrollIntoView().run();
    },
    [editor, matches],
  );

  const replaceOne = () => {
    const m = matches[cursor];
    if (!m) return;
    editor.chain().focus().insertContentAt({ from: m.from, to: m.to }, replacement).run();
  };

  const replaceAll = () => {
    if (!needle) return;
    // De la fin vers le début : remplacer en avançant décalerait les positions
    // suivantes de la longueur déjà changée.
    const chain = editor.chain().focus();
    for (const m of [...matches].toReversed()) {
      chain.insertContentAt({ from: m.from, to: m.to }, replacement);
    }
    chain.run();
  };

  return (
    <EditorPanel
      title={t("find.title")}
      open={open}
      onClose={onClose}
      footer={
        <>
          <PanelButton onClick={replaceOne} disabled={!matches.length}>
            {t("find.replace")}
          </PanelButton>
          <PanelButton variant="primary" onClick={replaceAll} disabled={!matches.length}>
            {t("find.replaceAll", { count: matches.length })}
          </PanelButton>
        </>
      }
    >
      <PanelField label={t("find.search")}>
        <input
          className={panelInputClass}
          value={needle}
          onChange={(e) => {
            setNeedle(e.target.value);
            setCursor(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              goTo(
                e.shiftKey ? Math.max(0, cursor - 1) : (cursor + 1) % Math.max(1, matches.length),
              );
            }
          }}
          placeholder={t("find.searchPlaceholder")}
        />
      </PanelField>
      <PanelField label={t("find.replaceWith")}>
        <input
          className={panelInputClass}
          value={replacement}
          onChange={(e) => setReplacement(e.target.value)}
          placeholder={t("find.replacePlaceholder")}
        />
      </PanelField>
      <div className="flex items-center justify-between gap-2 text-[13px] text-white/55">
        <span aria-live="polite">
          {needle
            ? matches.length
              ? t("find.position", {
                  current: Math.min(cursor + 1, matches.length),
                  total: matches.length,
                })
              : t("find.none")
            : " "}
        </span>
        <span className="flex gap-1">
          <PanelButton onClick={() => goTo(Math.max(0, cursor - 1))} disabled={!matches.length}>
            {tCommon("previous")}
          </PanelButton>
          <PanelButton
            onClick={() => goTo((cursor + 1) % Math.max(1, matches.length))}
            disabled={!matches.length}
          >
            {tCommon("next")}
          </PanelButton>
        </span>
      </div>
    </EditorPanel>
  );
}

/* -------------------------------------------------------------------------- */
/* Raccourcis clavier                                                         */
/* -------------------------------------------------------------------------- */

/** Named keys are translated (Maj / Shift); the others are printed as is. */
const SHIFT = { named: "keyShift" } as const;
const SPACE = { named: "keySpace" } as const;
type ShortcutKey = string | typeof SHIFT | typeof SPACE;

const SHORTCUTS: { id: string; keys: ShortcutKey[]; label: string }[] = [
  { id: "bold", keys: ["Ctrl", "B"], label: "richEditor.shortcuts.bold" },
  { id: "italic", keys: ["Ctrl", "I"], label: "richEditor.shortcuts.italic" },
  { id: "underline", keys: ["Ctrl", "U"], label: "richEditor.shortcuts.underline" },
  { id: "strike", keys: ["Ctrl", SHIFT, "S"], label: "richEditor.shortcuts.strike" },
  { id: "code", keys: ["Ctrl", "E"], label: "richEditor.shortcuts.inlineCode" },
  { id: "link", keys: ["Ctrl", "K"], label: "richEditor.shortcuts.link" },
  { id: "heading", keys: ["Ctrl", "Alt", "2/3/4"], label: "richEditor.shortcuts.heading" },
  { id: "lists", keys: ["Ctrl", SHIFT, "7/8"], label: "richEditor.shortcuts.lists" },
  { id: "undo", keys: ["Ctrl", "Z"], label: "richEditor.shortcuts.undo" },
  { id: "redo", keys: ["Ctrl", SHIFT, "Z"], label: "richEditor.shortcuts.redo" },
  { id: "save", keys: ["Ctrl", "S"], label: "common.save" },
  { id: "find", keys: ["Ctrl", "F"], label: "richEditor.shortcuts.find" },
  { id: "shortcuts", keys: ["Ctrl", "/"], label: "richEditor.shortcuts.thisList" },
  { id: "slash", keys: ["/"], label: "richEditor.shortcuts.slashMenu" },
  { id: "mdHeading", keys: ["#", SPACE], label: "richEditor.shortcuts.markdownHeading" },
  { id: "mdBullet", keys: ["-", SPACE], label: "richEditor.shortcuts.bulletList" },
  { id: "mdQuote", keys: [">", SPACE], label: "richEditor.shortcuts.quote" },
  { id: "mdCode", keys: ["```", SPACE], label: "richEditor.shortcuts.codeBlock" },
];

export function ShortcutsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useTranslations();
  return (
    <EditorPanel title={t("richEditor.shortcuts.title")} open={open} onClose={onClose} wide>
      <dl className="grid grid-cols-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        {SHORTCUTS.map((s) => (
          <div
            key={s.id}
            className="flex items-center justify-between gap-3 border-b border-white/5 py-2"
          >
            <dt className="text-[13px] text-white/70">{t(s.label)}</dt>
            <dd className="shrink-0 rounded-md border border-white/12 bg-black/40 px-2 py-1 font-mono text-[11px] text-white/80">
              {s.keys
                .map((k) => (typeof k === "string" ? k : t(`richEditor.shortcuts.${k.named}`)))
                .join(" + ")}
            </dd>
          </div>
        ))}
      </dl>
    </EditorPanel>
  );
}
