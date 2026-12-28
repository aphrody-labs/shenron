// SPDX-License-Identifier: Apache-2.0
import type { ReactNode } from "react";
import type { Thing, WithContext } from "schema-dts";
import { Breadcrumbs, type Crumb } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { AdUnit } from "@/components/ads/AdUnit";
import { DomainBar } from "@/components/kit/DomainBar";
import { ContributeRail } from "@/components/kit/ContributeRail";
import { WikiEditBar } from "@/components/wiki/WikiEditBar";
import {
  AdminEditModeOnly,
  AdminEditModeToggle,
  AdminInlineEditButton,
} from "@/components/wiki/AdminInlineEditButton";
import { FICHE_ASIDE, FICHE_GRID, FICHE_MAIN } from "@/components/wiki/fiche-layout";
import { wikiSourceSection, wikiVisualTopic } from "@/lib/wiki-visual-theme";
import { WikiImg } from "@/components/wiki/WikiImg";
import styles from "./wiki-editorial.module.css";

const FICHE_GRID_ASIDE_LEFT =
  "grid grid-cols-1 items-start gap-6 sm:gap-8 lg:grid-cols-[minmax(16rem,18rem)_minmax(0,1fr)] lg:gap-10";
const FICHE_ASIDE_LEFT = "min-w-0 space-y-4 lg:col-start-1 lg:row-start-1 lg:pt-2";
const FICHE_MAIN_RIGHT = "min-w-0 space-y-8 sm:space-y-10 lg:col-start-2 lg:row-start-1";

type EditTarget = {
  table: string;
  id: number;
  indexHref: string;
  label: string;
};

/**
 * Common frame of every wiki entity page (character, technique, location, item, race, saga,
 * arc, transformation, game...).
 *
 * One order everywhere: staff bar, breadcrumbs (carried by the shell trail), contribution bar,
 * entity header, then the two-column grid of the best fiche layouts (content on the left, a
 * sticky infobox on the right, the infobox first on mobile), and the contribution rail.
 * Sections of the main column stay the page's own (`WikiEntitySections`, `WikiSectionsReader`).
 *
 * Navigation, search and brand come from the site shell: nothing here repeats them.
 */
