"use client";

import { LoadingText } from "@/components/LoadingText";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { UserSelect } from "@/components/admin/UserSelect";
import { RoleSelect } from "@/components/admin/RoleSelect";
import {
  Alerte,
  Cadeau,
  Chargement,
  CocheCercle,
  Crayon,
  Croix,
  Envoyer,
  Groupe,
  Historique,
  Piece,
  Rafraichir,
  Tendance,
  Trophee,
} from "@aphrody/shenron-ui/icones";
import { useState } from "react";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { useBotFormat } from "@/components/admin/bot/useBotFormat";
import { formatZeni } from "@aphrody/shenron-config/zeni";

interface EconomyStats {
  totalUsers?: number;
  totalZeni?: number;
  shopItems?: number;
  zeni?: {
    total: number;
    avg: number;
    max: number;
    users: number;
    rich: number;
    zero: number;
  };
  fusions?: number;
  inventoryItems?: number;
  shopItemsActive?: number;
}
interface UserRow {
  id: string;
  zeni: number;
  xp: number;
  displayName?: string | null;
}
interface TransactionRow {
  id: number;
  userId: string | null;
  moderatorId: string | null;
  action: string;
  reason: string | null;
  meta: string | null;
  createdAt: string | number;
}

/** Transaction action → message key under `admin.economy.actions` and badge color. */
const ACTION_META: Record<string, { key: string; color: string }> = {
  SHOP_PURCHASE: { key: "shopPurchase", color: "text-blue-400" },
  LEVEL_UP: { key: "levelUp", color: "text-emerald-400" },
  ZENI_ADMIN_GIVE: { key: "adminGive", color: "text-yellow-400" },
  ZENI_ADMIN_REMOVE: { key: "adminRemove", color: "text-red-400" },
  ZENI_ADMIN_SET: { key: "adminSet", color: "text-purple-400" },
  ZENI_ADMIN_BULK: { key: "adminBulk", color: "text-cyan-400" },
};

// Modale de confirmation
function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const tCommon = useTranslations("common");
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="card w-full max-w-sm space-y-4 border border-amber-500/40">
        <div className="flex items-start gap-3">
          <Alerte className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <div>
            <h3 className="font-semibold text-white">{title}</h3>
            <p className="mt-1 text-sm text-zinc-400">{message}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="ml-auto btn btn-ghost px-1 py-1"
            aria-label={tCommon("close")}
          >
            <Croix className="h-4 w-4" />
          </button>
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn btn-ghost">
            {tCommon("cancel")}
          </button>
          <button type="button" onClick={onConfirm} className="btn btn-primary">
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Rows fetched for the richest-members table and the recent operations list. */
const TOP_LIMIT = 20;
const TX_LIMIT = 50;

