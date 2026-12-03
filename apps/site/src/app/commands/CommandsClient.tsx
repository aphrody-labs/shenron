"use client";

/**
 * The parts of /commands that need translated strings as props or rich text.
 * The page HTML is shared-cached for anonymous visitors (proxy
 * `STATIC_PUBLIC_PATHS`), so the server renders the reference language and
 * these leaves switch to the reader's language at hydration.
 */
import type { ReactNode } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

/** Rich-text tags of the empty-state messages. */
const personaName = (chunks: ReactNode) => (
  <span className="font-display font-bold text-white">{chunks}</span>
);
const allCommandsLink = (chunks: ReactNode) => (
  <Link href="/commands" className="text-dbz-orange underline-offset-2 hover:underline">
    {chunks}
  </Link>
);

export function CommandSearch({ persona, query }: { persona?: string; query: string }) {
  const t = useTranslations("commands");
  return (
    <form className="mb-8 max-w-md mx-auto">
      {persona && <input type="hidden" name="persona" value={persona} />}
      <input
        name="q"
        defaultValue={query}
        aria-label={t("searchLabel")}
        placeholder={t("searchPlaceholder")}
        className="w-full p-3 bg-dbz-bg border-2 border-dbz-border focus:border-dbz-orange outline-none text-white"
      />
    </form>
  );
}

/** Empty state: a persona without commands, or a search without results. */
export function CommandsEmpty({ personaLabel }: { personaLabel: string | null }) {
  const t = useTranslations("commands");
  return personaLabel !== null
    ? t.rich("emptyPersona", { persona: personaLabel, name: personaName, link: allCommandsLink })
    : t.rich("emptySearch", { link: allCommandsLink });
}
