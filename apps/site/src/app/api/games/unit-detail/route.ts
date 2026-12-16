// SPDX-License-Identifier: Apache-2.0
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function cleanLegendsText(raw: string): string {
  return raw
    .replace(/\{\{ICN:[^}]+\}\}/g, "")
    .replace(/\\r\\n|\r\n/g, "\n")
    .replace(/<[^>]+>/g, "")
    .trim();
}

function fmtUnixDate(ts: number | undefined): string | null {
  if (!ts || !Number.isFinite(ts) || ts <= 0) return null;
  try {
    return new Date(ts * 1000).toISOString().slice(0, 10);
  } catch {
    return null;
  }
}

function extractScriptJson<T>(html: string, id: string): T | null {
  const m = html.match(new RegExp(`<script[^>]+id="${id}"[^>]*>([\\s\\S]*?)<\\/script>`, "i"));
  if (!m?.[1]) return null;
  try {
    return JSON.parse(m[1]) as T;
  } catch {
    return null;
  }
}

async function fetchLegendsDetail(numId: number) {
  const url = `https://fr.dblegends.net/character/${numId}`;
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; ShenronBot/1.0)" },
  });
  if (!res.ok) return null;
  const html = await res.text();

  const dataMap = extractScriptJson<Record<string, Record<string, unknown>>>(html, "data");
  const abMap = extractScriptJson<Record<string, [string, string]>>(html, "ab") ?? {};
  const acMap =
    extractScriptJson<Record<string, [string, string, number, string[]]>>(html, "ac") ?? {};
  const amMap = extractScriptJson<Record<string, unknown[]>>(html, "am") ?? {};
  const rawBanners =
    extractScriptJson<
      Array<{
        id: number;
        type?: number;
        name: string;
        begin?: number;
        end?: number;
        perm?: number;
        stepup?: number;
        new?: number;
        feat?: number;
      }>
    >(html, "bnd") ?? [];

  const u = dataMap ? (dataMap[String(numId)] ?? Object.values(dataMap)[0]) : null;
  if (!u) return null;

  const getAb = (id: unknown) => {
    const k = String(id ?? "");
    const pair = abMap[k];
    if (!pair || (!pair[0] && !pair[1])) return null;
    return {
      title: cleanLegendsText(pair[0] ?? ""),
      description: cleanLegendsText(pair[1] ?? ""),
    };
  };

  const abObj = (u.ab ?? {}) as {
    m?: number;
    z?: number[];
    p?: number[];
    llz?: number[];
    u?: Array<[number, number, number, number]>;
  };

  const mainAbility = getAb(abObj.m);
  const zAbilities = (abObj.z ?? [])
    .map((id, idx) => {
      const a = getAb(id);
      return a ? { tier: ["I", "II", "III", "IV"][idx] ?? `${idx + 1}`, ...a } : null;
    })
    .filter((x): x is { tier: string; title: string; description: string } => Boolean(x));

  const zenkaiAbilities = (abObj.p ?? [])
    .map((id, idx) => {
      const a = getAb(id);
      return a ? { tier: ["I", "II", "III", "IV"][idx] ?? `${idx + 1}`, ...a } : null;
    })
    .filter((x): x is { tier: string; title: string; description: string } => Boolean(x));

  const uniqueAbilities: Array<{ title: string; description: string; isUltra?: boolean }> = [];
  const seenAb = new Set<string>();
  for (const row of abObj.u ?? []) {
    const abId = row[2];
    const a = getAb(abId);
    if (!a) continue;
    const key = `${a.title}|${a.description.slice(0, 40)}`;
    if (seenAb.has(key)) continue;
    seenAb.add(key);
    uniqueAbilities.push({
      ...a,
      isUltra: a.title.toLowerCase().includes("ultra"),
    });
  }

  const heldCards = ((u.ac as number[]) ?? [])
    .map((cid) => {
      const card = acMap[String(cid)];
      if (!card) return null;
      return {
        title: cleanLegendsText(card[0] ?? ""),
        effect: cleanLegendsText(card[1] ?? ""),
      };
    })
    .filter((x): x is { title: string; effect: string } => Boolean(x));

  const avObj = (u.av ?? {}) as { b?: number[] };
  const artsMoves = (avObj.b ?? [])
    .map((mid) => {
      const mv = amMap[String(mid)];
      if (!mv || !Array.isArray(mv)) return null;
      const levels = Array.isArray(mv[5]) ? (mv[5] as number[][]) : [];
      const maxLv = levels[levels.length - 1];
      return {
        name: cleanLegendsText(String(mv[0] ?? "")),
        description: cleanLegendsText(String(mv[1] ?? "")),
        cost: typeof maxLv?.[0] === "number" ? maxLv[0] : null,
      };
    })
    .filter((x): x is { name: string; description: string; cost: number | null } => Boolean(x));

  const banners = rawBanners
    .map((b) => ({
      id: b.id,
      name: cleanLegendsText(b.name ?? `Portail #${b.id}`),
      beginTs: b.begin ?? 0,
      beginDate: fmtUnixDate(b.begin),
      endDate: fmtUnixDate(b.end),
      isNew: Boolean(b.new),
      isFeatured: Boolean(b.feat),
      isStepUp: Boolean(b.stepup),
      isPermanent: Boolean(b.perm),
    }))
    .sort((a, b) => b.beginTs - a.beginTs);

  const debutBanner =
    banners.find((b) => b.isNew && b.beginDate) ?? [...banners].reverse().find((b) => b.beginDate);

  const maxStats = (u.max ?? {}) as Record<string, number>;
  const soulStats = (u.soul ?? {}) as Record<string, number>;

  return {
    game: "legends" as const,
    id: numId,
    name: String(u.name ?? ""),
    cardCode: String(u.card ?? ""),
    rarity: String(u.rarity ?? ""),
    isLL: Boolean(u.ll),
    element: String(u.el ?? ""),
    releaseDate: debutBanner?.beginDate ?? null,
    kiRestore: typeof u.ki === "number" ? u.ki : null,
    vanishRestore: typeof u.vn === "number" ? u.vn : null,
    critical: typeof soulStats.cri === "number" ? soulStats.cri : null,
    maxStats: {
      hp: Math.round((maxStats.hp ?? 0) + (soulStats.hp ?? 0)),
      strikeAtk: Math.round((maxStats.sa ?? 0) + (soulStats.sa ?? 0)),
      blastAtk: Math.round((maxStats.ba ?? 0) + (soulStats.ba ?? 0)),
      strikeDef: Math.round((maxStats.sd ?? 0) + (soulStats.sd ?? 0)),
      blastDef: Math.round((maxStats.bd ?? 0) + (soulStats.bd ?? 0)),
    },
    mainAbility,
    zAbilities,
    zenkaiAbilities,
    uniqueAbilities,
    heldCards,
    artsMoves,
    banners: banners.slice(0, 24).map(({ beginTs: _ts, ...rest }) => rest),
    totalBanners: banners.length,
    sourceUrl: url,
  };
}

