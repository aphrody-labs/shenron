// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState } from "react";
import { ArrowUpCircle, Flame, Lock, ShieldCheck, Sparkles, Swords, Zap } from "lucide-react";
import { useTranslations } from "next-intl";
import { UI_ASSETS } from "@/lib/ryoki-arena/asset-manifest";
import { dragonPixelAudio } from "@/lib/ryoki-arena/audio-engine";
import {
  MAX_EVOLUTION_RANK,
  PASSIVE_SKILLS,
  SKILL_SLOTS,
  TORI_KYO_MIN_LEVEL,
  WEAPONS,
  WEAPON_ORDER,
  evolutionRankTitle,
} from "@/lib/ryoki-arena/catalog";
import type {
  PassiveSkillId,
  RyokiProfile,
  SkillSlotId,
  UnlockableWeaponId,
  WeaponId,
} from "@/lib/ryoki-arena/types";

interface SkillTreePanelProps {
  profile: RyokiProfile;
  onUnlockTree: () => Promise<void>;
  onUpgradeSlot: (slot: SkillSlotId, weaponId?: UnlockableWeaponId) => Promise<void>;
  onUpgradePassive: (passiveId: PassiveSkillId) => Promise<void>;
  onEvolveCharacter: () => Promise<void>;
  onEquipWeapon: (weaponId: WeaponId) => Promise<void>;
  onClose: () => void;
}

