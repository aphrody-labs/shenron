import type { ReactNode } from "react";
import type { BreadcrumbList, WithContext } from "schema-dts";
import { BreadcrumbTrail } from "@/components/BreadcrumbTrail";
import { T } from "@/components/T";
import { JsonLd } from "@/components/JsonLd";
import { SITE_URL } from "@/lib/config";
import { DEFAULT_LOCALE, getDictionary } from "@/lib/i18n";
import { isPathPublic } from "@aphrody/shenron-config/wiki-launch";
import { getLaunchConfig } from "@/lib/wiki-launch-config";

/**
 * Fil d'Ariane — UI **et** `BreadcrumbList` JSON-LD dans le même composant.
 *
 * Les deux vont ensemble par construction : Google n'affiche le fil d'Ariane
 * dans ses résultats que si le balisage décrit un chemin réellement présent sur
 * la page. Les avoir séparés (ce qui était le cas : 3 pages balisées, zéro fil
 * visible nulle part) garantissait de perdre le rich result et de laisser
 * l'utilisateur sans repère de profondeur dans une arborescence à 4 niveaux.
 *
 * « Accueil » est ajouté d'office : `items` ne décrit que le chemin SOUS la
 * racine. Le dernier élément est la page courante — il n'est jamais un lien
 * (règle schema.org ET bon sens UX : on ne se lie pas à soi-même).
 *
 * Le fil VISIBLE est confié au shell (`ShellTrail`) : la barre du haut l'affiche en entier
 * sur desktop et en fait un bouton « retour » vers le maillon parent sur mobile. Une page
 * n'a donc jamais deux fils superposés ; hors shell, il se rend en place.
 */
/**
 * `label` est la chaîne de RÉFÉRENCE : elle part dans le `BreadcrumbList`
 * JSON-LD, qui s'indexe et ne se traduit donc pas côté client. `display` est ce
 * que le lecteur voit — un `<T>` quand le maillon a une clé de dictionnaire.
 */
export type Crumb = { label: string; display?: ReactNode; href?: string };

const MEDIA_ORIGIN = "https://dbmedia.fun";

function resolveBreadcrumbItemUrl(href: string, origin: string): string {
  if (/^https?:\/\//i.test(href)) return href;
  const base = origin.replace(/\/+$/, "");
  let path = href.startsWith("/") ? href : `/${href}`;
  if (
    base === MEDIA_ORIGIN &&
    (path === "/wiki/manga" ||
      path.startsWith("/wiki/manga/") ||
      path === "/wiki/databooks" ||
      path.startsWith("/wiki/databooks/") ||
      path === "/wiki/gifs" ||
      path.startsWith("/wiki/gifs/") ||
      path === "/wiki/music" ||
      path.startsWith("/wiki/music/"))
  ) {
    path = path.slice("/wiki".length);
  }
  return `${base}${path}`;
}

export async function Breadcrumbs({
  items,
  className = "",
  origin = SITE_URL,
}: {
  items: Crumb[];
  /** Extra classes for the `<nav>` container. */
  className?: string;
  /** Canonical origin for JSON-LD `BreadcrumbList` item URLs (defaults to `SITE_URL`). */
  origin?: string;
}) {
  // Closed sections from /admin/launch must not emit dead links in BreadcrumbList.
  const cfg = await getLaunchConfig().catch(() => null);
  // The JSON-LD name of the root crumb is the reference-language catalogue value.
  const home = getDictionary(DEFAULT_LOCALE).shell.home;
  const brut: Crumb[] = [{ label: home, display: <T k="shell.home" />, href: "/" }, ...items];
  const trail: Crumb[] = brut.map((c) =>
    c.href && cfg && !isPathPublic(c.href, cfg) ? { label: c.label, display: c.display } : c,
  );

  const schema: WithContext<BreadcrumbList> = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((c, i) => ({
      "@type": "ListItem" as const,
      position: i + 1,
      name: c.label,
      // Omit `item` on the final crumb (current page) per Schema.org guidance.
      ...(c.href ? { item: resolveBreadcrumbItemUrl(c.href, origin) } : {}),
    })),
  };

  return (
    <>
      <JsonLd data={schema} />
      <BreadcrumbTrail
        items={trail.map((c) => ({ label: c.display ?? c.label, href: c.href }))}
        className={className}
      />
    </>
  );
}
