/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
import Link from "next/link";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { DomainBar } from "@/components/kit";
import { PageShell } from "@aphrody/shenron-ui/layout/PageShell";
import { UserNav } from "@/components/user/UserNav";
import { T, TNumber } from "@/components/T";
import { Zeni } from "@/components/Zeni";
import { ContinueRail } from "@/components/history/ContinueRail";
import { GatedWrap } from "@/components/GatedLink";
import { SectionUnavailable } from "@/components/wiki/SectionUnavailable";
import { readPublicProfileActivity } from "@/lib/account-data";
import { getMemberContributions, type MemberContributions } from "@/lib/contributors";
import { MemberLedger } from "@/components/contest/MemberLedger";
import { getProfileCardUrl } from "@/lib/assets";
import { Avatar } from "@/components/Avatar";
import { discordDefaultAvatarUrl } from "@aphrody/shenron-config/public-urls";
import { getShenronUserResult, xpProgressPercent } from "@/lib/shenron";
import { getSessionUser } from "@/lib/session";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { ProfileCardCustomizer } from "@/components/profile/ProfileCardCustomizer";
import { ProfileCuratedLoadout } from "@/components/profile/ProfileCuratedLoadout";
import { ProfileDokkanBox } from "@/components/profile/ProfileDokkanBox";
import { ProfileFavoriteCharacters } from "@/components/profile/ProfileFavoriteCharacters";
import {
  ProfileTabsHub,
  type ResolvedAchievementItem,
  type ResolvedEquippedSlot,
  type ResolvedProfileInventoryItem,
} from "@/components/profile/ProfileTabsHub";
import { ProfileSocialBar, type ViewerDuelPreview } from "@/components/community/ProfileSocialBar";
import { readProfileCharacters } from "@/lib/profile-characters-db";
import { readProfileLoadout } from "@/lib/profile-loadout-db";
import {
  readFreshEquippedFromDb,
  readMemberNextFormMilestone,
  readMergedShopCatalogFromDb,
  readProfileCardPrefs,
} from "@/lib/profile-card-studio-db";
import {
  CANON_CARD_QUOTES,
  RARITY_META,
  detectFormAuraVariant,
  rarityForPrice,
  resolveShopColorVisual,
} from "@/lib/profile-card-media";
import { RARITY_SORT_ORDER } from "@/lib/shop-daily-rotation";
import { PROFILE_CARD_THEMES } from "@/lib/profile-card-svg";
import { RACE_WAR_META, normalizeRaceKey } from "@/lib/community";
import { readMemberCommunityState } from "@/lib/community-db";
import {
  QUIZ_SUBJECTS,
  knowledgeRankTitle,
  readMemberKnowledgeRating,
} from "@/lib/knowledge-quiz-db";
import { readMemberGameShowcase } from "@/lib/game-profile";
import { encodeTeamShare } from "@/lib/game-extras";
import { TierlistView } from "@/components/tierlist/TierlistView";
import { listPublicTierlistsByDiscordId } from "@/lib/tierlists";
import { getVipTierByDiscordId, type VipTierLevel } from "@/lib/vip-entitlements";
import { VipBadge } from "@/components/stripe/VipBadge";

export const dynamic = "force-dynamic";
/** A count in the reader's language, like the `<T>` text around it. */
const fmt = (n: number | null | undefined) => (
  <TNumber value={typeof n === "number" && Number.isFinite(n) ? n : 0} />
);

/**
 * Un identifiant Discord est un flocon strictement numérique. On l'exige AVANT
 * d'appeler l'API du bot : `getShenronUserResult` interpole le segment tel quel
 * dans `…/api/public/user/<id>`, et un segment comme `../admin` y serait
 * normalisé par `fetch` en remontée de chemin vers une autre route de l'API.
 */
const ID_DISCORD = /^\d{5,25}$/;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!ID_DISCORD.test(id)) return { title: "Profil introuvable", robots: { index: false } };
  const res = await getShenronUserResult(id);
  const username = res.status === "ok" ? res.user.username : null;
  const cardOgUrl = `https://dragonballfr.com/api/profile-card/${encodeURIComponent(id)}`;
  const title = username ? `Profil de ${username}` : "Profil de membre";
  const description = username
    ? `Niveau, statistiques et carte officielle de ${username} sur Dragon Ball France.`
    : "Profil d'un membre Dragon Ball France.";
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: [{ url: cardOgUrl, width: 1000, height: 360, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [cardOgUrl],
    },
    robots: { index: false, follow: true },
  };
}

