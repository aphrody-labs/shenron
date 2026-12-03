"use client";

import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { ClientGatedWrap } from "@/components/GatedClientLink";
import type { AccessSnapshot } from "@aphrody/shenron-config/wiki-launch";

export interface RaceMemberItem {
  id: number;
  slug: string;
  name: string;
  imageUrl: string;
}

const INITIAL_LIMIT = 24;

export function RaceMembersGrid({
  members,
  access,
}: {
  members: RaceMemberItem[];
  access?: AccessSnapshot | null;
}) {
  const t = useTranslations("wiki.races");
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const filtered = useMemo(() => {
    const q = query
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
    if (!q) return members;
    return members.filter((m) =>
      m.name
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .includes(q),
    );
  }, [members, query]);

  const visible = query || showAll ? filtered : filtered.slice(0, INITIAL_LIMIT);
  const hasMore = !query && !showAll && filtered.length > INITIAL_LIMIT;

  return (
    <section className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-6 flex-1">
          <h2 className="font-saiyan text-2xl sm:text-4xl text-white uppercase tracking-widest">
            {t("knownMembers", { count: members.length })}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-white/20 to-transparent hidden sm:block" />
        </div>

        {members.length > 12 && (
          <label className="relative block w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("filterMembers")}
              className="w-full rounded-xl border border-white/10 bg-zinc-950/70 py-2 pl-9 pr-3 text-xs text-white placeholder:text-white/40 focus:border-dbz-orange/70 focus:outline-none"
            />
          </label>
        )}
      </div>

      {visible.length === 0 ? (
        <p className="text-sm text-white/60">{t("noMemberMatch", { query })}</p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-6">
          {visible.map((char, idx) => (
            <ClientGatedWrap
              access={access}
              key={char.id}
              href={`/wiki/characters/${char.slug || char.id}`}
              className="group dbz-panel min-h-11 overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:border-dbz-orange focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange motion-reduce:transition-none motion-reduce:hover:scale-100"
              style={{ animationDelay: `${Math.min(0.1 + idx * 0.02, 0.4)}s` }}
            >
              <div className="relative aspect-[3/4] bg-dbz-bg overflow-hidden">
                <div className="absolute inset-0 halftone opacity-10 z-10 pointer-events-none" />
                <img
                  src={char.imageUrl}
                  alt={char.name}
                  width={320}
                  height={420}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover object-top opacity-100 transition-transform duration-700 group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent z-20" />
                <div className="absolute inset-x-0 bottom-0 p-4 z-30">
                  <p className="font-display font-bold text-sm text-white group-hover:text-dbz-orange transition-colors">
                    {char.name}
                  </p>
                </div>
              </div>
            </ClientGatedWrap>
          ))}
        </div>
      )}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setShowAll(true)}
            className="rounded-xl border border-dbz-orange/40 bg-dbz-orange/10 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-dbz-orange transition-colors hover:bg-dbz-orange/20"
          >
            {t("showAllMembers", { count: filtered.length })}
          </button>
        </div>
      )}
    </section>
  );
}
