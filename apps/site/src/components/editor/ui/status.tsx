/* oxlint-disable jsx-a11y/prefer-tag-over-role -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

/**
 * Barre d'état : compteurs, temps de lecture, et surtout **l'état de
 * sauvegarde**. Un rédacteur doit pouvoir répondre d'un coup d'œil à « est-ce
 * que mon texte est en sécurité ? » — c'est la moitié du confort d'un
 * traitement de texte moderne.
 */
import { Check, CloudOff, Loader2, TriangleAlert } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { SaveStatus } from "../hooks/use-autosave";
import { cn } from "@aphrody/shenron-ui/lib/utils";

/** Vitesse de lecture retenue : 220 mots/minute (lecture d'écran en français). */
const WORDS_PER_MINUTE = 220;

export function StatusBar({
  words,
  characters,
  status,
  savedAt,
  warning,
  right,
}: {
  words: number;
  characters: number;
  status: SaveStatus;
  savedAt: Date | null;
  warning?: string | null;
  right?: React.ReactNode;
}) {
  const t = useTranslations("richEditor.status");
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-white/10 bg-dbz-card px-3 py-2 text-[11px]">
      <span className="tabular-nums text-white/50">
        {t("stats", {
          words,
          characters,
          minutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
        })}
      </span>
      <span className="flex items-center gap-3">
        {warning && (
          <span className="flex items-center gap-1.5 text-amber-300" role="status">
            <TriangleAlert className="size-3.5 shrink-0" />
            {warning}
          </span>
        )}
        <SaveIndicator status={status} savedAt={savedAt} />
        {right}
      </span>
    </div>
  );
}

function SaveIndicator({ status, savedAt }: { status: SaveStatus; savedAt: Date | null }) {
  const t = useTranslations("richEditor.status");
  const locale = useLocale();
  if (status === "idle") return null;
  const time = savedAt
    ? savedAt.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
    : null;

  const map: Record<
    Exclude<SaveStatus, "idle">,
    { icon: React.ReactNode; text: string; tone: string }
  > = {
    dirty: { icon: null, text: t("dirty"), tone: "text-white/45" },
    saving: {
      icon: <Loader2 className="size-3.5 animate-spin" />,
      text: t("saving"),
      tone: "text-white/60",
    },
    saved: {
      icon: <Check className="size-3.5" />,
      text: time ? t("savedAt", { time }) : t("saved"),
      tone: "text-emerald-400/80",
    },
    error: {
      icon: <CloudOff className="size-3.5" />,
      text: t("error"),
      tone: "text-amber-300",
    },
  };

  const item = map[status];
  return (
    <span className={cn("flex items-center gap-1.5", item.tone)} aria-live="polite">
      {item.icon}
      {item.text}
    </span>
  );
}

/** Bandeau de reprise d'un brouillon plus récent que le contenu chargé. */
export function RecoveryBanner({
  savedAt,
  origin,
  onRestore,
  onDismiss,
}: {
  savedAt: Date;
  origin: "local" | "serveur";
  onRestore: () => void;
  onDismiss: () => void;
}) {
  const t = useTranslations("richEditor.status");
  const locale = useLocale();
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-amber-400/25 bg-amber-400/10 px-4 py-2.5 text-[13px] text-amber-100">
      <TriangleAlert className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1">
        {t("recovery", {
          origin,
          date: savedAt.toLocaleString(locale, {
            day: "2-digit",
            month: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
          }),
        })}
      </span>
      <button
        type="button"
        onClick={onRestore}
        className="rounded-lg bg-amber-400 px-3 py-1.5 text-[12px] font-semibold text-black hover:bg-amber-300"
      >
        {t("restoreDraft")}
      </button>
      <button
        type="button"
        onClick={onDismiss}
        className="rounded-lg px-2 py-1.5 text-[12px] font-medium text-amber-100/70 hover:text-amber-50"
      >
        {t("dismiss")}
      </button>
    </div>
  );
}
