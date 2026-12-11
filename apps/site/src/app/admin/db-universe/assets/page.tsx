import { assetCdnUrl } from "../_lib";
import { AdminHeader } from "../_Header";
import { DbAddButton } from "@/components/admin/DbCrud";
import { GalerieMedias } from "@/components/admin/GalerieMedias";
import {
  getAssetStats,
  listAssetBuckets,
  listAssetLicences,
  listAssets,
  TRIS_ASSETS,
  type TriAssets,
} from "@/lib/wiki-admin";
import Link from "next/link";
import { getTranslations } from "next-intl/server";

export const dynamic = "force-dynamic";

const TABLE = "db_assets";
const PAR_PAGE = 60;

/** Known buckets whose label is translated (key under `admin.dbAssets.buckets`). */
const BUCKET_KEYS: Record<string, string> = {
  characters: "characters",
  planets: "planets",
  transformations: "transformations",
  "anime-posters": "animePosters",
  dbofficial: "dbOfficial",
  ".": "uploads",
};
/** Publisher and site buckets, shown under their proper name; an unknown bucket shows its own name. */
const BUCKET_NAMES: Record<string, string> = {
  kitsu: "Kitsu",
  bandai: "Bandai",
  toei: "Toei",
  shueisha: "Shueisha",
  shonenjump: "Shonen Jump",
  viz: "Viz",
  kanzenshuu: "Kanzenshuu",
};

type Asset = {
  id: number;
  path: string;
  source_id: string | null;
  attribution: string | null;
  license_key: string | null;
  role: string | null;
  bytes: number | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
  entity_type: string | null;
  entity_id: number | null;
  sha256: string | null;
};

/** Paramètres d'URL (anglais) ; les anciens noms français (`licence`, `vue`, `tri`) restent lus. */
type Params = {
  bucket?: string;
  q?: string;
  license?: string;
  view?: string;
  sort?: string;
  page?: string;
};
type LegacyParams = Params & { licence?: string; vue?: string; tri?: string };

type Vue = "tous" | "orphelins" | "doublons";
const VIEW_IN_URL: Record<Exclude<Vue, "tous">, string> = {
  orphelins: "orphans",
  doublons: "duplicates",
};
const SORT_IN_URL: Record<TriAssets, string> = {
  naturel: "natural",
  recent: "recent",
  lourd: "heaviest",
  petit: "smallest",
  rattachement: "unlinked",
};
/** Valeur d'URL (anglaise, ou ancienne valeur française) → clé interne. */
const fromUrl = <K extends string>(table: Record<K, string>, value: string | undefined) =>
  (Object.entries(table) as [K, string][]).find(
    ([cle, url]) => value === url || value === cle,
  )?.[0];

/** Conserve les filtres courants en changeant une seule clé — sinon chaque clic les perd. */
const lien = (params: Params, modif: Partial<Params>) => {
  const fusion = { ...params, ...modif };
  const qs = new URLSearchParams();
  for (const [cle, val] of Object.entries(fusion)) if (val) qs.set(cle, String(val));
  const s = qs.toString();
  return `/admin/db-universe/assets${s ? `?${s}` : ""}`;
};

