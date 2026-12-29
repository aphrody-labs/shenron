// SPDX-License-Identifier: Apache-2.0
"use client";

import { useCallback, useEffect, useState } from "react";
import { Flame, Radio, RefreshCw, Skull, Sparkles, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import type { BrServerRoomSnapshot } from "@/lib/ryoki-arena/types";

interface BattleRoyaleLobbyModalProps {
  onJoinServer: (room: BrServerRoomSnapshot) => void;
  onBack: () => void;
}

export function BattleRoyaleLobbyModal({ onJoinServer, onBack }: BattleRoyaleLobbyModalProps) {
  const t = useTranslations("ryokiArena");
  const [servers, setServers] = useState<BrServerRoomSnapshot[]>([]);
  const [loading, setLoading] = useState(true);

  const loadServers = useCallback(async () => {
    try {
      const res = await fetch("/api/ryoki-arena/br-servers", { cache: "no-store" });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        servers?: BrServerRoomSnapshot[];
      };
      if (data.ok && Array.isArray(data.servers)) {
        setServers(data.servers);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadServers();
    const id = window.setInterval(() => {
      void loadServers();
    }, 8000);
    return () => window.clearInterval(id);
  }, [loadServers]);

  return (
    <div className="ra-gold-frame rounded-xl p-4 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="ra-gold-text flex items-center gap-2 text-xl font-black uppercase sm:text-2xl">
            <Radio className="h-6 w-6 text-emerald-400" />
            {t("brLobbyTitle")}
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">{t("brLobbySub")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              void loadServers();
            }}
            className="inline-flex items-center gap-1 rounded-full border border-sky-400/60 bg-slate-900 px-3 py-1 text-[11px] font-bold text-sky-200 hover:bg-slate-800"
          >
            <RefreshCw className="h-3.5 w-3.5" /> {t("brLobbyRefresh")}
          </button>
          <button
            type="button"
            onClick={() => {
              dragonPixelAudio.playSfx("ui_select", { volume: 0.4 });
              onBack();
            }}
            className="ra-btn-pill ra-btn-silver px-4 py-1.5 text-xs"
          >
            {t("back")}
          </button>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2 rounded-lg border border-amber-400/60 bg-gradient-to-r from-emerald-950/60 via-slate-950 to-rose-950/60 px-3.5 py-2 text-[11px] font-bold text-amber-200">
        <Sparkles className="h-4 w-4 shrink-0 text-amber-300" />
        <span>{t("brLobbyRewardsBanner")}</span>
      </div>

      {loading && servers.length === 0 ? (
        <div className="py-10 text-center text-xs text-slate-300">{t("loading")}</div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {servers.map((room) => (
            <div
              key={room.serverId}
              className="group flex flex-col justify-between overflow-hidden rounded-xl border-2 border-amber-400/60 bg-slate-950/95 shadow-lg transition hover:border-emerald-400"
            >
              <div>
                <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                  <img
                    src={room.bgAssetUrl}
                    alt={room.mapName}
                    className="ra-pixel-canvas h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/35 to-transparent" />
                  <div className="absolute top-2 left-2 flex items-center gap-1.5 rounded-full border border-emerald-400/70 bg-slate-950/85 px-2.5 py-0.5 text-[9px] font-black uppercase text-emerald-300">
                    <span className="ra-online-dot h-2 w-2 rounded-full bg-emerald-400" />
                    {t("brLobbyOnline")}
                  </div>
                  <div className="absolute top-2 right-2 flex items-center gap-1 rounded-full border border-sky-400/60 bg-slate-950/85 px-2 py-0.5 text-[10px] font-black text-sky-200">
                    <Users className="h-3 w-3" />
                    {t("brLobbyPlayers", { count: room.onlinePlayers, max: room.maxPlayers })}
                  </div>
                  <div className="absolute right-2.5 bottom-2 left-2.5">
                    <div className="text-[10px] font-bold uppercase text-amber-300">
                      {`${room.serverName} · ${room.region}`}
                    </div>
                    <div
                      className="text-base font-black uppercase"
                      style={{ color: room.accentColor }}
                    >
                      {room.mapName}
                    </div>
                  </div>
                </div>

                <div className="space-y-2 p-3">
                  <p className="text-[11px] text-slate-300">{room.subtitle}</p>
                  <div
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10px] font-black uppercase ${
                      room.bossActive
                        ? "border-rose-400 bg-rose-950/70 text-rose-200"
                        : "border-slate-700 bg-slate-900 text-amber-200"
                    }`}
                  >
                    {room.bossActive ? (
                      <>
                        <Skull className="h-3.5 w-3.5 text-rose-400" />
                        {t("brLobbyBossActive", { boss: room.activeBossName })}
                      </>
                    ) : (
                      <>
                        <Flame className="h-3.5 w-3.5 text-amber-300" />
                        {t("brLobbyBossNext", { sec: room.nextBossInSec })}
                      </>
                    )}
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {room.activeFighters.length > 0
                      ? room.activeFighters.join(" · ")
                      : t("brLobbyEmptyRoom")}
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-800 p-3 pt-2.5">
                <button
                  type="button"
                  onClick={() => {
                    dragonPixelAudio.playSfx("transform", { volume: 0.55 });
                    onJoinServer(room);
                  }}
                  className="ra-btn-pill ra-btn-green w-full py-2 text-xs"
                >
                  {t("brLobbyJoinBtn")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