export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ member?: string; compare?: string }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (!ID_DISCORD.test(id)) notFound();
  const memberView = query.member === "1";
  const compareId =
    typeof query.compare === "string" && ID_DISCORD.test(query.compare) ? query.compare : null;
  const [
    result,
    siteActivity,
    ledger,
    viewer,
    profileTierlists,
    communityState,
    knowledgeRating,
    gameShowcase,
    vipTier,
  ] = await Promise.all([
    getShenronUserResult(id),
    readPublicProfileActivity(id).catch(() => null),
    // Registre public des notes : c'est lui qui rend le concours arbitrable
    // (on peut relire fiche par fiche ce qu'un membre a réellement écrit).
    getMemberContributions(id, { limit: 200 }).catch(() => null as MemberContributions | null),
    getSessionUser().catch(() => null),
    listPublicTierlistsByDiscordId(id, 12).catch(() => ({
      lists: [],
      likeCounts: {} as Record<string, number>,
      totalCount: 0,
    })),
    readMemberCommunityState(id).catch(() => null),
    readMemberKnowledgeRating(id).catch(() => null),
    readMemberGameShowcase(id).catch(() => null),
    getVipTierByDiscordId(id).catch(() => null as VipTierLevel | null),
  ]);
  const profileCharacters = await readProfileCharacters(id).catch(() => ({
    favorites: [],
    hatedList: [],
    favorite: null,
    hated: null,
  }));
  const profileLoadout = await readProfileLoadout(id).catch(() => ({
    favoriteSaga: null,
    signatureTechnique: null,
    pinnedAchievements: [],
  }));
  const freshEquipped = await readFreshEquippedFromDb(id).catch(() => null);
  const cardPrefs = await readProfileCardPrefs(id).catch(() => null);
  const shopCatalog = await readMergedShopCatalogFromDb().catch(() => []);
  const memberRaceRow = await db
    .execute(sql`SELECT race, clock_timestamp() AS _fresh FROM bot.users WHERE id = ${id} LIMIT 1`)
    .then((raw) => {
      const rows = Array.isArray(raw)
        ? (raw as Array<{ race?: string | null }>)
        : raw &&
            typeof raw === "object" &&
            "rows" in raw &&
            Array.isArray((raw as { rows: unknown }).rows)
          ? (raw as { rows: Array<{ race?: string | null }> }).rows
          : [];
      return rows[0]?.race?.trim() || null;
    })
    .catch(() => null);

  let viewerPreview: ViewerDuelPreview | null = null;
  if (viewer?.discordId && viewer.discordId !== id) {
    const viewerChars = await readProfileCharacters(viewer.discordId).catch(() => ({
      favorites: [],
      hatedList: [],
      favorite: null,
      hated: null,
    }));
    const viewerUserRes = await getShenronUserResult(viewer.discordId).catch(() => null);
    if (viewerUserRes && viewerUserRes.status === "ok") {
      viewerPreview = {
        id: viewer.discordId,
        username: viewerUserRes.user.username || viewer.user?.username || "Moi",
        avatarUrl:
          viewerUserRes.user.avatarUrl ||
          discordDefaultAvatarUrl(viewer.discordId) ||
          "https://cdn.discordapp.com/embed/avatars/0.png",
        xp: viewerUserRes.user.xp ?? 0,
        zeni: viewerUserRes.user.zeni ?? 0,
        characters: viewerChars,
      };
    }
  }
  const isOwner = viewer?.discordId === id;
  const ownProfile = memberView && isOwner;
  if (result.status === "unavailable") {
    if (ownProfile && viewer?.user) {
      return (
        <PageShell rhythm="tight">
          <div>
            <UserNav />
            <h1 className="mt-6 break-words text-3xl font-semibold">{viewer.user.username}</h1>
            <section
              className="mt-6 rounded-2xl border border-border bg-card p-5"
              aria-labelledby="community-profile-status"
            >
              <h2 id="community-profile-status" className="font-semibold">
                <T k="profile.unavailableTitle" />
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                <T k="profile.unavailableMessage" />
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
              >
                <T k="profile.accountLink" />
              </Link>
            </section>
            <ContinueRail
              titleKey="history.resumeWith"
              titleValues={{ name: viewer.user.username }}
              className="mt-8"
            />
            <ProfileTierlists data={profileTierlists} isOwner={isOwner} />
            <MemberLibrary />
          </div>
        </PageShell>
      );
    }
    const unavailable = (
      <SectionUnavailable
        title={<T k="profile.unavailableTitle" />}
        message={<T k="profile.unavailableMessage" />}
        links={[
          { href: "/leaderboard", label: <T k="profile.leaderboardLink" /> },
          { href: "/", label: <T k="profile.homeLink" /> },
        ]}
      />
    );
    return unavailable;
  }
  if (result.status === "absent") {
    if (!ownProfile || !viewer?.user) notFound();
    return (
      <PageShell rhythm="tight">
        <div>
          <UserNav />
          <h1 className="mt-6 break-words text-3xl font-semibold">{viewer.user.username}</h1>
          <section
            className="mt-6 rounded-2xl border border-border bg-card p-5"
            aria-labelledby="community-profile-status"
          >
            <h2 id="community-profile-status" className="font-semibold">
              <T k="profile.communityMissingTitle" />
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              <T k="profile.communityMissingMessage" />
            </p>
            <Link
              href="/dashboard"
              className="mt-4 inline-flex min-h-11 items-center rounded-md border border-border px-4 text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              <T k="profile.accountLink" />
            </Link>
          </section>
          <ContinueRail
            titleKey="history.resumeWith"
            titleValues={{ name: viewer.user.username }}
            className="mt-8"
          />
          <ProfileTierlists data={profileTierlists} isOwner={isOwner} />
          <MemberLibrary />
        </div>
      </PageShell>
    );
  }
  const user = result.user;
  const nextFormMilestone = await readMemberNextFormMilestone({
    race: memberRaceRow,
    xp: user.xp ?? 0,
    level: user.level ?? 0,
  }).catch(() => null);
  const username = user.username || "Guerrier inconnu";
  const avatar = user.avatarUrl || discordDefaultAvatarUrl(id);
  const cardUrl = getProfileCardUrl(id);
  const equipped = freshEquipped ?? {
    card: user.equipped?.card ?? null,
    badge: user.equipped?.badge ?? null,
    color: user.equipped?.color ?? null,
    title: user.equipped?.title ?? null,
    banner: user.equipped?.banner ?? null,
  };
  const progress = xpProgressPercent(user.xpProgress);
  const raceMeta = memberRaceRow ? (RACE_WAR_META[normalizeRaceKey(memberRaceRow)] ?? null) : null;
  const equippedQuote = cardPrefs?.style.quoteId
    ? (CANON_CARD_QUOTES.find((q) => q.id === cardPrefs.style.quoteId) ?? null)
    : null;

  const catalogByKey = new Map(shopCatalog.map((item) => [`${item.type}:${item.key}`, item]));
  const findShopItem = (type: string, key: string | null | undefined) => {
    if (!key) return null;
    const direct = catalogByKey.get(`${type}:${key}`);
    if (direct) return direct;
    if (type === "card") {
      return catalogByKey.get(`card:card_${key.replace(/^card_/, "")}`) ?? null;
    }
    if (type === "quote") {
      return catalogByKey.get(`quote:quote_${key.replace(/^quote_/, "")}`) ?? null;
    }
    return null;
  };

  const equippedColorItem = findShopItem("color", equipped.color);
  const equippedColorVisual = equipped.color
    ? resolveShopColorVisual(
        equipped.color,
        equippedColorItem?.name ?? equipped.color,
        equippedColorItem?.roleColor ?? null,
      )
    : null;

  const HEX_RE = /^#[0-9a-fA-F]{6}$/;
  const accentHex =
    (equippedColorVisual?.hex && HEX_RE.test(equippedColorVisual.hex)
      ? equippedColorVisual.hex
      : null) ??
    (user.topRole?.color && HEX_RE.test(user.topRole.color) ? user.topRole.color : null) ??
    (raceMeta?.color && HEX_RE.test(raceMeta.color) ? raceMeta.color : null) ??
    (vipTier ? "#FACC15" : "#F38418");

  const resolveEquippedLabel = (type: string, key: string | null | undefined): string | null => {
    if (!key) return null;
    const hit = findShopItem(type, key);
    if (hit) return hit.name;
    if (type === "card") {
      const theme = PROFILE_CARD_THEMES[key.replace(/^card_/, "")];
      if (theme) return theme.label;
    }
    return key
      .replace(/^(card_|title_|badge_|banner_|quote_|couleur_|color_)/, "")
      .replace(/_/g, " ");
  };

  const equippedSlots: ResolvedEquippedSlot[] = [
    {
      slotKey: "card",
      labelKey: "gearCard",
      valueLabel: resolveEquippedLabel("card", equipped.card),
    },
    {
      slotKey: "banner",
      labelKey: "gearBanner",
      valueLabel: resolveEquippedLabel("banner", equipped.banner),
    },
    {
      slotKey: "title",
      labelKey: "gearTitleItem",
      valueLabel: resolveEquippedLabel("title", equipped.title),
    },
    {
      slotKey: "color",
      labelKey: "gearColor",
      valueLabel: resolveEquippedLabel("color", equipped.color),
      swatchHex: equippedColorVisual?.hex ?? null,
      swatchGradient: equippedColorVisual?.gradient ?? null,
    },
    {
      slotKey: "badge",
      labelKey: "gearBadge",
      valueLabel: resolveEquippedLabel("badge", equipped.badge),
    },
  ];

  const seenInv = new Set<string>();
  const inventoryItems: ResolvedProfileInventoryItem[] = (user.inventory ?? [])
    .filter((item) => {
      const k = `${item.type}:${item.key}`;
      if (seenInv.has(k)) return false;
      seenInv.add(k);
      return true;
    })
    .map((item) => {
      const hit = findShopItem(item.type, item.key);
      const quoteHit =
        item.type === "quote"
          ? CANON_CARD_QUOTES.find((q) => q.key === item.key || q.id === item.key)
          : null;
      const label =
        hit?.name ?? quoteHit?.text ?? resolveEquippedLabel(item.type, item.key) ?? item.key;
      const rarity = hit?.rarity ?? (quoteHit ? rarityForPrice(quoteHit.price) : "common");
      const colorVis =
        item.type === "color"
          ? resolveShopColorVisual(item.key, label, hit?.roleColor ?? null)
          : null;
      return {
        key: item.key,
        type: item.type,
        label,
        rarity: rarity in RARITY_META ? rarity : "common",
        swatchHex: colorVis?.hex ?? null,
        swatchGradient: colorVis?.gradient ?? null,
      };
    })
    .toSorted(
      (a, b) =>
        (RARITY_SORT_ORDER[b.rarity] ?? 0) - (RARITY_SORT_ORDER[a.rarity] ?? 0) ||
        a.label.localeCompare(b.label),
    );

  const seenAch = new Set<string>();
  const achievements: ResolvedAchievementItem[] = (user.achievements ?? [])
    .filter((ach) => {
      if (seenAch.has(ach.code)) return false;
      seenAch.add(ach.code);
      return true;
    })
    .map((ach) => ({
      code: ach.code,
      label: ach.code
        .replace(/[_-]+/g, " ")
        .toLowerCase()
        .replace(/\b\w/g, (ch) => ch.toUpperCase()),
    }));

  const pinnedAchievementItems = profileLoadout.pinnedAchievements
    .map((code) => achievements.find((a) => a.code === code))
    .filter((a): a is ResolvedAchievementItem => Boolean(a));

  const formAuraVariant = detectFormAuraVariant(nextFormMilestone?.currentForm?.roleName);
  const avatarAuraClass =
    formAuraVariant !== "none" ? `profile-form-aura-${formAuraVariant}` : "profile-aura-pulse";

  const evaluatedQuizSubjects =
    knowledgeRating && knowledgeRating.totalAnswered > 0
      ? QUIZ_SUBJECTS.map((meta) => ({
          meta,
          stat: knowledgeRating.subjects[meta.id],
        })).filter((entry) => entry.stat && entry.stat.answered > 0)
      : [];

  const initialEquippedKeys: Record<string, string | null> = {
    card: equipped.card ?? null,
    badge: equipped.badge ?? null,
    color: equipped.color ?? null,
    title: equipped.title ?? null,
    banner: equipped.banner ?? null,
    quote: cardPrefs?.style.quoteId ?? null,
  };

  const heroStats: Array<{
    key: string;
    value: ReactNode;
    accentClass: string;
  }> = [
    {
      key: "profile.statXp",
      value: fmt(user.xp),
      accentClass: "border-cyan-400/25 bg-cyan-500/10 text-cyan-200",
    },
    {
      key: "profile.statZeni",
      value: <Zeni key="zeni" value={user.zeni} />,
      accentClass: "border-amber-400/25 bg-amber-500/10 text-amber-200",
    },
    {
      key: "profile.statAchievements",
      value: fmt(user.achievements?.length),
      accentClass: "border-fuchsia-400/25 bg-fuchsia-500/10 text-fuchsia-200",
    },
    {
      key: "profile.statItems",
      value: fmt(user.inventory?.length),
      accentClass: "border-violet-400/25 bg-violet-500/10 text-violet-200",
    },
  ];

  const overviewNode = (
    <div className="space-y-4">
      {/* Owner Daily Quests & Weekly Dragon Balls Mini-Ribbon */}
      {isOwner && communityState && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dbz-orange/30 bg-gradient-to-r from-dbz-orange/14 via-black/50 to-amber-500/12 px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="rounded-full border border-dbz-orange/45 bg-dbz-orange/20 px-2.5 py-1 font-black text-dbz-amber">
              <T k="profile.dailyStreakChip" values={{ days: communityState.streak }} />
            </span>
            <span className="font-semibold text-white/80">
              <T
                k="profile.dailyQuestsChip"
                values={{
                  done: communityState.quests.filter((q) => q.completed).length,
                  total: communityState.quests.length,
                }}
              />
            </span>
            <div className="flex items-center gap-1">
              <span className="sr-only">
                <T k="uiInline.dragon_balls_label" />
              </span>
              {[1, 2, 3, 4, 5, 6, 7].map((ball) => {
                const ownedBall = communityState.dragonBalls.collected.includes(ball);
                return (
                  <span
                    key={ball}
                    className={`flex h-5 w-5 items-center justify-center rounded-full border text-[9px] font-black ${
                      ownedBall
                        ? "border-amber-300 bg-gradient-to-br from-amber-300 to-orange-500 text-black shadow-[0_0_8px_rgba(251,191,36,0.5)]"
                        : "border-white/15 bg-black/50 text-white/30"
                    }`}
                  >
                    {ball}
                  </span>
                );
              })}
            </div>
          </div>
          <Link
            href="/community"
            className="rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200 transition hover:bg-amber-500 hover:text-black"
          >
            <T k="profile.openSanctuaryCta" />
          </Link>
        </div>
      )}

      {knowledgeRating && knowledgeRating.totalAnswered > 0 ? (
        <div className="space-y-3 rounded-2xl border border-amber-400/35 bg-gradient-to-r from-amber-500/15 via-black/45 to-cyan-500/12 p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-2xl border border-amber-400/50 bg-black/75 shadow-[0_0_20px_rgba(251,191,36,0.2)]">
                <span className="font-saiyan text-2xl leading-none text-amber-300">
                  {knowledgeRating.score10.toFixed(1)}
                </span>
                <span className="text-[10px] font-bold text-white/55">
                  <T k="profile.knowledgeOutOf10" />
                </span>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
                  <T k="profile.knowledgeTitle" />
                </p>
                <p className="text-sm font-extrabold text-white">
                  {knowledgeRankTitle(knowledgeRating.score10)}
                </p>
                <p className="text-xs text-white/65">
                  <T
                    k="profile.knowledgeSummary"
                    values={{
                      correct: knowledgeRating.totalCorrect,
                      total: knowledgeRating.totalAnswered,
                      pct: Math.round(
                        (knowledgeRating.totalCorrect / knowledgeRating.totalAnswered) * 100,
                      ),
                      streak: knowledgeRating.bestStreak,
                      traps: knowledgeRating.trapsMastered,
                    }}
                  />
                </p>
              </div>
            </div>
            <Link
              href="/quiz"
              className="inline-flex min-h-10 items-center rounded-xl border border-amber-400/45 bg-amber-500/15 px-3.5 text-xs font-bold text-amber-200 transition hover:bg-amber-500/30"
            >
              <T k="profile.knowledgeCta" />
            </Link>
          </div>
          {evaluatedQuizSubjects.length > 0 && (
            <div className="grid grid-cols-2 gap-2 border-t border-white/10 pt-3 sm:grid-cols-3 lg:grid-cols-5">
              {evaluatedQuizSubjects.map(({ meta, stat }) => (
                <div
                  key={meta.id}
                  className="rounded-xl border border-white/10 bg-black/40 px-2.5 py-2"
                >
                  <div className="flex items-center justify-between gap-1 text-[10px]">
                    <span className="truncate font-bold text-white/75">{meta.shortLabel}</span>
                    <span className="font-mono font-extrabold text-amber-200">
                      {stat.score10.toFixed(1)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/70">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-cyan-300"
                      style={{
                        width: `${Math.min(100, Math.max(6, Math.round(stat.score10 * 10)))}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : isOwner ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/25 bg-gradient-to-r from-amber-500/10 to-black/40 p-4">
          <div>
            <p className="text-xs font-bold text-white">
              <T k="profile.knowledgeEmptyTitle" />
            </p>
            <p className="mt-0.5 text-[11px] text-white/55">
              <T k="profile.knowledgeEmptyBody" />
            </p>
          </div>
          <Link
            href="/quiz"
            className="inline-flex min-h-10 items-center rounded-xl bg-dbz-orange px-3.5 text-xs font-extrabold text-black transition hover:bg-amber-400"
          >
            <T k="profile.knowledgeCta" />
          </Link>
        </div>
      ) : null}

      {gameShowcase && (gameShowcase.legends || gameShowcase.dokkan) && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {gameShowcase.legends && (
            <div className="space-y-2 rounded-2xl border border-amber-400/30 bg-gradient-to-br from-amber-500/14 to-black/55 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                  <T k="profile.legendsBoxTitle" />
                </span>
                <span className="text-xs font-extrabold text-white">
                  {gameShowcase.legends.ownedCount} / 721
                </span>
              </div>
              <p className="text-[11px] text-white/70">
                <T
                  k="profile.legendsBoxDetail"
                  values={{
                    maxed: gameShowcase.legends.maxedCount,
                    team: gameShowcase.legends.favoriteTeam
                      ? ` · ${gameShowcase.legends.favoriteTeam.name}`
                      : "",
                  }}
                />
              </p>
              <Link
                href={
                  gameShowcase.legends.favoriteTeam
                    ? `/legends?team=${encodeTeamShare({
                        name: gameShowcase.legends.favoriteTeam.name,
                        slots: gameShowcase.legends.favoriteTeam.slotIds,
                      })}`
                    : "/legends"
                }
                className="inline-flex min-h-9 items-center rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 text-[11px] font-bold text-amber-200 hover:bg-amber-500/25"
              >
                <T
                  k={
                    gameShowcase.legends.favoriteTeam
                      ? "profile.gameImportTeam"
                      : "profile.gameSeeLegends"
                  }
                />
              </Link>
            </div>
          )}
          {gameShowcase.dokkan && (
            <div className="space-y-2 rounded-2xl border border-red-400/30 bg-gradient-to-br from-red-500/14 to-black/55 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-black uppercase tracking-wider text-red-300">
                  <T k="profile.dokkanBoxTitle" />
                </span>
                <span className="text-xs font-extrabold text-white">
                  {gameShowcase.dokkan.ownedCount} / 1 385
                </span>
              </div>
              <p className="text-[11px] text-white/70">
                <T
                  k="profile.dokkanBoxDetail"
                  values={{
                    rainbow: gameShowcase.dokkan.rainbowCount,
                    team: gameShowcase.dokkan.favoriteTeam
                      ? ` · ${gameShowcase.dokkan.favoriteTeam.name}`
                      : "",
                  }}
                />
              </p>
              <Link
                href={
                  gameShowcase.dokkan.favoriteTeam
                    ? `/dokkan?team=${encodeTeamShare({
                        name: gameShowcase.dokkan.favoriteTeam.name,
                        slots: gameShowcase.dokkan.favoriteTeam.slotIds,
                        memoryId: gameShowcase.dokkan.favoriteTeam.supportMemoryId,
                      })}`
                    : "/dokkan"
                }
                className="inline-flex min-h-9 items-center rounded-xl border border-red-400/40 bg-red-500/15 px-3 text-[11px] font-bold text-red-200 hover:bg-red-500/25"
              >
                <T
                  k={
                    gameShowcase.dokkan.favoriteTeam
                      ? "profile.gameImportTeam"
                      : "profile.gameSeeDokkan"
                  }
                />
              </Link>
            </div>
          )}
        </div>
      )}

      {communityState && communityState.receivedGifts.length > 0 && (
        <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-r from-amber-500/10 to-fuchsia-500/8 p-4">
          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
            <T
              k="profile.receivedGiftsTitle"
              values={{ count: communityState.receivedGifts.length }}
            />
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {communityState.receivedGifts.slice(0, 6).map((g, idx) => (
              <span
                key={`${g.itemKey}-${idx}`}
                className="rounded-xl border border-white/12 bg-black/45 px-3 py-1.5 text-xs text-zinc-200"
              >
                <T
                  k="profile.receivedGiftItem"
                  values={{
                    item: <strong className="text-amber-200">{g.itemName}</strong>,
                    from: g.fromName,
                    message: g.message ? ` — « ${g.message} »` : "",
                  }}
                />
              </span>
            ))}
          </div>
        </div>
      )}

      {ownProfile && (
        <div className="space-y-5">
          <ContinueRail
            titleKey="history.resumeWith"
            titleValues={{ name: username }}
            className="mt-0"
          />
          <MemberLibrary />
        </div>
      )}
    </div>
  );

  const activityNode = (
    <div className="space-y-5">
      {siteActivity && <SiteActivity activity={siteActivity} omitTierlists />}
      <ProfileTierlists data={profileTierlists} isOwner={isOwner} compactMargin />
    </div>
  );

  const ledgerTotal = ledger ? ledger.counts.ratings + ledger.counts.comments : 0;
  const contributionCount = ledgerTotal || (siteActivity?.counts.contributions ?? 0);

  return (
    <PageShell rhythm="tight">
      <div>
        {ownProfile && <UserNav />}
        {/* Pont staff : ouvrir le dossier d'intégrité de CE membre (concours). */}
        <DomainBar
          domain="rankings"
          actions={[{ href: `/admin/contests?member=${id}`, label: "Dossier concours du membre" }]}
          className="mb-4"
        />

        {/* Panoramic Dynamic Hero Sanctuary */}
        <section
          className="relative overflow-hidden rounded-[2rem] border bg-[#110f12] shadow-[0_24px_80px_rgba(0,0,0,.5)]"
          style={{
            borderColor: `${accentHex}55`,
            boxShadow: `0 24px 72px rgba(0,0,0,0.48), 0 0 60px ${accentHex}1c`,
          }}
        >
          {/* Ambient panoramic card backdrop + #1 Favorite Character watermark + dynamic Ki gradients */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden>
            <img
              src={cardUrl}
              alt=""
              className="h-full w-full scale-110 object-cover opacity-20 blur-2xl saturate-150"
            />
            {profileCharacters.favorite?.image && (
              <img
                src={profileCharacters.favorite.image}
                alt=""
                className="absolute -right-6 top-0 hidden h-full w-80 object-cover object-top opacity-[0.14] mix-blend-lighten lg:block"
                style={{
                  maskImage: "linear-gradient(to left, rgba(0,0,0,0.9), transparent 85%)",
                  WebkitMaskImage: "linear-gradient(to left, rgba(0,0,0,0.9), transparent 85%)",
                }}
              />
            )}
            <div
              className="absolute inset-0"
              style={{
                background: `radial-gradient(circle at 12% 20%, ${accentHex}38, transparent 52%), radial-gradient(circle at 88% 15%, rgba(56,189,248,0.18), transparent 48%), linear-gradient(180deg, rgba(12,11,14,0.68), rgba(10,10,13,0.92))`,
              }}
            />
            <span
              className="profile-orb-float absolute left-10 top-10 h-2.5 w-2.5 rounded-full blur-[1px]"
              style={{ backgroundColor: accentHex }}
            />
            <span
              className="profile-orb-float absolute right-1/3 top-6 h-2 w-2 rounded-full bg-cyan-300 blur-[1px]"
              style={{ animationDelay: "1.4s" }}
            />
            <span
              className="profile-orb-float absolute bottom-12 right-14 h-3 w-3 rounded-full bg-amber-300/80 blur-[1px]"
              style={{ animationDelay: "2.6s" }}
            />
          </div>

          <div className="relative p-5 md:p-7">
            {/* Compact Identity Header Bar */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/10 pb-5">
              <div className="min-w-0 flex-1">
                <p
                  className="font-scouter text-[11px] font-bold uppercase tracking-[.24em]"
                  style={{ color: accentHex }}
                >
                  <T k="profile.eyebrow" />
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-3">
                  <h1 className="break-words font-saiyan text-4xl leading-none text-white md:text-5xl">
                    {username}
                  </h1>
                  {raceMeta && (
                    <span
                      className="rounded-full border px-3 py-1 text-[11px] font-black uppercase tracking-wider"
                      style={{
                        borderColor: `${raceMeta.color}80`,
                        backgroundColor: `${raceMeta.color}22`,
                        color: raceMeta.color,
                      }}
                    >
                      {raceMeta.label}
                    </span>
                  )}
                </div>
                <ProfileBadges
                  topRole={user.topRole ?? null}
                  contributions={siteActivity?.counts.contributions ?? 0}
                  vipTier={vipTier}
                />
                {pinnedAchievementItems.length > 0 && (
                  <ul className="mt-2 flex flex-wrap items-center gap-1.5">
                    {pinnedAchievementItems.map((ach) => (
                      <li
                        key={ach.code}
                        className="inline-flex items-center gap-1 rounded-full border border-amber-300/40 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-100"
                      >
                        <span>{ach.label}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {equippedQuote && (
                  <p className="mt-2.5 inline-flex max-w-2xl items-center gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-1.5 font-serif text-xs italic text-amber-100/90">
                    <span>{equippedQuote.text}</span>
                    <span className="text-[10px] not-italic text-white/45">
                      {equippedQuote.source}
                    </span>
                  </p>
                )}
                <ProfileCuratedLoadout initialLoadout={profileLoadout} isOwner={isOwner} />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href="/shop"
                  className="rounded-full border border-amber-400/40 bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-200 transition hover:bg-amber-500 hover:text-black"
                >
                  <T k="profile.shop" />
                </Link>
                <Link
                  href="/leaderboard"
                  className="rounded-full border border-white/15 bg-black/40 px-4 py-2 text-xs font-bold text-white/75 transition hover:border-dbz-orange hover:text-white"
                >
                  <T k="profile.leaderboard" />
                </Link>
              </div>
            </div>

            {/* Two-Column Core: Left Warrior Stats + Right 3D Card & Social Bar */}
            <div className="mt-5 grid gap-6 lg:grid-cols-[0.95fr_1.05fr] lg:items-start">
              <div className="flex flex-col justify-between gap-5">
                <div className="flex items-center gap-4 sm:gap-5">
                  <div className="relative shrink-0">
                    <span
                      className={`${avatarAuraClass} pointer-events-none absolute -inset-2.5 rounded-3xl blur-md`}
                      style={
                        formAuraVariant === "none"
                          ? {
                              background: `radial-gradient(circle, ${accentHex}66, transparent 70%)`,
                            }
                          : undefined
                      }
                      aria-hidden
                    />
                    <div
                      className="relative overflow-hidden rounded-2xl border-2"
                      style={{ borderColor: accentHex }}
                    >
                      <Avatar
                        src={avatar}
                        userId={id}
                        size={128}
                        fluid
                        priority
                        className="h-24 w-24 md:h-28 md:w-28"
                      />
                    </div>
                    <span
                      className="absolute -bottom-2.5 -right-2.5 rounded-full border-4 border-[#110f12] px-2.5 py-0.5 text-xs font-black text-black shadow-lg"
                      style={{ backgroundColor: accentHex }}
                    >
                      <T k="profile.levelShort" values={{ level: user.level ?? 0 }} />
                    </span>
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-white/65">
                      <span>
                        {user.xpProgress ? (
                          <T
                            k="profile.toNextLevel"
                            values={{ level: user.xpProgress.nextLevel }}
                          />
                        ) : (
                          <T k="profile.maxLevelReached" />
                        )}
                      </span>
                      <span className="font-mono text-[11px] font-extrabold text-amber-200">
                        {`${user.xpProgress ? Math.round(progress) : 100} %`}
                      </span>
                    </div>
                    <div className="relative mt-2 h-3.5 w-full max-w-sm overflow-hidden rounded-full border border-white/10 bg-black/70">
                      <div
                        className="profile-ki-shimmer relative h-full overflow-hidden rounded-full"
                        style={{
                          width: `${user.xpProgress ? Math.max(4, Math.round(progress)) : 100}%`,
                          background: `linear-gradient(90deg, ${accentHex}, #FACC15)`,
                        }}
                      />
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-white/55">
                      <span>
                        {user.xpProgress ? (
                          <T
                            k="profile.xpOfNext"
                            values={{
                              current: fmt(user.xpProgress.current),
                              next: fmt(user.xpProgress.nextLevelXp),
                            }}
                          />
                        ) : (
                          <T k="profile.maxLevelXpTotal" values={{ xp: fmt(user.xp) }} />
                        )}
                      </span>
                      {user.xpProgress && user.xpProgress.needed > 0 && (
                        <span className="font-bold text-amber-200/90">
                          <T
                            k="profile.nextMilestoneHint"
                            values={{ xp: fmt(user.xpProgress.needed) }}
                          />
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {nextFormMilestone?.nextForm ? (
                  <div
                    className="rounded-2xl border bg-black/45 p-3.5 backdrop-blur-sm"
                    style={{
                      borderColor: `${nextFormMilestone.nextForm.roleColor ?? accentHex}55`,
                      backgroundImage: `linear-gradient(125deg, ${nextFormMilestone.nextForm.roleColor ?? accentHex}1c, rgba(10,10,13,0.72) 65%)`,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className="text-[10px] font-black uppercase tracking-widest"
                        style={{ color: nextFormMilestone.nextForm.roleColor ?? accentHex }}
                      >
                        <T k="profile.nextFormEyebrow" />
                      </span>
                      <span className="rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white/80">
                        <T
                          k="profile.nextFormLevelBadge"
                          values={{ level: nextFormMilestone.nextForm.level }}
                        />
                      </span>
                    </div>
                    <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-2">
                      <p className="text-sm font-black text-white">
                        {nextFormMilestone.currentForm ? (
                          <T
                            k="profile.nextFormTransition"
                            values={{
                              current: nextFormMilestone.currentForm.roleName,
                              next: nextFormMilestone.nextForm.roleName,
                            }}
                          />
                        ) : (
                          nextFormMilestone.nextForm.roleName
                        )}
                      </p>
                      {nextFormMilestone.targetXp !== null && (
                        <span className="text-xs font-extrabold text-amber-200">
                          <T
                            k="profile.nextFormXpRemaining"
                            values={{ xp: fmt(nextFormMilestone.xpRemaining) }}
                          />
                        </span>
                      )}
                    </div>
                    <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/65">
                      <div
                        className="profile-ki-shimmer relative h-full overflow-hidden rounded-full"
                        style={{
                          width: `${Math.max(4, nextFormMilestone.progressPct)}%`,
                          background: `linear-gradient(90deg, ${accentHex}, ${nextFormMilestone.nextForm.roleColor ?? "#FACC15"})`,
                        }}
                      />
                    </div>
                    {nextFormMilestone.targetXp !== null && (
                      <p className="mt-1.5 text-[11px] text-white/55">
                        <T
                          k="profile.nextFormTargetSummary"
                          values={{
                            current: fmt(user.xp),
                            target: fmt(nextFormMilestone.targetXp),
                            pct: nextFormMilestone.progressPct,
                          }}
                        />
                      </p>
                    )}
                    {nextFormMilestone.ladder.length > 1 && (
                      <ol className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
                        {nextFormMilestone.ladder.map((step) => {
                          const isNext = nextFormMilestone.nextForm?.roleId === step.roleId;
                          const isUnlocked =
                            !isNext &&
                            (nextFormMilestone.currentForm
                              ? step.level <= nextFormMilestone.currentForm.level
                              : false);
                          const color = step.roleColor ?? accentHex;
                          return (
                            <li
                              key={`${step.level}-${step.roleId}`}
                              className={`shrink-0 rounded-lg border px-2 py-0.5 text-[10px] font-bold transition ${
                                isNext
                                  ? "animate-pulse bg-white/12 text-white"
                                  : isUnlocked
                                    ? "bg-black/50 text-white/90"
                                    : "border-white/10 bg-black/40 text-white/35"
                              }`}
                              style={
                                isNext || isUnlocked
                                  ? {
                                      borderColor: `${color}${isNext ? "cc" : "66"}`,
                                      color: isNext ? "#FFFFFF" : color,
                                    }
                                  : undefined
                              }
                            >
                              {step.roleName}
                            </li>
                          );
                        })}
                      </ol>
                    )}
                  </div>
                ) : nextFormMilestone?.isMaxForm && nextFormMilestone.currentForm ? (
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border bg-black/45 px-3.5 py-2.5"
                    style={{
                      borderColor: `${nextFormMilestone.currentForm.roleColor ?? "#FACC15"}66`,
                      backgroundImage: `linear-gradient(125deg, ${nextFormMilestone.currentForm.roleColor ?? "#FACC15"}22, rgba(10,10,13,0.72) 65%)`,
                    }}
                  >
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-200">
                      <T k="profile.maxFormReached" />
                    </span>
                    <span
                      className="text-xs font-extrabold"
                      style={{ color: nextFormMilestone.currentForm.roleColor ?? "#FFFFFF" }}
                    >
                      {nextFormMilestone.currentForm.roleName}
                    </span>
                  </div>
                ) : null}

                {user.fusion && (
                  <Link
                    href={`/profile/${user.fusion.partnerId}`}
                    className="inline-flex w-fit items-center gap-2 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 px-4 py-1.5 text-xs font-bold text-fuchsia-200 transition hover:bg-fuchsia-500/25"
                  >
                    <T k="profile.fusionWith" values={{ name: user.fusion.partnerName }} />
                  </Link>
                )}

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {heroStats.map((st) => (
                    <div
                      key={st.key}
                      className={`rounded-xl border p-3 backdrop-blur-sm transition hover:-translate-y-0.5 ${st.accentClass}`}
                    >
                      <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">
                        <T k={st.key} />
                      </p>
                      <p className="mt-1 text-lg font-extrabold text-white">{st.value}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <div className="profile-card-holo rounded-2xl">
                  <ProfileCardCustomizer
                    discordId={id}
                    username={username}
                    initialEquipped={equipped}
                    initialCardUrl={cardUrl}
                    isOwner={isOwner}
                    hasFusion={Boolean(user.fusion)}
                  />
                </div>
                <ProfileSocialBar
                  target={{
                    id,
                    username: username || `Guerrier #${id.slice(-4)}`,
                    avatarUrl:
                      user.avatarUrl ||
                      discordDefaultAvatarUrl(id) ||
                      "https://cdn.discordapp.com/embed/avatars/0.png",
                    xp: user.xp ?? 0,
                    zeni: user.zeni ?? 0,
                    messages: 0,
                    race: memberRaceRow,
                  }}
                  initialKiCount={communityState?.kiReceived ?? 0}
                  initialCompareId={compareId}
                  viewerDiscordId={viewer?.discordId ?? null}
                  targetCharacters={profileCharacters}
                  viewerPreview={viewerPreview}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Compact Top 5 Favorite & Hated Characters Podium */}
        <ProfileFavoriteCharacters initialCharacters={profileCharacters} isOwner={isOwner} />

        {/* Compact Sanctuary Hub (Overview, Dokkan Box, Collection, Activity, Contributions) */}
        <ProfileTabsHub
          accentHex={accentHex}
          isOwner={isOwner}
          overviewNode={overviewNode}
          dokkanNode={
            <ProfileDokkanBox
              owned={gameShowcase?.dokkanBox?.owned ?? {}}
              teams={gameShowcase?.dokkanBox?.teams ?? []}
              crops={gameShowcase?.dokkanBox?.crops}
              isOwner={isOwner}
            />
          }
          showDokkanTab={Boolean(isOwner || gameShowcase?.dokkanBox)}
          dokkanCount={gameShowcase?.dokkan?.ownedCount ?? 0}
          activityNode={activityNode}
          contributionsNode={ledger ? <MemberLedger data={ledger} /> : null}
          hasContributions={Boolean(ledger && ledgerTotal > 0)}
          equippedSlots={equippedSlots}
          initialEquippedKeys={initialEquippedKeys}
          initialPinnedAchievements={profileLoadout.pinnedAchievements}
          inventoryItems={inventoryItems}
          achievements={achievements}
          tierlistCount={profileTierlists.totalCount}
          contributionCount={contributionCount}
        />
      </div>
    </PageShell>
  );
}

type PublicTierlistsData = Awaited<ReturnType<typeof listPublicTierlistsByDiscordId>>;

function ProfileTierlists({
  data,
  isOwner,
  compactMargin = false,
}: {
  data: PublicTierlistsData;
  isOwner: boolean;
  compactMargin?: boolean;
}) {
  if (data.lists.length === 0 && !isOwner) return null;

  return (
    <section
      aria-labelledby="profile-tierlists-title"
      className={`${compactMargin ? "mt-0" : "mt-8"} rounded-3xl border border-white/10 bg-dbz-card p-5 md:p-7`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="profile-tierlists-title" className="font-saiyan text-3xl text-dbz-orange">
            <T k="profile.tierlistsTitle" />
          </h2>
          <p className="mt-1 text-sm text-white/50">
            <T k="profile.tierlistsLead" values={{ count: data.totalCount }} />
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isOwner && (
            <>
              <Link
                href="/tierlists/mine"
                className="rounded-lg border border-white/15 px-3 py-1.5 text-xs font-bold text-white/80 transition-colors hover:border-dbz-amber/50 hover:text-white"
              >
                <T k="tierlists.mine" />
              </Link>
              <Link
                href="/tierlists/new"
                className="rounded-lg bg-gradient-to-r from-dbz-orange to-dbz-amber px-3.5 py-1.5 text-xs font-bold text-black transition-all hover:brightness-110"
              >
                <T k="tierlists.create" />
              </Link>
            </>
          )}
          {!isOwner && (
            <Link
              href="/tierlists"
              className="text-sm font-semibold text-white/60 hover:text-dbz-orange"
            >
              <T k="profile.seeTierlists" />
            </Link>
          )}
        </div>
      </div>

      {data.lists.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-white/15 bg-black/20 p-6 text-center">
          <p className="text-sm text-white/55">
            <T k="profile.tierlistsEmptyOwner" />
          </p>
          <Link
            href="/tierlists/new"
            className="mt-4 inline-flex items-center rounded-xl bg-gradient-to-r from-dbz-orange to-dbz-amber px-5 py-2 text-xs font-bold uppercase tracking-wide text-black transition-all hover:brightness-110"
          >
            <T k="tierlists.createMine" />
          </Link>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {data.lists.map((tl) => {
            const totalItems = tl.tiers.reduce((n, t) => n + t.items.length, 0);
            const likes = data.likeCounts[tl.id] ?? 0;
            return (
              <Link
                key={tl.id}
                href={`/tierlists/${tl.slug}`}
                className="group block rounded-2xl border border-white/10 bg-black/25 p-4 transition-all hover:border-dbz-orange/60 hover:bg-black/35 hover:shadow-[0_10px_28px_rgba(243,132,24,.12)]"
              >
                <div className="mb-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-1.5">
                      {tl.official && (
                        <span className="rounded-full border border-dbz-yellow/40 bg-dbz-yellow/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-yellow">
                          <T k="tierlists.officialBadge" />
                        </span>
                      )}
                      {tl.featured && (
                        <span className="rounded-full border border-dbz-orange/40 bg-dbz-orange/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-dbz-orange">
                          <T k="tierlists.featuredBadge" />
                        </span>
                      )}
                      <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-semibold text-white/60">
                        <T k="tierlists.cardCount" values={{ count: totalItems }} />
                      </span>
                    </div>
                    <h3 className="truncate text-base font-bold text-white transition-colors group-hover:text-dbz-amber">
                      {tl.title}
                    </h3>
                  </div>
                  {likes > 0 && (
                    <span className="shrink-0 rounded-full border border-rose-500/25 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                      ♥ {likes}
                    </span>
                  )}
                </div>
                <TierlistView tiers={tl.tiers} compact />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

type PublicActivity = NonNullable<Awaited<ReturnType<typeof readPublicProfileActivity>>>;

const LIBRARY_LINKS = [
  {
    href: "/wiki/episodes",
    titleKey: "categories.episodes.label",
    textKey: "profile.libraryEpisodesText",
  },
  {
    href: "/wiki/movies",
    titleKey: "categories.films.label",
    textKey: "profile.libraryMoviesText",
  },
  {
    href: "/wiki/manga",
    titleKey: "categories.manga.label",
    textKey: "profile.libraryMangaText",
  },
  {
    href: "/wiki/databooks",
    titleKey: "categories.databooks.label",
    textKey: "profile.libraryDatabooksText",
  },
] as const;

function MemberLibrary() {
  return (
    <section aria-labelledby="library-title" className="mt-8">
      <div className="mb-4 flex items-end justify-between gap-4">
        <div>
          <h2 id="library-title" className="font-saiyan text-3xl text-dbz-orange">
            <T k="profile.libraryTitle" />
          </h2>
          <p className="mt-1 text-sm text-white/45">
            <T k="profile.libraryLead" />
          </p>
        </div>
        <Link
          href="/favorites"
          className="text-sm font-semibold text-white/60 hover:text-dbz-orange"
        >
          <T k="profile.myList" />
        </Link>
      </div>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {LIBRARY_LINKS.map((item) => (
          <li key={item.href}>
            <GatedWrap
              href={item.href}
              className="group flex h-full min-h-32 flex-col justify-end rounded-2xl border border-white/10 bg-[linear-gradient(145deg,rgba(243,132,24,.11),rgba(255,255,255,.025))] p-5 hover:border-dbz-orange/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
            >
              <h3 className="text-lg font-semibold text-white group-hover:text-dbz-orange">
                <T k={item.titleKey} />
              </h3>
              <p className="mt-1 text-sm leading-snug text-white/45">
                <T k={item.textKey} />
              </p>
            </GatedWrap>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SiteActivity({
  activity,
  omitTierlists = false,
}: {
  activity: PublicActivity;
  omitTierlists?: boolean;
}) {
  const showTierlists = !omitTierlists && activity.recentTierlists.length > 0;
  const hasRecent = activity.recentRatings.length > 0 || showTierlists;
  return (
    <section
      aria-labelledby="site-activity-title"
      className="rounded-3xl border border-white/10 bg-dbz-card p-5 md:p-7"
    >
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="site-activity-title" className="font-saiyan text-3xl text-dbz-orange">
            <T k="profile.activityTitle" />
          </h2>
          <p className="mt-1 text-sm text-white/45">
            <T k="profile.activityLead" />
          </p>
        </div>
        <Link
          href="/tierlists"
          className="text-sm font-semibold text-white/60 hover:text-dbz-orange"
        >
          <T k="profile.seeTierlists" />
        </Link>
      </div>
      <dl className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <SiteMetric label={<T k="profile.metricRatings" />} value={activity.counts.ratings} />
        <SiteMetric label={<T k="profile.metricTierlists" />} value={activity.counts.tierlists} />
        <SiteMetric
          label={<T k="profile.metricContributions" />}
          value={activity.counts.contributions}
        />
        <SiteMetric label={<T k="profile.metricComments" />} value={activity.counts.comments} />
      </dl>
      {hasRecent && (
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          {activity.recentRatings.length > 0 && (
            <div>
              <h3 className="text-sm font-semibold text-white/75">
                <T k="profile.recentRatings" />
              </h3>
              <ul className="mt-2 divide-y divide-white/10">
                {activity.recentRatings.map((rating) => (
                  <li key={rating.id}>
                    <Link
                      href={ratingHref(rating.targetType, rating.targetId)}
                      className="flex min-h-11 items-center justify-between gap-4 py-2 text-sm hover:text-dbz-orange"
                    >
                      <span>
                        <T k={ratingKey(rating.targetType)} />
                      </span>
                      <strong className="text-dbz-orange">{rating.score}/10</strong>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {showTierlists && (
            <div>
              <h3 className="text-sm font-semibold text-white/75">
                <T k="profile.recentTierlists" />
              </h3>
              <ul className="mt-2 divide-y divide-white/10">
                {activity.recentTierlists.map((tierlist) => (
                  <li key={tierlist.id}>
                    <Link
                      href={`/tierlists/${tierlist.slug}`}
                      className="flex min-h-11 items-center py-2 text-sm font-medium hover:text-dbz-orange"
                    >
                      {tierlist.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function SiteMetric({ label, value }: { label: ReactNode; value: number }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-black/20 p-4">
      <dt className="text-xs leading-snug text-white/45">{label}</dt>
      <dd className="mt-1 font-saiyan text-3xl text-white">{fmt(value)}</dd>
    </div>
  );
}

function ratingKey(type: string): string {
  return ["episode", "movie", "game", "arc"].includes(type)
    ? `profile.target.${type}`
    : "profile.target.other";
}

function ratingHref(type: string, id: string) {
  if (type === "episode") return `/wiki/episodes/${encodeURIComponent(id)}`;
  return { movie: "/wiki/movies", game: "/wiki/games", arc: "/wiki/arcs" }[type] ?? "/wiki";
}

/** Couleur de repli d'un rôle Discord sans couleur. */
const ROLE_NEUTRAL = "rgba(255,255,255,.55)";
/** Decorative brush kanji of the contributor badge (aria-hidden). */
const CONTRIBUTOR_GLYPH = "筆";

/**
 * Rôle Discord le plus haut et badge « Contributeur ».
 *
 * Le badge récompense les contributions ACCEPTÉES au wiki — pas les brouillons
 * ni les propositions refusées : il doit dire « a amélioré le site », que la
 * relecture éditoriale a déjà vérifié.
 */
function ProfileBadges({
  topRole,
  contributions,
  vipTier,
}: {
  topRole: { id: string; name: string; color: string | null } | null;
  contributions: number;
  vipTier: VipTierLevel | null;
}) {
  if (!topRole && contributions <= 0 && !vipTier) return null;
  // The list's accessible name comes from a hidden node: `<T>` renders text,
  // not an attribute string.
  return (
    <>
      <span id="profile-badges-label" hidden>
        <T k="profile.badgesLabel" />
      </span>
      <ul className="mt-3 flex flex-wrap items-center gap-2" aria-labelledby="profile-badges-label">
        {vipTier && (
          <li>
            <VipBadge tier={vipTier} />
          </li>
        )}
        {topRole && (
          <li
            className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold"
            style={{
              borderColor: topRole.color ?? ROLE_NEUTRAL,
              color: topRole.color ?? ROLE_NEUTRAL,
            }}
          >
            <span
              aria-hidden
              className="h-2 w-2 rounded-full"
              style={{ background: topRole.color ?? ROLE_NEUTRAL }}
            />
            <span className="sr-only">
              <T k="profile.topRoleLabel" />{" "}
            </span>
            {topRole.name}
          </li>
        )}
        {contributions > 0 && (
          <li className="inline-flex items-center gap-1.5 rounded-full border border-dbz-yellow/60 bg-dbz-yellow/10 px-3 py-1 text-xs font-bold text-dbz-yellow">
            <span aria-hidden className="font-saiyan text-[11px]">
              {CONTRIBUTOR_GLYPH}
            </span>
            <T k="profile.contributorBadge" />
            <span className="font-normal text-dbz-yellow/70">
              · <T k="profile.contributorCount" values={{ count: contributions }} />
            </span>
          </li>
        )}
      </ul>
    </>
  );
}