export default async function AdminAssetsPage({
  searchParams,
}: {
  searchParams: Promise<LegacyParams>;
}) {
  const t = await getTranslations("admin.dbAssets");
  const tw = await getTranslations("wikiAdminUi");
  const common = await getTranslations("common");
  const brut = await searchParams;
  const bucket = brut.bucket ?? "";
  const recherche = brut.q ?? "";
  const licence = brut.license ?? brut.licence ?? "";
  const vue: Vue = fromUrl(VIEW_IN_URL, brut.view ?? brut.vue) ?? "tous";
  const page = Math.max(1, Number(brut.page) || 1);
  const tri: TriAssets = fromUrl(SORT_IN_URL, brut.sort ?? brut.tri) ?? "naturel";
  // Filtres courants, sous leurs noms d'URL anglais : chaque lien les reconduit.
  const sp: Params = {
    bucket,
    q: recherche,
    license: licence,
    view: vue === "tous" ? "" : VIEW_IN_URL[vue],
    sort: tri === "naturel" ? "" : SORT_IN_URL[tri],
    page: brut.page,
  };

  const [{ lignes, total }, buckets, licences, stats] = await Promise.all([
    listAssets({ bucket, recherche, licence, vue, tri, page, parPage: PAR_PAGE }),
    listAssetBuckets(),
    listAssetLicences(),
    getAssetStats(),
  ]);

  const assets = lignes as unknown as Asset[];
  const pages = Math.max(1, Math.ceil(total / PAR_PAGE));
  const libelle = (b: string) => {
    const key = BUCKET_KEYS[b];
    return key ? t(`buckets.${key}`) : (BUCKET_NAMES[b] ?? b);
  };

  return (
    <div className="w-full max-w-7xl mx-auto">
      <AdminHeader
        title={t("title")}
        subtitle={t("subtitle", { total, all: stats.total, page, pages })}
        right={
          <>
            <Link
              href="/admin/assets"
              className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              {tw("r2FileServer")}
            </Link>
            <Link
              href="/tv/gallery"
              className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-muted"
            >
              {tw("publicTvGallery")}
            </Link>
          </>
        }
      />

      {/* Ce que le corpus a dans le ventre, mesuré — pas déclaré. */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-5">
        {[
          { valeur: String(stats.total), etiquette: t("statFiles") },
          {
            valeur: t("megabytes", { value: (stats.octets / 1024 / 1024).toFixed(0) }),
            etiquette: t("statWeight"),
          },
          {
            valeur: String(stats.orphelins),
            etiquette: t("statUnlinked"),
            lien: lien({}, { view: VIEW_IN_URL.orphelins }),
          },
          {
            valeur: String(stats.doublonsEnTrop),
            etiquette: t("statDuplicates"),
            lien: lien({}, { view: VIEW_IN_URL.doublons }),
          },
        ].map((c) => {
          const contenu = (
            <>
              <div className="font-saiyan text-2xl text-dbz-orange leading-none">{c.valeur}</div>
              <div className="text-[11px] uppercase tracking-widest text-white/50 mt-1">
                {c.etiquette}
              </div>
            </>
          );
          return c.lien ? (
            <Link
              key={c.etiquette}
              href={c.lien}
              className="dbz-panel p-3 hover:border-dbz-orange/60 transition-colors"
            >
              {contenu}
            </Link>
          ) : (
            <div key={c.etiquette} className="dbz-panel p-3">
              {contenu}
            </div>
          );
        })}
      </div>

      {/* Recherche + filtres : formulaire GET, la page reste server-only et l'URL partageable. */}
      <form method="GET" className="flex flex-wrap items-center gap-2 mb-4">
        {bucket ? <input type="hidden" name="bucket" value={bucket} /> : null}
        {vue !== "tous" ? <input type="hidden" name="view" value={VIEW_IN_URL[vue]} /> : null}
        <input
          type="search"
          name="q"
          defaultValue={recherche}
          placeholder={t("searchPlaceholder")}
          className="flex-1 min-w-[220px] bg-dbz-bg border-2 border-dbz-border px-3 py-2 text-white placeholder:text-white/35 focus:border-dbz-orange outline-none"
        />
        <select
          name="license"
          defaultValue={licence}
          className="bg-dbz-bg border-2 border-dbz-border px-3 py-2 text-white focus:border-dbz-orange outline-none"
        >
          <option value="">{t("allLicenses")}</option>
          {licences.map((l) => (
            <option key={l.licence} value={l.licence}>
              {l.licence} ({l.total})
            </option>
          ))}
        </select>
        <select
          name="sort"
          defaultValue={SORT_IN_URL[tri]}
          className="bg-dbz-bg border-2 border-dbz-border px-3 py-2 text-white focus:border-dbz-orange outline-none"
          aria-label={t("sortOrder")}
        >
          {TRIS_ASSETS.map((sortOption) => (
            <option key={sortOption} value={SORT_IN_URL[sortOption]}>
              {t(`sorts.${sortOption}`)}
            </option>
          ))}
        </select>
        <button type="submit" className="dbz-button-ghost !text-xs cible-44">
          {t("filter")}
        </button>
        {recherche || licence || vue !== "tous" || bucket || tri !== "naturel" ? (
          <Link
            href="/admin/db-universe/assets"
            className="text-xs text-white/50 hover:text-white cible-44"
          >
            {t("reset")}
          </Link>
        ) : null}
        <DbAddButton table={TABLE} label={t("addMedia")} />
      </form>

      {/* Buckets mesurés en base : aucun média ne peut être invisible faute d'être listé ici. */}
      <nav className="mb-5 flex flex-wrap gap-2" aria-label={t("bucketNav")}>
        <Link
          href={lien(sp, { bucket: "", page: "" })}
          className={`px-3 py-1.5 border-2 font-saiyan tracking-widest text-xs uppercase transition-colors ${
            bucket === ""
              ? "border-dbz-orange bg-dbz-orange/15 text-dbz-orange"
              : "border-dbz-blue-light/30 text-white/70 hover:border-dbz-orange/60 hover:text-white"
          }`}
        >
          {t("allBuckets", { count: stats.total })}
        </Link>
        {buckets.map((b) => (
          <Link
            key={b.bucket}
            href={lien(sp, { bucket: b.bucket, page: "" })}
            className={`px-3 py-1.5 border-2 font-saiyan tracking-widest text-xs uppercase transition-colors ${
              b.bucket === bucket
                ? "border-dbz-orange bg-dbz-orange/15 text-dbz-orange"
                : "border-dbz-blue-light/30 text-white/70 hover:border-dbz-orange/60 hover:text-white"
            }`}
          >
            {libelle(b.bucket)} ({b.total})
          </Link>
        ))}
      </nav>

      {vue !== "tous" ? (
        <p className="text-sm text-dbz-orange/90 mb-4">
          {t("restrictedView")}{" "}
          {vue === "orphelins"
            ? t("orphansExplanation")
            : t("duplicatesExplanation", { total, duplicates: stats.doublonsEnTrop })}
          {" · "}
          <Link href={lien(sp, { view: "", page: "" })} className="underline hover:text-white">
            {t("backToAll")}
          </Link>
        </p>
      ) : null}

      {assets.length === 0 ? (
        <div className="dbz-panel p-12 text-center">
          <p className="font-saiyan text-xl uppercase text-white/50 mb-1">{t("emptyTitle")}</p>
          <p className="text-white/50 text-sm">{t("emptyText")}</p>
        </div>
      ) : (
        <GalerieMedias
          bucket={bucket}
          medias={assets.map((a) => ({
            id: a.id,
            chemin: a.path,
            url: assetCdnUrl(a.path),
            role: a.role,
            licence: a.license_key,
            attribution: a.attribution,
            octets: a.bytes,
            largeur: a.width,
            hauteur: a.height,
            typeEntite: a.entity_type,
            idEntite: a.entity_id,
          }))}
        />
      )}

      {pages > 1 ? (
        <nav className="mt-8 flex items-center justify-center gap-3" aria-label={t("pagination")}>
          {page > 1 ? (
            <Link
              href={lien(sp, { page: String(page - 1) })}
              className="dbz-button-ghost !text-xs cible-44"
            >
              {common("previous")}
            </Link>
          ) : null}
          <span className="text-xs text-white/50">{t("pageOf", { page, pages })}</span>
          {page < pages ? (
            <Link
              href={lien(sp, { page: String(page + 1) })}
              className="dbz-button-ghost !text-xs cible-44"
            >
              {common("next")}
            </Link>
          ) : null}
        </nav>
      ) : null}
    </div>
  );
}