export function WikiDetailPage({
  entity,
  source,
  jsonLd,
  crumbs,
  edit,
  lead,
  header,
  image,
  fallbackImage,
  imageAlt,
  imageCaption,
  aside,
  asidePosition = "right",
  contributeKey,
  tracker,
  children,
}: {
  /** Entity name, exposed as `data-entity` for the page tools. */
  entity: string;
  /** Source table, exposed as `data-source-id`. */
  source: string;
  jsonLd?: WithContext<Thing>;
  crumbs: Crumb[];
  /** Contribution bar target; omit for a read-only entity. */
  edit?: EditTarget;
  /** Content between the contribution bar and the header (version switcher, notices). */
  lead?: ReactNode;
  /** Entity header: use `WikiEntityHeader`. */
  header: ReactNode;
  /** The entity's own artwork; contextual artwork must have an explicit caption. */
  image?: string | null;
  fallbackImage?: ReactNode;
  imageAlt?: string;
  imageCaption?: ReactNode;
  /** Infobox column; omit for a single column. */
  aside?: ReactNode;
  /** Desktop position of the infobox; it stays first on mobile. */
  asidePosition?: "left" | "right";
  /** `kit.contribute.what.*` dictionary key; omit for no contribution rail. */
  contributeKey?: string;
  /** View tracker (client island) mounted with the page. */
  tracker?: ReactNode;
  children: ReactNode;
}) {
  const editorial = source !== "db_characters" && source !== "db_techniques";
  return (
    <article
      data-entity={entity}
      data-source-id={source}
      data-lang="fr"
      data-wiki-topic={editorial ? wikiVisualTopic(wikiSourceSection(source)) : undefined}
      className={`wiki-container reveal-up${editorial ? ` ${styles.detail}` : ""}`}
    >
      {jsonLd && <JsonLd data={jsonLd} />}
      {tracker}
      <AdminEditModeToggle />
      <AdminEditModeOnly>
        <DomainBar domain="wiki" />
      </AdminEditModeOnly>
      <Breadcrumbs items={crumbs} />
      {edit && (
        <AdminEditModeOnly>
          <WikiEditBar
            sansArticle
            table={edit.table}
            id={edit.id}
            indexHref={edit.indexHref}
            label={edit.label}
          />
        </AdminEditModeOnly>
      )}
      {lead}
      {editorial
        ? (header || image || fallbackImage) && (
            <div
              className={`${styles.detailHeader}${image || fallbackImage ? ` ${styles.detailHeaderIllustrated}` : ""}`}
            >
              <div className={styles.detailHeaderCopy}>{header}</div>
              {(image || fallbackImage) && (
                <figure className={`${styles.detailFigure} relative`}>
                  {edit &&
                    (edit.table === "db_locations" ||
                      edit.table === "db_techniques" ||
                      edit.table === "db_characters") && (
                      <AdminEditModeOnly>
                        <div className="absolute right-2 top-2 z-20">
                          <AdminInlineEditButton
                            href={`/admin/wiki/studio/${edit.table}/${edit.id}`}
                            labelKey="wikiAdminUi.editImage"
                            drawer={{
                              table: edit.table,
                              id: edit.id,
                              title: `Illustration · ${edit.label}`,
                              fields: ["image"],
                            }}
                          />
                        </div>
                      </AdminEditModeOnly>
                    )}
                  <div className={styles.detailArtwork}>
                    {image ? (
                      <WikiImg
                        src={image}
                        alt={imageAlt ?? entity}
                        className={styles.detailArtworkImage}
                        loading="eager"
                        fetchPriority="high"
                      />
                    ) : (
                      fallbackImage
                    )}
                  </div>
                  {imageCaption && (
                    <figcaption className={styles.artworkCaption}>{imageCaption}</figcaption>
                  )}
                </figure>
              )}
            </div>
          )
        : header}
      {aside ? (
        <div className={asidePosition === "left" ? FICHE_GRID_ASIDE_LEFT : FICHE_GRID}>
          <aside
            className={`${asidePosition === "left" ? FICHE_ASIDE_LEFT : FICHE_ASIDE} lg:self-stretch`}
          >
            {aside}
            {/* Desktop sticky sidebar ad below the infobox (0 CLS, below the fold). */}
            <div className="hidden lg:block sticky top-24 mt-6">
              <AdUnit placement="sidebar" />
            </div>
          </aside>
          <div className={asidePosition === "left" ? FICHE_MAIN_RIGHT : FICHE_MAIN}>{children}</div>
        </div>
      ) : (
        <div className="min-w-0 space-y-10">{children}</div>
      )}
      <AdUnit placement="multiplex" className="mt-14" label={null} />
      {contributeKey && <ContributeRail quoiKey={contributeKey} className="mt-10" />}
    </article>
  );
}

/**
 * Entity header shared by all wiki fiches: kind chips, large name, Japanese and romaji names,
 * then badges (race, affiliation, origin...). Centered, like the character page it comes from.
 */
export function WikiEntityHeader({
  name,
  nameJa,
  nameRomaji,
  chips,
  badges,
  children,
}: {
  name: ReactNode;
  nameJa?: string | null;
  nameRomaji?: string | null;
  /** Small identifying chips above the name (type, identifier). */
  chips?: ReactNode;
  /** Badges under the names. */
  badges?: ReactNode;
  /** Extra line under the badges (creator, source...). */
  children?: ReactNode;
}) {
  return (
    <header className="mx-auto mb-8 max-w-4xl space-y-4 text-center">
      {chips && <div className="flex flex-wrap items-center justify-center gap-3">{chips}</div>}
      <h1
        className="break-words [overflow-wrap:anywhere] text-3xl font-black uppercase leading-tight tracking-tight text-white sm:text-5xl sm:leading-none md:text-6xl lg:text-7xl"
        style={{ textShadow: "0 4px 20px rgba(0,0,0,0.9), 0 0 30px rgba(231,130,32,0.3)" }}
      >
        {name}
      </h1>
      {(nameJa || nameRomaji) && (
        <div className="flex flex-wrap items-center justify-center gap-4 text-gray-300">
          {nameJa && (
            <span lang="ja" className="font-jp text-2xl font-bold tracking-widest text-dbz-orange">
              {nameJa}
            </span>
          )}
          {nameRomaji && (
            <span className="text-sm font-extrabold uppercase italic tracking-[0.2em] text-white/80">
              {nameRomaji}
            </span>
          )}
        </div>
      )}
      {badges && <div className="flex flex-wrap justify-center gap-3 pt-2">{badges}</div>}
      {children}
    </header>
  );
}
