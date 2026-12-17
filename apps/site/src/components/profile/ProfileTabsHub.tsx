"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Award,
  BookOpen,
  Check,
  Flame,
  LayoutGrid,
  Package,
  Palette,
  Pin,
  Sparkles,
  Trophy,
} from "lucide-react";
import { MAX_PINNED_ACHIEVEMENTS, RARITY_META, type CardRarity } from "@/lib/profile-card-media";

export interface ResolvedProfileInventoryItem {
  key: string;
  type: string;
  label: string;
  rarity: CardRarity;
  swatchHex?: string | null;
  swatchGradient?: string | null;
}

export interface ResolvedEquippedSlot {
  slotKey: string;
  labelKey: string;
  valueLabel: string | null;
  swatchHex?: string | null;
  swatchGradient?: string | null;
}

export interface ResolvedAchievementItem {
  code: string;
  label: string;
}

type ProfileTabId = "overview" | "dokkan" | "collection" | "activity" | "contributions";

const INVENTORY_FILTER_TYPES = [
  "all",
  "title",
  "quote",
  "color",
  "badge",
  "banner",
  "card",
  "card_media",
] as const;

const EQUIPPABLE_TYPES = new Set(["card", "badge", "color", "title", "banner", "quote"]);

function typeToneClass(type: string): string {
  switch (type) {
    case "color":
      return "border-fuchsia-400/35 bg-fuchsia-500/10 text-fuchsia-200";
    case "title":
      return "border-amber-400/35 bg-amber-500/10 text-amber-200";
    case "quote":
      return "border-cyan-400/35 bg-cyan-500/10 text-cyan-200";
    case "badge":
      return "border-emerald-400/35 bg-emerald-500/10 text-emerald-200";
    case "banner":
    case "card_media":
      return "border-sky-400/35 bg-sky-500/10 text-sky-200";
    default:
      return "border-orange-400/35 bg-orange-500/10 text-orange-200";
  }
}

/**
 * Compact tabbed hub for `/profile/[id]`: replaces 9 stacked vertical sections
 * with 4 vibrant, animated tabs, 1-click equip/unequip from inventory, and
 * 1-click achievement pinning (up to 3 medals shown in the Hero header).
 */
