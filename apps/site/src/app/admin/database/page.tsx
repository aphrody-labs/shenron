/* oxlint-disable react/no-array-index-key -- legacy UI kept as-is (behavior-preserving lint pass) */
"use client";

import { useQuery } from "@tanstack/react-query";
import { Base, Cadenas, Crayon } from "@aphrody/shenron-ui/icones";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { api } from "@/lib/admin-api";
import { mergeAdminTableCatalog } from "@/lib/admin-table-catalog";
import { useAdminCatalogText } from "@/lib/admin-catalog-text";

interface TableSpec {
  name: string;
  pk: string;
  readonly: boolean;
  mutableColumns: string[];
  description: string | null;
}

type TableGroup = "server" | "moderation" | "encyclopedia" | "media" | "audit";

/** Group of each technical table; labels live in `admin.database.tables`. */
const TABLE_GROUPS: Record<string, TableGroup> = {
  // Players & economy
  users: "server",
  inventory: "server",
  shop_items: "server",
  achievements: "server",
  achievement_triggers: "server",
  level_rewards: "server",
  guild_settings: "server",
  warns: "moderation",
  jails: "moderation",
  tickets: "moderation",
  giveaways: "server",
  fusions: "server",
  action_logs: "audit",
  // DB encyclopedia
  db_characters: "encyclopedia",
  db_planets: "encyclopedia",
  db_locations: "encyclopedia",
  db_items: "encyclopedia",
  db_races: "encyclopedia",
  db_transformations: "encyclopedia",
  db_techniques: "encyclopedia",
  db_sagas: "encyclopedia",
  db_arcs: "encyclopedia",
  db_episodes: "encyclopedia",
  db_movies: "encyclopedia",
  db_games: "encyclopedia",
  db_manga_volumes: "encyclopedia",
  db_manga_chapters: "encyclopedia",
  db_manga_pages: "encyclopedia",
  db_databooks: "encyclopedia",
  db_wiki_sections: "encyclopedia",
  db_character_variants: "encyclopedia",
  db_character_relations: "encyclopedia",
  db_character_continuities: "encyclopedia",
  db_character_variant_battles: "encyclopedia",
  db_character_variant_technique_uses: "encyclopedia",
  db_character_variant_appearances: "encyclopedia",
  db_battles: "encyclopedia",
  db_tools: "encyclopedia",
  db_news: "encyclopedia",
  db_sources: "media",
  db_licenses: "media",
  db_assets: "media",
};

const GROUP_ORDER: readonly TableGroup[] = [
  "server",
  "moderation",
  "encyclopedia",
  "media",
  "audit",
];

export default function DatabasePage() {
  const translate = useAdminCatalogText();
  const t = useTranslations("admin.database");
  const router = useRouter();
  const { data, isLoading, isError } = useQuery({
    queryKey: ["db", "tables"],
    queryFn: () => api.get<{ tables: TableSpec[] }>("/database/tables"),
  });

  const tables = mergeAdminTableCatalog(data?.tables);
  const localizedWikiTables: Record<string, string> = {
    db_sagas: translate("tables.db_sagas"),
    db_character_variants: translate("tables.db_character_variants"),
    db_character_relations: translate("tables.db_character_relations"),
    db_character_continuities: translate("tables.db_character_continuities"),
    db_character_variant_battles: translate("tables.db_character_variant_battles"),
    db_character_variant_technique_uses: translate("tables.db_character_variant_technique_uses"),
    db_character_variant_appearances: translate("tables.db_character_variant_appearances"),
    db_battles: translate("tables.db_battles"),
  };
  const localizedWikiDescriptions: Record<string, string> = {
    db_sagas: translate("descriptions.db_sagas"),
    db_character_variants: translate("descriptions.db_character_variants"),
    db_character_variant_technique_uses: translate(
      "descriptions.db_character_variant_technique_uses",
    ),
    db_character_variant_appearances: translate("descriptions.db_character_variant_appearances"),
  };

  // Regrouper par catégorie
  const groups: Record<string, TableSpec[]> = {};
  for (const g of GROUP_ORDER) groups[g] = [];
  for (const table of tables) {
    const g = TABLE_GROUPS[table.name] ?? "other";
    if (!groups[g]) groups[g] = [];
    groups[g].push(table);
  }

  return (
    <div className="w-full max-w-6xl mx-auto space-y-10">
      <header className="mb-8">
        <h1 className="text-4xl font-saiyan text-dbz-orange mb-2 uppercase">{t("title")}</h1>
        <p className="text-xs text-dbz-blue-light uppercase tracking-widest">
          {t("sectionCount", { count: tables.length })}
        </p>
        <p className="mt-2 text-sm text-white/50">{translate("intro")}</p>
        {isLoading && (
          <output className="mt-2 block text-sm text-white/60">{translate("loading")}</output>
        )}
        {isError && (
          <p role="alert" className="mt-2 text-sm text-dbz-orange">
            {translate("unavailable")}
          </p>
        )}
      </header>

      {Object.keys(groups)
        .filter((g) => (groups[g]?.length ?? 0) > 0)
        .map((groupName) => (
          <section key={groupName}>
            <h2 className="font-saiyan text-lg text-dbz-yellow uppercase tracking-widest mb-4 border-b border-dbz-yellow/20 pb-2">
              {t(`groups.${groupName}`)}
            </h2>
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {groups[groupName].map((table) => {
                const label =
                  localizedWikiTables[table.name] ??
                  (t.has(`tables.${table.name}`) ? t(`tables.${table.name}`) : table.name);
                const description = localizedWikiDescriptions[table.name] ?? table.description;
                return (
                  <button
                    key={table.name}
                    type="button"
                    onClick={() => router.push(`/admin/database/${table.name}`)}
                    className="card cursor-pointer text-left transition-colors hover:border-dbz-orange/50 hover:bg-dbz-orange/5 group"
                  >
                    <div className="mb-2 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Base className="h-4 w-4 text-dbz-orange/70 group-hover:text-dbz-orange transition-colors" />
                        <span className="font-saiyan text-sm uppercase tracking-wider text-white group-hover:text-dbz-orange transition-colors">
                          {label}
                        </span>
                      </div>
                      {table.readonly && (
                        <span title={t("readOnlyTitle")} className="inline-flex">
                          <Cadenas className="h-3 w-3 text-white/50" />
                        </span>
                      )}
                    </div>
                    {description && <p className="text-xs text-white/50 mb-2">{description}</p>}
                    <div className="flex flex-wrap gap-2 text-[10px]">
                      <span className="badge border-dbz-border/60 text-white/50">
                        <code className="font-mono">{table.name}</code>
                      </span>
                      {!table.readonly && table.mutableColumns.length > 0 && (
                        <span className="badge badge-success">
                          <Crayon className="h-2.5 w-2.5" />
                          {t("editableFields", { count: table.mutableColumns.length })}
                        </span>
                      )}
                      {table.readonly && (
                        <span className="badge border-white/20 text-white/50">{t("readOnly")}</span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
    </div>
  );
}