export function SkillTreePanel({
  profile,
  onUnlockTree,
  onUpgradeSlot,
  onUpgradePassive,
  onEvolveCharacter,
  onEquipWeapon,
  onClose,
}: SkillTreePanelProps) {
  const t = useTranslations("ryokiArena");
  const [selectedWeapon, setSelectedWeapon] = useState<UnlockableWeaponId>("epee");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  async function run(action: () => Promise<void>, okText: string, sfx: "buy" | "level_up" = "buy") {
    setBusy(true);
    setFeedback(null);
    try {
      await action();
      dragonPixelAudio.playSfx(sfx, { volume: 0.75 });
      setFeedback(okText);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : t("errorGeneric"));
    } finally {
      setBusy(false);
    }
  }

  function currentValueFor(slot: SkillSlotId): string {
    if (slot === "hp") return `${profile.stats.hp} HP (+10)`;
    if (slot === "force") return `${profile.stats.force} (+0,25)`;
    if (slot === "ki") return `${profile.stats.ki} Ki (+5)`;
    if (slot === "vitesse")
      return `${t("levelLabel")} ${profile.stats.speed}${profile.stats.canMaxSprint ? " (Sprint Max OK)" : ""}`;
    if (slot === "armes") {
      const total = Object.values(profile.weaponMastery).reduce((s, v) => s + v, 0);
      return `${t("skillsMastery")} : ${total}`;
    }
    return profile.level >= TORI_KYO_MIN_LEVEL
      ? `${t("levelLabel")} ${profile.toriKyoLevel}`
      : `${t("locked")} (${t("levelLabel")} ${TORI_KYO_MIN_LEVEL})`;
  }

  function passiveLevelFor(id: PassiveSkillId): number {
    if (id === "combo_mastery") return profile.passiveComboLevel;
    if (id === "ki_regen") return profile.passiveKiRegenLevel;
    return profile.passiveParryLevel;
  }

  const isMaxEvo = profile.evolutionRank >= MAX_EVOLUTION_RANK;
  const canEvolve =
    !isMaxEvo &&
    !busy &&
    profile.level >= profile.nextEvolutionMinLevel &&
    profile.zeni >= profile.nextEvolutionCost;

  return (
    <div className="ra-studio-shell rounded-3xl p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <img
            src={UI_ASSETS.badgeOffensive}
            alt=""
            className="ra-pixel-canvas hidden h-10 w-auto object-contain sm:block"
          />
          <div>
            <h2 className="ra-gold-text text-xl font-black uppercase sm:text-2xl">
              {t("skillsTitle")}
            </h2>
            <p className="text-xs text-slate-300">{t("skillsSubtitle")}</p>
          </div>
        </div>
        <div className="ra-tex-slot-gold flex items-center gap-2 px-3 py-1 text-sm font-black text-amber-300">
          <img
            src={UI_ASSETS.iconCrystal}
            alt=""
            className="ra-pixel-canvas h-5 w-5 object-contain"
          />
          {`${profile.skillPoints} ${t("pointsAvailable")}`}
        </div>
      </div>

      {/* Evolving Character Stats summary */}
      <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-6">
        <StatBadge label={t("hp")} value={`${profile.stats.hp}`} accent="#22c55e" />
        <StatBadge label={t("force")} value={`${profile.stats.force}`} accent="#f97316" />
        <StatBadge label={t("speed")} value={`${profile.stats.speed}`} accent="#38bdf8" />
        <StatBadge label={t("ki")} value={`${profile.stats.ki}`} accent="#facc15" />
        <StatBadge
          label={t("skillsCritLabel")}
          value={`${Math.round(profile.stats.critChance * 100)}%`}
          accent="#f43f5e"
        />
        <StatBadge
          label={t("competence")}
          value={`${t("levelLabel")} ${profile.stats.competence}`}
          accent="#a855f7"
        />
      </div>

      {/* Character Evolution / Awakening Upgrade Banner */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-rose-400/80 bg-gradient-to-r from-rose-950/70 via-slate-950 to-amber-950/60 p-4">
        <div>
          <div className="flex items-center gap-2 text-sm font-black uppercase text-amber-300">
            <ArrowUpCircle className="h-5 w-5 text-rose-400" />
            {t("skillsEvoTitle", {
              rank: profile.evolutionRank,
              title: profile.stats.evolutionTitle,
            })}
          </div>
          <p className="mt-1 text-xs text-slate-200">
            {isMaxEvo
              ? t("skillsEvoMax")
              : t("skillsEvoNext", { next: evolutionRankTitle(profile.evolutionRank + 1) })}
          </p>
          {!isMaxEvo && (
            <div className="mt-1 text-[11px] font-bold text-sky-300">
              {t("skillsEvoReq", {
                need: profile.nextEvolutionMinLevel,
                cur: profile.level,
                cost: profile.nextEvolutionCost,
              })}
            </div>
          )}
        </div>
        {!isMaxEvo && (
          <button
            type="button"
            disabled={!canEvolve}
            onClick={() =>
              run(onEvolveCharacter, evolutionRankTitle(profile.evolutionRank + 1), "level_up")
            }
            className="ra-btn-pill ra-btn-gold flex items-center gap-1.5 px-5 py-2 text-xs disabled:opacity-45"
          >
            <Sparkles className="h-4 w-4" />
            {t("skillsEvoBtn", { cost: profile.nextEvolutionCost })}
          </button>
        )}
      </div>

      {/* First point mandatory unlock gate */}
      {!profile.skillTreeUnlocked && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-amber-400 bg-amber-950/60 p-4">
          <div className="flex items-center gap-3">
            <Lock className="h-6 w-6 text-amber-300" />
            <div>
              <div className="text-sm font-black uppercase text-amber-200">
                {t("skillsUnlockTitle")}
              </div>
              <div className="text-xs text-amber-100/85">{t("skillsUnlockDesc")}</div>
            </div>
          </div>
          <button
            type="button"
            disabled={busy || profile.skillPoints < 1}
            onClick={() => run(onUnlockTree, t("skillsUnlockTitle"), "level_up")}
            className="ra-btn-pill ra-btn-gold px-5 py-2 text-xs disabled:opacity-50"
          >
            {t("skillsUnlockBtn")}
          </button>
        </div>
      )}

      {feedback && (
        <div className="mb-3 rounded border border-emerald-400/70 bg-emerald-950/60 px-3 py-2 text-center text-xs font-bold text-emerald-200">
          {feedback}
        </div>
      )}

      {/* Exact 6 fixed renewable slots */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {SKILL_SLOTS.map((slot) => {
          const isToriLocked = slot.id === "tori_kyo" && profile.level < TORI_KYO_MIN_LEVEL;
          const canBuy =
            profile.skillTreeUnlocked && profile.skillPoints >= 1 && !isToriLocked && !busy;
          return (
            <div
              key={slot.id}
              className="flex flex-col justify-between rounded-lg border-2 bg-slate-900/90 p-3"
              style={{ borderColor: isToriLocked ? "#475569" : slot.accent }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-sm font-black uppercase" style={{ color: slot.accent }}>
                    {slot.label}
                  </span>
                  {isToriLocked && <Lock className="h-4 w-4 text-slate-400" />}
                </div>
                <p className="mt-1 text-xs text-slate-300">{slot.shortDesc}</p>
                <div className="mt-2 rounded bg-slate-950/80 px-2 py-1 text-[11px] font-bold text-white">
                  {currentValueFor(slot.id)}
                </div>
              </div>

              {slot.id === "armes" && (
                <select
                  value={selectedWeapon}
                  onChange={(e) => setSelectedWeapon(e.target.value as UnlockableWeaponId)}
                  className="mt-2 w-full rounded border border-purple-400/60 bg-slate-950 px-2 py-1 text-xs text-white"
                >
                  {WEAPON_ORDER.map((wId) => (
                    <option key={wId} value={wId}>
                      {`${WEAPONS[wId].name} (${t("skillsMastery")} ${profile.weaponMastery[wId] ?? 0})`}
                    </option>
                  ))}
                </select>
              )}

              <button
                type="button"
                disabled={!canBuy}
                onClick={() =>
                  run(
                    () => onUpgradeSlot(slot.id, slot.id === "armes" ? selectedWeapon : undefined),
                    slot.label,
                  )
                }
                className="ra-btn-pill ra-btn-green mt-3 w-full py-1.5 text-[11px] disabled:opacity-40"
              >
                {isToriLocked ? `${t("levelLabel")} ${TORI_KYO_MIN_LEVEL}` : t("skillsBuyPt")}
              </button>
            </div>
          );
        })}
      </div>

      {/* 3 Evolving Combat Passives */}
      <div className="mt-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-black uppercase text-amber-300">
          <Flame className="h-4 w-4" /> {t("skillsPassivesTitle")}
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {PASSIVE_SKILLS.map((ps) => {
            const lvl = passiveLevelFor(ps.id);
            const maxed = lvl >= ps.maxLevel;
            const canBuy = profile.skillTreeUnlocked && profile.skillPoints >= 1 && !maxed && !busy;
            return (
              <div
                key={ps.id}
                className="flex flex-col justify-between rounded-lg border-2 bg-slate-950/85 p-3"
                style={{ borderColor: ps.accent }}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black uppercase" style={{ color: ps.accent }}>
                      {ps.label}
                    </span>
                    <span className="text-[11px] font-black text-white">
                      {`${lvl}/${ps.maxLevel}`}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-300">{ps.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={!canBuy}
                  onClick={() => run(() => onUpgradePassive(ps.id), ps.label)}
                  className="ra-btn-pill ra-btn-violet mt-3 w-full py-1 text-[11px] disabled:opacity-40"
                >
                  {maxed ? t("skillsMax") : t("skillsUpgradePt")}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Weapons mastery & equip section */}
      <div className="mt-5">
        <div className="mb-2 flex items-center gap-2 text-sm font-black uppercase text-purple-300">
          <Swords className="h-4 w-4" /> {t("skillsWeaponsTitle")}
        </div>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {WEAPON_ORDER.map((wId) => {
            const w = WEAPONS[wId];
            const lvl = profile.weaponMastery[wId] ?? 0;
            const equipped = profile.equippedWeapon === wId;
            return (
              <div
                key={wId}
                className={`rounded-lg border-2 p-2.5 ${
                  equipped ? "border-lime-400 bg-lime-950/30" : "border-slate-700 bg-slate-950/70"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-white">{w.name}</span>
                  <span className="text-[10px] font-bold text-amber-300">
                    {`${t("levelLabel")} ${lvl}`}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-300">{w.comboName}</p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[10px] font-bold text-orange-300">
                    {`+${w.damageBonus} ${t("skillsDamage")}`}
                  </span>
                  <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                    {t("weaponRangeLabel", { px: w.range })}
                  </span>
                  {w.speedBonus > 0 && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      {t("weaponSpeedLabel", { spd: w.speedBonus })}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-end">
                  {lvl > 0 ? (
                    <button
                      type="button"
                      disabled={busy || equipped}
                      onClick={() => run(() => onEquipWeapon(wId), w.shortName)}
                      className="inline-flex items-center gap-1 rounded bg-purple-600/40 px-2 py-0.5 text-[10px] font-bold text-purple-100 disabled:opacity-60"
                    >
                      {equipped && <ShieldCheck className="h-3 w-3" />}
                      {equipped ? t("equipped") : t("equip")}
                    </button>
                  ) : (
                    <span className="text-[10px] text-slate-500">{t("locked")}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-5 flex justify-end">
        <button
          type="button"
          onClick={() => {
            dragonPixelAudio.playSfx("ui_select", { volume: 0.45 });
            onClose();
          }}
          className="ra-btn-pill ra-btn-silver px-5 py-2 text-xs"
        >
          {t("back")}
        </button>
      </div>
    </div>
  );
}

function StatBadge({ label, value, accent }: { label: string; value: string; accent: string }) {
  return (
    <div
      className="rounded-lg border-2 bg-slate-950/80 px-3 py-2 text-center"
      style={{ borderColor: accent }}
    >
      <div className="text-[10px] font-bold uppercase text-slate-400">{label}</div>
      <div className="text-sm font-black" style={{ color: accent }}>
        {value}
      </div>
    </div>
  );
}