export function ProfileTabsHub({
  accentHex,
  isOwner,
  overviewNode,
  dokkanNode,
  showDokkanTab,
  dokkanCount,
  activityNode,
  contributionsNode,
  hasContributions,
  equippedSlots,
  initialEquippedKeys,
  initialPinnedAchievements,
  inventoryItems,
  achievements,
  tierlistCount,
  contributionCount,
}: {
  accentHex: string;
  isOwner: boolean;
  overviewNode: ReactNode;
  dokkanNode: ReactNode | null;
  showDokkanTab: boolean;
  dokkanCount: number;
  activityNode: ReactNode;
  contributionsNode: ReactNode | null;
  hasContributions: boolean;
  equippedSlots: ResolvedEquippedSlot[];
  initialEquippedKeys: Record<string, string | null>;
  initialPinnedAchievements: string[];
  inventoryItems: ResolvedProfileInventoryItem[];
  achievements: ResolvedAchievementItem[];
  tierlistCount: number;
  contributionCount: number;
}) {
  const t = useTranslations("profile");
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ProfileTabId>("overview");
  const [invFilter, setInvFilter] = useState<string>("all");
  const [equippedKeys, setEquippedKeys] =
    useState<Record<string, string | null>>(initialEquippedKeys);
  const [pinnedAch, setPinnedAch] = useState<string[]>(initialPinnedAchievements);
  const [busyEquipKey, setBusyEquipKey] = useState<string | null>(null);
  const [busyPinCode, setBusyPinCode] = useState<string | null>(null);
  const [collectionNotice, setCollectionNotice] = useState<{
    kind: "ok" | "err";
    text: string;
  } | null>(null);

  const availableFilterTypes = INVENTORY_FILTER_TYPES.filter(
    (kind) => kind === "all" || inventoryItems.some((item) => item.type === kind),
  );
  const filteredInventory =
    invFilter === "all" ? inventoryItems : inventoryItems.filter((item) => item.type === invFilter);

  const tabs: Array<{
    id: ProfileTabId;
    label: string;
    count?: number;
    icon: ReactNode;
  }> = [
    {
      id: "overview",
      label: t("tabOverview"),
      icon: <Sparkles className="h-4 w-4" aria-hidden />,
    },
    ...(showDokkanTab
      ? [
          {
            id: "dokkan" as const,
            label: t("tabDokkan"),
            count: dokkanCount,
            icon: <Flame className="h-4 w-4" aria-hidden />,
          },
        ]
      : []),
    {
      id: "collection",
      label: t("tabCollection"),
      count: inventoryItems.length + achievements.length,
      icon: <Package className="h-4 w-4" aria-hidden />,
    },
    {
      id: "activity",
      label: t("tabActivity"),
      count: tierlistCount,
      icon: <LayoutGrid className="h-4 w-4" aria-hidden />,
    },
    ...(hasContributions
      ? [
          {
            id: "contributions" as const,
            label: t("tabContributions"),
            count: contributionCount,
            icon: <BookOpen className="h-4 w-4" aria-hidden />,
          },
        ]
      : []),
  ];

  function invTypeLabel(kind: string): string {
    switch (kind) {
      case "all":
        return t("invTypeAll");
      case "title":
        return t("invTypeTitle");
      case "quote":
        return t("invTypeQuote");
      case "color":
        return t("invTypeColor");
      case "badge":
        return t("invTypeBadge");
      case "banner":
        return t("invTypeBanner");
      case "card":
        return t("invTypeCard");
      case "card_media":
        return t("invTypeMedia");
      default:
        return kind;
    }
  }

  function isItemEquipped(item: ResolvedProfileInventoryItem): boolean {
    const cur = equippedKeys[item.type];
    if (!cur) return false;
    if (cur === item.key) return true;
    if (item.type === "quote") {
      return cur === item.key.replace(/^quote_/, "") || `quote_${cur}` === item.key;
    }
    if (item.type === "card") {
      return cur === item.key.replace(/^card_/, "") || `card_${cur}` === item.key;
    }
    return false;
  }

  async function toggleQuickEquip(item: ResolvedProfileInventoryItem) {
    if (!isOwner || busyEquipKey || !EQUIPPABLE_TYPES.has(item.type)) return;
    const equippedNow = isItemEquipped(item);
    setBusyEquipKey(`${item.type}:${item.key}`);
    setCollectionNotice(null);
    try {
      const res = await fetch("/api/profile-card/studio", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          action: equippedNow ? "unequip_slot" : "equip_slot",
          type: item.type,
          key: equippedNow ? null : item.key,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        value?: string | null;
        error?: string;
      };
      if (res.ok && data.ok) {
        setEquippedKeys((prev) => ({
          ...prev,
          [item.type]: equippedNow ? null : (data.value ?? item.key),
        }));
        setCollectionNotice({
          kind: "ok",
          text: equippedNow
            ? t("quickUnequipped", { name: item.label })
            : t("quickEquipped", { name: item.label }),
        });
        router.refresh();
      } else {
        setCollectionNotice({ kind: "err", text: data.error ?? t("characterSaveError") });
      }
    } catch {
      setCollectionNotice({ kind: "err", text: t("characterSaveError") });
    } finally {
      setBusyEquipKey(null);
    }
  }

  async function togglePinAchievement(code: string) {
    if (!isOwner || busyPinCode) return;
    setBusyPinCode(code);
    setCollectionNotice(null);
    try {
      const res = await fetch("/api/profile-loadout", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "toggle_achievement", code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        loadout?: { pinnedAchievements?: string[] };
      };
      if (res.ok && data.ok && data.loadout?.pinnedAchievements) {
        setPinnedAch(data.loadout.pinnedAchievements);
        router.refresh();
      } else if (data.error === "pin_limit_reached") {
        setCollectionNotice({
          kind: "err",
          text: t("pinLimitReached", { max: MAX_PINNED_ACHIEVEMENTS }),
        });
      }
    } finally {
      setBusyPinCode(null);
    }
  }

  return (
    <section className="mt-6" aria-label={t("tabsAriaLabel")}>
      {/* Pill Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/10 bg-black/50 p-1.5 backdrop-blur-sm">
        {tabs.map((tab) => {
          const selected = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-pressed={selected}
              style={
                selected
                  ? {
                      borderColor: `${accentHex}99`,
                      boxShadow: `0 0 24px ${accentHex}2e`,
                    }
                  : undefined
              }
              className={`inline-flex min-h-11 shrink-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-extrabold transition sm:flex-none ${
                selected
                  ? "bg-white/12 text-white"
                  : "border-transparent bg-transparent text-white/60 hover:bg-white/5 hover:text-white"
              }`}
            >
              <span style={selected ? { color: accentHex } : undefined}>{tab.icon}</span>
              <span>{tab.label}</span>
              {typeof tab.count === "number" && tab.count > 0 && (
                <span className="rounded-full border border-white/15 bg-black/55 px-1.5 py-0.5 text-[10px] font-bold text-white/80">
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Overview */}
      {activeTab === "overview" && (
        <div className="profile-tab-panel mt-4 space-y-5">{overviewNode}</div>
      )}

      {/* Tab 2: Dokkan Battle Box */}
      {activeTab === "dokkan" && dokkanNode && (
        <div className="profile-tab-panel mt-4 space-y-5">{dokkanNode}</div>
      )}

      {/* Tab 2: Collection, Equipped Loadout & Achievements */}
      {activeTab === "collection" && (
        <div className="profile-tab-panel mt-4 space-y-5">
          {collectionNotice && (
            <p
              className={`rounded-xl border px-3.5 py-2 text-xs font-semibold ${
                collectionNotice.kind === "err"
                  ? "border-rose-500/40 bg-rose-500/10 text-rose-200"
                  : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
              }`}
            >
              {collectionNotice.text}
            </p>
          )}

          {/* Equipped Loadout Strip */}
          <div className="rounded-2xl border border-white/10 bg-dbz-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-saiyan text-2xl text-dbz-orange">
                <Palette className="h-5 w-5" aria-hidden />
                <span>{t("gearTitle")}</span>
              </h2>
              <Link
                href="/shop"
                className="rounded-full border border-dbz-orange/40 bg-dbz-orange/15 px-3.5 py-1 text-xs font-bold text-dbz-amber transition hover:bg-dbz-orange hover:text-black"
              >
                {t("shop")}
              </Link>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {equippedSlots.map((slot) => (
                <div
                  key={slot.slotKey}
                  className="rounded-xl border border-white/10 bg-black/35 p-3"
                >
                  <dt className="text-[10px] font-bold uppercase tracking-wider text-white/45">
                    {t(slot.labelKey)}
                  </dt>
                  <dd className="mt-1.5 flex items-center gap-2">
                    {(slot.swatchGradient || slot.swatchHex) && (
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/30"
                        style={{
                          background: slot.swatchGradient ?? slot.swatchHex ?? undefined,
                        }}
                        aria-hidden
                      />
                    )}
                    <span
                      className={
                        slot.valueLabel
                          ? "truncate text-xs font-bold text-white"
                          : "text-xs text-white/30"
                      }
                    >
                      {slot.valueLabel ?? t("gearEmpty")}
                    </span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          {/* Filterable Visual Inventory with 1-click Equip/Unequip */}
          <div className="rounded-2xl border border-white/10 bg-dbz-card p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="font-saiyan text-2xl text-dbz-orange">{t("inventoryTitle")}</h2>
                <p className="mt-0.5 text-xs text-white/50">
                  {t("inventoryCount", { count: inventoryItems.length })}
                </p>
              </div>
              {availableFilterTypes.length > 1 && (
                <div className="mobile-scroll-x flex flex-nowrap gap-1.5 overflow-x-auto pb-1 sm:flex-wrap">
                  {availableFilterTypes.map((kind) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => setInvFilter(kind)}
                      className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-full border px-3 text-xs font-bold transition ${
                        invFilter === kind
                          ? "border-dbz-orange bg-dbz-orange/20 text-dbz-amber"
                          : "border-white/10 bg-black/40 text-white/65 hover:text-white"
                      }`}
                    >
                      {invTypeLabel(kind)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {filteredInventory.length > 0 ? (
              <ul className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredInventory.map((item) => {
                  const rar = RARITY_META[item.rarity];
                  const equippedNow = isItemEquipped(item);
                  const canQuickEquip = isOwner && EQUIPPABLE_TYPES.has(item.type);
                  return (
                    <li
                      key={`${item.type}:${item.key}`}
                      className={`flex items-center gap-3 rounded-xl border p-3 transition ${
                        equippedNow
                          ? "border-amber-400/55 bg-amber-500/10"
                          : "border-white/10 bg-black/35 hover:border-white/25"
                      }`}
                    >
                      {item.swatchGradient || item.swatchHex ? (
                        <span
                          className="h-9 w-9 shrink-0 rounded-xl border border-white/25 shadow-inner"
                          style={{
                            background: item.swatchGradient ?? item.swatchHex ?? undefined,
                          }}
                          aria-hidden
                        />
                      ) : (
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-xs font-black ${typeToneClass(item.type)}`}
                          aria-hidden
                        >
                          <Award className="h-4 w-4" />
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-extrabold text-white">{item.label}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${typeToneClass(item.type)}`}
                          >
                            {invTypeLabel(item.type)}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${rar.badge}`}
                          >
                            {rar.label}
                          </span>
                        </div>
                      </div>
                      {canQuickEquip && (
                        <button
                          type="button"
                          disabled={busyEquipKey !== null}
                          onClick={() => void toggleQuickEquip(item)}
                          className={`inline-flex min-h-11 shrink-0 items-center gap-1 rounded-lg border px-3 text-xs font-extrabold transition disabled:opacity-45 ${
                            equippedNow
                              ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 hover:border-rose-400/60 hover:bg-rose-500/20 hover:text-rose-200"
                              : "border-white/15 bg-black/50 text-white/80 hover:border-dbz-orange/60 hover:text-dbz-amber"
                          }`}
                        >
                          {equippedNow && <Check className="h-3 w-3" aria-hidden />}
                          <span>{equippedNow ? t("quickEquippedBadge") : t("quickEquipBtn")}</span>
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 rounded-xl border border-dashed border-white/15 p-5 text-sm text-white/40">
                {t("inventoryEmpty")}
              </p>
            )}
          </div>

          {/* Achievements Medals with 1-click Pinning (up to 3) */}
          <div className="rounded-2xl border border-white/10 bg-dbz-card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 font-saiyan text-2xl text-dbz-orange">
                <Trophy className="h-5 w-5" aria-hidden />
                <span>{t("achievementsTitle")}</span>
              </h2>
              {isOwner && achievements.length > 0 && (
                <span className="text-[11px] text-white/50">
                  {t("pinAchievementsHint", {
                    count: pinnedAch.length,
                    max: MAX_PINNED_ACHIEVEMENTS,
                  })}
                </span>
              )}
            </div>
            {achievements.length > 0 ? (
              <ul className="mt-4 flex flex-wrap gap-2">
                {achievements.map((ach) => {
                  const isPinned = pinnedAch.includes(ach.code);
                  return (
                    <li key={ach.code}>
                      {isOwner ? (
                        <button
                          type="button"
                          disabled={busyPinCode !== null}
                          onClick={() => void togglePinAchievement(ach.code)}
                          aria-pressed={isPinned}
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                            isPinned
                              ? "border-amber-300 bg-amber-400/25 text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.25)]"
                              : "border-amber-300/30 bg-gradient-to-r from-amber-400/10 to-orange-500/8 text-amber-100/85 hover:border-amber-300/70"
                          }`}
                        >
                          <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
                          <span>{ach.label}</span>
                          <Pin
                            className={`h-3 w-3 ${isPinned ? "fill-amber-300 text-amber-200" : "text-white/40"}`}
                            aria-hidden
                          />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300/35 bg-gradient-to-r from-amber-400/15 to-orange-500/10 px-3.5 py-1.5 text-xs font-bold text-amber-100">
                          <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden />
                          <span>{ach.label}</span>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-white/40">{t("achievementsEmpty")}</p>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Unified Activity & Tierlists */}
      {activeTab === "activity" && (
        <div className="profile-tab-panel mt-4 space-y-5">{activityNode}</div>
      )}

      {/* Tab 4: Wiki Contributions Ledger */}
      {activeTab === "contributions" && contributionsNode && (
        <div className="profile-tab-panel mt-4">{contributionsNode}</div>
      )}
    </section>
  );
}