async function fetchDokkanDetail(cardId: number) {
  const url = `https://dokkanbattle.net/card/${cardId}`;
  const res = await fetch(url, {
    headers: { "user-agent": "Mozilla/5.0 (compatible; ShenronBot/1.0)" },
  });
  if (!res.ok) return null;
  const html = await res.text();
  const match = html.match(/window\.DK_CARD\s*=\s*(\{[\s\S]*?\});/);
  if (!match?.[1]) return null;

  const card = JSON.parse(match[1]) as {
    id: number;
    name: string;
    title?: string;
    rarity?: string;
    type?: { label?: string };
    cost?: number;
    lv_max?: number;
    skill_lv_max?: number;
    open_at?: string;
    ki_meta?: { eball_mod_mid?: number; eball_mod_max?: number };
    states?: Array<{
      label: string;
      lv_max?: number;
      skill_lv_max?: number;
      stats?: {
        hp?: number;
        atk?: number;
        def?: number;
        leveled?: { hp?: number; atk?: number; def?: number };
      };
      leader?: { name?: string; desc?: string };
      passive?: { name?: string; desc?: string };
    }>;
    supers?: Array<{ ki?: number; style?: string; name?: string; desc?: string }>;
    active?: {
      name?: string;
      condition?: string;
      desc?: string;
      effect_description?: string;
    } | null;
    standby?: Array<{ name?: string; condition?: string; effect_description?: string }>;
    finish?: Array<{ name?: string; condition?: string; effect_description?: string }>;
    dokkan_field?: { name?: string; desc?: string; description?: string } | null;
    categories?: Array<{ id: number; name: string }>;
    links?: Array<{ name: string; levels?: Array<{ lv: number; desc: string }> }>;
    link_partners?: Array<{ id: number; name: string; rarity?: string; shared?: number }>;
    top_leaders?: Array<{
      id: number;
      name: string;
      ki?: number;
      hp?: number;
      atk?: number;
      def?: number;
    }>;
    awakening?: { chain?: Array<{ id: number; name: string; date?: string }> };
    transforms_into?: Array<{ id: number; name: string; via?: string; condition?: string }>;
    transforms_from?: Array<{ id: number; name: string; via?: string }>;
  };

  return {
    game: "dokkan" as const,
    id: card.id,
    name: card.name.replace(/\n/g, " ").trim(),
    title: card.title ?? "",
    rarity: card.rarity ?? "",
    typeLabel: card.type?.label ?? "",
    cost: card.cost ?? null,
    lvMax: card.lv_max ?? null,
    skillLvMax: card.skill_lv_max ?? null,
    releaseDate: card.open_at ? card.open_at.slice(0, 10) : null,
    ki12Mult: card.ki_meta?.eball_mod_mid ?? null,
    ki24Mult: card.ki_meta?.eball_mod_max ?? null,
    states: (card.states ?? []).map((st) => ({
      label: st.label,
      lvMax: st.lv_max ?? null,
      skillLvMax: st.skill_lv_max ?? null,
      hp100: st.stats?.hp ?? null,
      atk100: st.stats?.atk ?? null,
      def100: st.stats?.def ?? null,
      hpBase: st.stats?.leveled?.hp ?? null,
      atkBase: st.stats?.leveled?.atk ?? null,
      defBase: st.stats?.leveled?.def ?? null,
      leaderName: st.leader?.name ?? "",
      leaderDesc: st.leader?.desc ?? "",
      passiveName: st.passive?.name ?? "",
      passiveDesc: st.passive?.desc ?? "",
    })),
    supers: (card.supers ?? []).map((s) => ({
      ki: s.ki ?? 12,
      style: s.style ?? "Normal",
      name: s.name ?? "",
      desc: s.desc ?? "",
    })),
    active: card.active
      ? {
          name: card.active.name ?? "Active Skill",
          condition: card.active.condition ?? "",
          desc: card.active.desc ?? card.active.effect_description ?? "",
        }
      : null,
    standby: (card.standby ?? []).map((sb) => ({
      name: sb.name ?? "Standby Skill",
      condition: sb.condition ?? "",
      desc: sb.effect_description ?? "",
    })),
    finish: (card.finish ?? []).map((fn) => ({
      name: fn.name ?? "Finish Skill",
      condition: fn.condition ?? "",
      desc: fn.effect_description ?? "",
    })),
    dokkanField: card.dokkan_field
      ? {
          name: card.dokkan_field.name ?? "Domaine",
          desc: card.dokkan_field.desc ?? card.dokkan_field.description ?? "",
        }
      : null,
    categories: (card.categories ?? []).map((c) => c.name),
    links: (card.links ?? []).map((l) => {
      const lv1 = l.levels?.find((x) => x.lv === 1)?.desc ?? "";
      const lv10 =
        l.levels?.find((x) => x.lv === 10)?.desc ?? l.levels?.[l.levels.length - 1]?.desc ?? "";
      return { name: l.name, lv1, lv10 };
    }),
    linkPartners: (card.link_partners ?? []).slice(0, 8).map((p) => ({
      id: p.id,
      name: p.name.replace(/\n/g, " ").trim(),
      rarity: p.rarity ?? "",
      shared: p.shared ?? 0,
    })),
    topLeaders: (card.top_leaders ?? []).slice(0, 6).map((l) => ({
      id: l.id,
      name: l.name.replace(/\n/g, " ").trim(),
      ki: l.ki ?? 3,
      hp: l.hp ?? 170,
      atk: l.atk ?? 170,
      def: l.def ?? 170,
    })),
    awakeningChain: (card.awakening?.chain ?? []).map((a) => ({
      id: a.id,
      name: a.name.replace(/\n/g, " ").trim(),
      date: a.date ?? null,
    })),
    transformsInto: (card.transforms_into ?? []).map((t) => ({
      id: t.id,
      name: t.name.replace(/\n/g, " ").trim(),
      via: t.via ?? "",
      condition: t.condition ?? "",
    })),
    transformsFrom: (card.transforms_from ?? []).map((t) => ({
      id: t.id,
      name: t.name.replace(/\n/g, " ").trim(),
      via: t.via ?? "",
    })),
    sourceUrl: url,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const game = searchParams.get("game");
  const rawId = searchParams.get("id") ?? "";
  const numId = Number(rawId.replace(/\D+/g, ""));

  if (!Number.isFinite(numId) || numId <= 0) {
    return NextResponse.json({ error: "invalid_id" }, { status: 400 });
  }

  try {
    const payload =
      game === "legends"
        ? await fetchLegendsDetail(numId)
        : game === "dokkan"
          ? await fetchDokkanDetail(numId)
          : null;

    if (!payload) {
      return NextResponse.json({ error: "not_found" }, { status: 404 });
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: {
        "cache-control": "public, max-age=3600, s-maxage=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "upstream_error" }, { status: 502 });
  }
}
