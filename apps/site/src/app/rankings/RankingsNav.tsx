"use client";

/**
 * The parts of the cached /rankings page that need translated strings as
 * props: the staff domain bar action and the anchor bar (its `aria-label`).
 * The server page stays static; these leaves read the reader's language.
 */
import { useTranslations } from "next-intl";
import { DomainBar } from "@/components/kit";
import { COMMUNITY_TOP_BOARDS } from "@/lib/community-tops";

export function RankingsDomainBar({ className }: { className?: string }) {
  const t = useTranslations("communaute.classements.page");
  return (
    <DomainBar
      domain="rankings"
      actions={[{ href: "/admin/contests", label: t("arbitrate") }]}
      className={className}
    />
  );
}

/** Page anchors: a scrolling bar on mobile, a sticky column from `xl`. */
export function RankingsAnchorNav({ focusClassName }: { focusClassName: string }) {
  const t = useTranslations("communaute.classements.page");
  const tb = useTranslations("communaute.classements.boards");
  const anchors = [
    { id: "guerriers", label: t("anchorWarriors") },
    { id: "noteurs", label: t("anchorRaters") },
    { id: "zeni", label: t("anchorZeni") },
    ...COMMUNITY_TOP_BOARDS.map((b) => ({ id: b.id, label: tb(`${b.id}.label`) })),
  ];
  return (
    <nav aria-label={t("anchorsLabel")} className="mb-10 xl:mb-0">
      <ul className="-mx-[var(--shell-pad,1.5rem)] flex gap-2 overflow-x-auto px-[var(--shell-pad,1.5rem)] pb-1 [scrollbar-width:none] xl:sticky xl:top-24 xl:mx-0 xl:flex-col xl:gap-1 xl:overflow-visible xl:px-0 [&::-webkit-scrollbar]:hidden">
        {anchors.map((a) => (
          <li key={a.id} className="shrink-0">
            <a
              href={`#${a.id}`}
              className={`inline-flex min-h-11 items-center rounded-full border border-white/15 px-4 text-sm text-white/75 transition-colors hover:border-white/40 hover:text-white xl:flex xl:rounded-lg xl:border-transparent xl:px-3 ${focusClassName}`}
            >
              {a.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