export default function AdminEconomyPage() {
  const t = useTranslations("admin");
  const format = useFormatter();
  const { number: fmtNum } = useBotFormat();
  const qc = useQueryClient();
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const stats = useQuery({
    queryKey: ["economy", "stats"],
    queryFn: () => api.get<EconomyStats>("/economy/stats"),
    refetchInterval: 30_000,
  });

  const top = useQuery({
    queryKey: ["economy", "top"],
    queryFn: () => api.get<{ rows: UserRow[] }>(`/economy/leaderboard?limit=${TOP_LIMIT}`),
  });

  const txs = useQuery({
    queryKey: ["economy", "txs"],
    queryFn: () => api.get<{ rows: TransactionRow[] }>(`/economy/transactions?limit=${TX_LIMIT}`),
  });

  const settings = useQuery({
    queryKey: ["settings", "all"],
    queryFn: () =>
      api.get<{ rows: { key: string; value: string }[] }>("/database/guild_settings?limit=200"),
    staleTime: 30_000,
  });
  const channels = useQuery({
    queryKey: ["discord", "channels"],
    queryFn: () =>
      api.get<{ channels: { id: string; name: string; type: number }[] }>("/discord/channels"),
    staleTime: 30_000,
  });

  const channelZeniId = settings.data?.rows.find((r) => r.key === "channel.zeni")?.value;
  const channelZeniName = channels.data?.channels.find((c) => c.id === channelZeniId)?.name;

  // /api/services/settings/set et /api/services/settings/unset sont des actions
  // enregistrées dans service-registry.ts — l'endpoint est POST /services/:service/:action
  const setSetting = useMutation({
    mutationFn: ({ key, value }: { key: string; value: string }) =>
      api.post("/services/settings/set", { key, value }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
      showSuccess(t("economy.rewardChannelUpdated"));
    },
  });
  const unsetSetting = useMutation({
    mutationFn: (key: string) => api.post("/services/settings/unset", { key }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["settings"] });
      showSuccess(t("economy.rewardChannelDisabled"));
    },
  });

  const give = useMutation({
    mutationFn: (body: {
      mode: "user" | "role" | "all";
      userId?: string;
      roleId?: string;
      amount: number;
    }) => api.post<{ ok: boolean; applied?: number }>("/economy/give", body),
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["economy"] });
      showSuccess(t("economy.giveSuccess", { count: data.applied ?? 0 }));
    },
  });
  const setBalance = useMutation({
    mutationFn: (body: { userId: string; amount: number }) => api.post("/economy/set", body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["economy"] });
      showSuccess(t("economy.balanceUpdated"));
    },
  });

  return (
    <div className="space-y-4">
      {/* En-tête */}
      <div className="card">
        <div className="flex items-center gap-2">
          <Piece className="h-5 w-5 text-amber-400" />
          <h2 className="text-lg font-semibold">{t("pages.economy.title")}</h2>
          <button
            type="button"
            onClick={() => qc.invalidateQueries({ queryKey: ["economy"] })}
            className="btn btn-ghost ml-auto px-2"
            title={t("economy.refresh")}
          >
            <Rafraichir className="h-3 w-3" />
          </button>
        </div>
        <p className="mt-1 text-sm text-zinc-400">{t("economy.intro")}</p>
      </div>

      {/* Feedback */}
      {successMsg && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-400">
          <CocheCercle className="h-4 w-4 shrink-0" />
          {successMsg}
        </div>
      )}

      {/* Salon des récompenses zeni */}
      <div className="card">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
          <Cadeau className="h-4 w-4" />
          {t("economy.rewardChannelTitle")}
        </h3>
        <p className="mb-3 text-xs text-zinc-500">
          {t.rich("economy.rewardChannelHint", { strong: (c) => <strong>{c}</strong> })}
        </p>
        <div className="flex items-center gap-2">
          {channels.isLoading ? (
            <div className="flex items-center gap-2 text-zinc-500 text-sm">
              <Chargement className="h-4 w-4 animate-spin" />
              {t("economy.loadingChannels")}
            </div>
          ) : (
            <select
              className="input flex-1"
              value={channelZeniId ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) unsetSetting.mutate("channel.zeni");
                else setSetting.mutate({ key: "channel.zeni", value: v });
              }}
            >
              <option value="">{t("economy.rewardChannelOff")}</option>
              {channels.data?.channels
                .filter((c) => c.type === 0)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    #{c.name}
                  </option>
                ))}
            </select>
          )}
          {channelZeniName && (
            <span className="badge badge-success">
              {t("economy.rewardChannelActive", { name: channelZeniName })}
            </span>
          )}
        </div>
      </div>

      {/* Stats globales */}
      {stats.isLoading ? (
        <div className="flex items-center gap-2 text-zinc-500 text-sm">
          <Chargement className="h-4 w-4 animate-spin" />
          {t("economy.loadingStats")}
        </div>
      ) : stats.isError ? (
        <div className="flex items-center gap-2 text-sm text-red-400">
          <Alerte className="h-4 w-4" />
          {t("economy.statsError")}
        </div>
      ) : (
        (() => {
          const totalZeni = stats.data?.zeni?.total ?? stats.data?.totalZeni;
          const totalUsers = stats.data?.zeni?.users ?? stats.data?.totalUsers;
          const avgZeni =
            stats.data?.zeni?.avg ??
            (typeof totalZeni === "number" && typeof totalUsers === "number" && totalUsers > 0
              ? Math.round(totalZeni / totalUsers)
              : undefined);
          const shopCount = stats.data?.shopItemsActive ?? stats.data?.shopItems;
          return (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <StatCard
                icon={Piece}
                label={t("economy.statZeni")}
                value={fmtNum(totalZeni)}
                sub={t("economy.statZeniSub", { amount: fmtNum(stats.data?.zeni?.max) })}
                color="text-amber-400"
              />
              <StatCard
                icon={Groupe}
                label={t("economy.statMembers")}
                value={fmtNum(totalUsers)}
                sub={t("economy.statMembersSub", {
                  rich: fmtNum(stats.data?.zeni?.rich),
                  zero: fmtNum(stats.data?.zeni?.zero),
                })}
                color="text-blue-400"
              />
              <StatCard
                icon={Tendance}
                label={t("economy.statAverage")}
                value={fmtNum(typeof avgZeni === "number" ? Math.round(avgZeni) : undefined)}
                sub={t("economy.statAverageSub")}
                color="text-emerald-400"
              />
              <StatCard
                icon={Trophee}
                label={t("economy.statInventory")}
                value={fmtNum(stats.data?.inventoryItems ?? shopCount)}
                sub={t("economy.statInventorySub", {
                  fusions: fmtNum(stats.data?.fusions),
                  items: fmtNum(shopCount),
                })}
                color="text-purple-400"
              />
            </div>
          );
        })()
      )}

      {/* Top zenis */}
      <div className="card">
        <h3 className="mb-3 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
          <Trophee className="h-4 w-4" />
          {t("economy.topTitle", { limit: TOP_LIMIT })}
        </h3>
        {top.isLoading && (
          <div className="flex items-center gap-2 text-zinc-500 text-sm">
            <Chargement className="h-4 w-4 animate-spin" />
            <LoadingText />
          </div>
        )}
        {top.isError && (
          <div className="flex items-center gap-2 text-sm text-red-400">
            <Alerte className="h-4 w-4" />
            {t("economy.topError")}
          </div>
        )}
        {top.data?.rows.length === 0 && (
          <p className="text-sm text-zinc-500">{t("economy.topEmpty")}</p>
        )}
        <div className="space-y-1">
          {top.data?.rows.map((u, i) => (
            <div key={u.id} className="flex items-center gap-3 rounded p-2 hover:bg-zinc-800/40">
              <span className="w-8 text-right font-mono text-sm text-zinc-500">#{i + 1}</span>
              <span
                className="flex-1 truncate text-xs text-zinc-300 font-mono"
                title={t("discordId", { id: u.id })}
              >
                {u.displayName ?? (
                  <>
                    {u.id.slice(0, 6)}…{u.id.slice(-4)}
                    <span className="ml-1 text-zinc-600 text-[10px]">({u.id})</span>
                  </>
                )}
              </span>
              <span className="font-mono text-sm font-semibold text-amber-400">
                {t("economy.zeniAmount", { amount: u.zeni })}
              </span>
              <EditBalanceButton
                userId={u.id}
                current={u.zeni}
                onSave={(amount) => setBalance.mutate({ userId: u.id, amount })}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Distribution de masse */}
      <div className="card">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
          <Envoyer className="h-4 w-4" />
          {t("economy.giveTitle")}
        </h3>
        <p className="mb-3 text-xs text-zinc-500">{t("economy.giveHint")}</p>
        <BulkGiveForm onSubmit={(body) => give.mutate(body)} pending={give.isPending} />
        {give.isError && (
          <p className="mt-2 flex items-center gap-1 text-xs text-red-400">
            <Alerte className="h-3 w-3" />
            {give.error instanceof Error ? give.error.message : String(give.error)}
          </p>
        )}
      </div>

      {/* Transactions récentes */}
      <div className="card">
        <h3 className="mb-1 flex items-center gap-2 text-sm font-semibold uppercase tracking-wide text-zinc-400">
          <Historique className="h-4 w-4" />
          {t("economy.txTitle")}
        </h3>
        <p className="mb-3 text-xs text-zinc-500">{t("economy.txHint", { limit: TX_LIMIT })}</p>
        {txs.isLoading && (
          <div className="flex items-center gap-2 text-zinc-500 text-sm">
            <Chargement className="h-4 w-4 animate-spin" />
            <LoadingText />
          </div>
        )}
        {txs.data?.rows.length === 0 && (
          <p className="text-zinc-500 text-sm">{t("economy.txEmpty")}</p>
        )}
        <div className="space-y-1 max-h-[500px] overflow-y-auto">
          {txs.data?.rows.map((tx) => {
            const action = ACTION_META[tx.action];
            const meta = action
              ? { label: t(`economy.actions.${action.key}`), color: action.color }
              : { label: tx.action, color: "text-zinc-400" };
            const createdAt = tx.createdAt
              ? format.dateTime(new Date(tx.createdAt), "dateTimeSeconds")
              : "—";
            return (
              <div
                key={tx.id}
                className="rounded border border-zinc-800 bg-zinc-950/40 p-2 text-xs"
              >
                <div className="flex items-center gap-2">
                  <span className={`font-medium ${meta.color}`}>{meta.label}</span>
                  {tx.userId && (
                    <span
                      className="text-zinc-400 font-mono"
                      title={t("discordId", { id: tx.userId })}
                    >
                      {tx.userId.slice(0, 6)}…{tx.userId.slice(-4)}
                    </span>
                  )}
                  <span className="ml-auto text-zinc-500">{createdAt}</span>
                </div>
                {tx.meta && <pre className="mt-1 overflow-x-auto text-zinc-500">{tx.meta}</pre>}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  sub,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
  color: string;
}) {
  return (
    <div className="card">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-xs uppercase tracking-wide text-zinc-500">{label}</p>
          <p className="mt-1 font-mono text-2xl font-semibold">{value}</p>
          <p className="mt-1 text-xs text-zinc-500">{sub}</p>
        </div>
        <Icon className={`h-5 w-5 ${color}`} />
      </div>
    </div>
  );
}

function EditBalanceButton({
  userId: _userId,
  current,
  onSave,
}: {
  userId: string;
  current: number;
  onSave: (amount: number) => void;
}) {
  const t = useTranslations("admin.economy");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(current));
  const [confirm, setConfirm] = useState(false);
  const pendingAmount = Number.parseInt(val, 10);

  if (!editing) {
    return (
      <button
        type="button"
        onClick={() => {
          setVal(String(current));
          setEditing(true);
        }}
        className="btn btn-ghost px-1 py-0 text-xs"
        title={t("editBalance")}
      >
        <Crayon className="h-3 w-3" />
      </button>
    );
  }

  return (
    <>
      {confirm && (
        <ConfirmDialog
          title={t("setBalanceTitle")}
          message={t("setBalanceMessage", { amount: formatZeni(pendingAmount, locale) })}
          confirmLabel={t("setBalanceConfirm")}
          onConfirm={() => {
            onSave(pendingAmount);
            setEditing(false);
            setConfirm(false);
          }}
          onCancel={() => setConfirm(false)}
        />
      )}
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={0}
          value={val}
          onChange={(e) => setVal(e.target.value)}
          className="input w-24 px-1 py-0 text-xs"
        />
        <button
          type="button"
          onClick={() => {
            if (!Number.isFinite(pendingAmount) || pendingAmount < 0) return;
            setConfirm(true);
          }}
          className="btn btn-primary px-1 py-0 text-xs"
          title={t("validate")}
        >
          <CocheCercle className="h-3 w-3" />
        </button>
        <button
          type="button"
          onClick={() => setEditing(false)}
          className="btn btn-ghost px-1 py-0 text-xs"
          title={tCommon("cancel")}
        >
          <Croix className="h-3 w-3" />
        </button>
      </div>
    </>
  );
}

function BulkGiveForm({
  onSubmit,
  pending,
}: {
  onSubmit: (body: {
    mode: "user" | "role" | "all";
    userId?: string;
    roleId?: string;
    amount: number;
  }) => void;
  pending: boolean;
}) {
  const t = useTranslations("admin.economy");
  const locale = useLocale();
  const [mode, setMode] = useState<"user" | "role" | "all">("user");
  const [userId, setUserId] = useState("");
  const [roleId, setRoleId] = useState("");
  const [amount, setAmount] = useState("100");
  const [confirm, setConfirm] = useState<null | {
    mode: "user" | "role" | "all";
    userId: string;
    roleId: string;
    amount: number;
  }>(null);

  const handleClick = () => {
    const n = Number.parseInt(amount, 10);
    if (!Number.isFinite(n) || n === 0) return;
    setConfirm({ mode, userId, roleId, amount: n });
  };

  const confirmMsg =
    confirm === null
      ? ""
      : confirm.mode === "all"
        ? t("giveConfirmAll", { amount: formatZeni(confirm.amount, locale) })
        : confirm.mode === "role"
          ? t("giveConfirmRole", {
              amount: formatZeni(confirm.amount, locale),
              role: confirm.roleId,
            })
          : t("giveConfirmUser", {
              amount: formatZeni(confirm.amount, locale),
              user: confirm.userId,
            });

  return (
    <>
      {confirm && (
        <ConfirmDialog
          title={t("giveConfirmTitle")}
          message={confirmMsg}
          confirmLabel={t("giveConfirmLabel", { amount: formatZeni(confirm.amount, locale) })}
          onConfirm={() => {
            onSubmit({
              mode: confirm.mode,
              userId: confirm.userId,
              roleId: confirm.roleId,
              amount: confirm.amount,
            });
            setConfirm(null);
          }}
          onCancel={() => setConfirm(null)}
        />
      )}
      <div className="space-y-3">
        <div className="flex gap-2">
          {(["user", "role", "all"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`btn ${mode === m ? "btn-primary" : "btn-ghost"}`}
            >
              {m === "user" ? t("modeUser") : m === "role" ? t("modeRole") : t("modeAll")}
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-3">
          {mode === "user" && (
            <div>
              <span className="mb-1 block text-xs text-zinc-400">{t("userIdLabel")}</span>
              <UserSelect value={userId} onChange={setUserId} />
            </div>
          )}
          {mode === "role" && (
            <div>
              <span className="mb-1 block text-xs text-zinc-400">{t("roleIdLabel")}</span>
              <RoleSelect value={roleId} onChange={setRoleId} />
            </div>
          )}
          <div>
            <label
              htmlFor="page-montant-negatif-retrait"
              className="mb-1 block text-xs text-zinc-400"
            >
              {t("amountLabel")}
            </label>
            <input
              id="page-montant-negatif-retrait"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={t("amountPlaceholder")}
              className="input w-full"
            />
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={handleClick}
              disabled={pending || !amount}
              className="btn btn-primary w-full"
            >
              <Envoyer className="h-3 w-3" />
              {pending ? t("givePending") : t("giveSubmit")}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
