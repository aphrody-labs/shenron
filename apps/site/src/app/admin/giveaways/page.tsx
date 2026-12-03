"use client";

import { LoadingText } from "@/components/LoadingText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Gift, RefreshCw, ExternalLink, FastForward, Users } from "lucide-react";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";

interface GiveawayRow {
  id: number;
  messageId: string;
  channelId: string;
  hostId: string;
  title: string;
  reward: string;
  description: string | null;
  winners: number;
  endsAt: string;
  ended: boolean;
  winnerIds: string | null;
  entries: number;
}

function parseWinnerIds(raw: string | null): string[] {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export default function GiveawaysPage() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"all" | "active" | "ended">("active");

  const giveaways = useQuery({
    queryKey: ["giveaways", filter],
    queryFn: () =>
      api.get<{ rows: GiveawayRow[]; total: number }>(
        filter === "all" ? "/giveaways" : `/giveaways?ended=${filter === "ended"}`,
      ),
  });

  const forceEnd = useMutation({
    mutationFn: (id: number) => api.post(`/giveaways/${id}/end`, {}),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["giveaways"] }),
  });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2">{t("giveaways.heading")}</h1>
        <p className="text-sm text-white/60 mb-1">{t("giveaways.intro")}</p>
        <p className="text-xs text-white/50 uppercase tracking-widest">
          {t.rich("giveaways.howTo", { strong: (c) => <strong>{c}</strong> })}
        </p>
      </header>

      <div className="dbz-panel p-4">
        <div className="flex items-center gap-2 flex-wrap">
          <Gift className="h-5 w-5 text-dbz-yellow" />
          <div className="flex gap-2">
            {(["active", "ended", "all"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`dbz-button !text-xs !py-1 !px-3 ${filter === f ? "" : "opacity-50 hover:opacity-80"}`}
              >
                {f === "active"
                  ? t("giveaways.active")
                  : f === "ended"
                    ? t("giveaways.ended")
                    : tCommon("filterAll")}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-white/50">
            {t("giveaways.count", { count: giveaways.data?.total ?? 0 })}
          </span>
          <button
            type="button"
            onClick={() => qc.invalidateQueries({ queryKey: ["giveaways"] })}
            className="dbz-button-ghost !py-1 !px-2"
            title={t("giveaways.refresh")}
          >
            <RefreshCw className="h-3 w-3" />
          </button>
        </div>
      </div>

      {giveaways.isLoading && (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-dbz-orange text-xl mb-2">
            <LoadingText />
          </p>
          <p className="text-sm text-white/50">{t("giveaways.loading")}</p>
        </div>
      )}

      {giveaways.isError && (
        <div className="dbz-panel p-6 text-center border-l-4 border-red-500">
          <p className="font-saiyan text-red-400 mb-2">{t("giveaways.loadError")}</p>
          <p className="text-sm text-white/50">{t("giveaways.loadErrorHint")}</p>
        </div>
      )}

      {!giveaways.isLoading && !giveaways.isError && giveaways.data?.rows.length === 0 && (
        <div className="dbz-panel p-8 text-center">
          <p className="font-saiyan text-dbz-yellow text-xl mb-2">{t("giveaways.emptyTitle")}</p>
          <p className="text-sm text-white/50">
            {filter === "active"
              ? t("giveaways.emptyActive")
              : filter === "ended"
                ? t("giveaways.emptyEnded")
                : t("giveaways.emptyAll")}
          </p>
        </div>
      )}

      {forceEnd.isError && (
        <div className="dbz-panel p-3 border-l-4 border-red-500">
          <p className="text-sm text-red-400">
            {t("giveaways.endError", {
              message:
                forceEnd.error instanceof Error
                  ? forceEnd.error.message
                  : t("giveaways.unknownError"),
            })}
          </p>
        </div>
      )}

      <div className="space-y-3">
        {giveaways.data?.rows.map((g) => {
          const winnerIds = parseWinnerIds(g.winnerIds);
          const endsDate = new Date(g.endsAt);
          const discordLink = `https://discord.com/channels/@me/${g.channelId}/${g.messageId}`;

          return (
            <div key={g.id} className="dbz-panel p-5">
              <div className="flex items-start gap-4">
                <Gift className="h-6 w-6 text-dbz-yellow shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  {/* Titre + état */}
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className="font-saiyan text-white text-lg truncate">{g.title}</span>
                    <span className="text-xs text-white/50 font-mono">#{g.id}</span>
                    {g.ended ? (
                      <span className="px-2 py-0.5 text-xs font-bold bg-white/5 text-white/50 border border-white/10 rounded uppercase">
                        {t("giveaways.statusEnded")}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-xs font-bold bg-green-500/20 text-green-300 border border-green-500/40 rounded uppercase">
                        {t("giveaways.active")}
                      </span>
                    )}
                  </div>

                  {/* Récompense */}
                  <p className="text-sm mb-1">
                    {t.rich("giveaways.reward", {
                      reward: g.reward,
                      muted: (c) => <span className="text-white/50">{c}</span>,
                      strong: (c) => <strong className="text-dbz-yellow">{c}</strong>,
                    })}
                  </p>

                  {/* Détails */}
                  <div className="flex flex-wrap gap-x-4 gap-y-0.5 text-xs text-white/50 mb-2">
                    <span>
                      <Users className="h-3 w-3 inline mr-0.5" />
                      {t("giveaways.participants", { count: g.entries ?? 0 })}
                    </span>
                    <span>{t("giveaways.winnersDrawn", { count: g.winners })}</span>
                    <span>
                      {t.rich(g.ended ? "giveaways.closedAt" : "giveaways.endsAt", {
                        date: endsDate.toLocaleDateString("fr-FR", {
                          day: "numeric",
                          month: "long",
                          year: "numeric",
                        }),
                        hour: endsDate.toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        }),
                        when: (c) => <time dateTime={g.endsAt}>{c}</time>,
                      })}
                    </span>
                  </div>

                  {/* Description */}
                  {g.description && (
                    <p className="text-sm text-white/50 whitespace-pre-wrap line-clamp-2 mb-2">
                      {g.description}
                    </p>
                  )}

                  {/* Gagnants */}
                  {g.ended && winnerIds.length > 0 && (
                    <div className="mt-2 p-2 rounded border border-dbz-yellow/20 bg-dbz-yellow/5">
                      <p className="text-xs text-white/50 uppercase tracking-widest mb-1">
                        {t("giveaways.winners", { count: winnerIds.length })}
                      </p>
                      <div className="flex flex-wrap gap-1">
                        {winnerIds.map((id) => (
                          <span
                            key={id}
                            className="px-2 py-0.5 text-xs font-mono bg-dbz-yellow/10 text-dbz-yellow border border-dbz-yellow/30 rounded"
                            title={t("discordId", { id })}
                          >
                            {id}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  {g.ended && winnerIds.length === 0 && g.winnerIds !== null && (
                    <p className="text-sm text-white/50 mt-2">{t("giveaways.noWinner")}</p>
                  )}
                </div>

                {/* Actions */}
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <a
                    href={discordLink}
                    target="_blank"
                    rel="noreferrer"
                    className="dbz-button-ghost !py-1 !px-2 flex items-center gap-1 !text-xs"
                    title={t("giveaways.viewOnDiscord")}
                  >
                    <ExternalLink className="h-3 w-3" />
                    Discord
                  </a>
                  {!g.ended && (
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(t("giveaways.confirmEnd", { title: g.title })))
                          forceEnd.mutate(g.id);
                      }}
                      disabled={forceEnd.isPending}
                      className="dbz-button !py-1 !px-2 !text-xs flex items-center gap-1 bg-dbz-orange/80 hover:bg-dbz-orange disabled:opacity-40"
                      title={t("giveaways.endTitle")}
                    >
                      <FastForward className="h-3 w-3" />
                      {t("giveaways.end")}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
