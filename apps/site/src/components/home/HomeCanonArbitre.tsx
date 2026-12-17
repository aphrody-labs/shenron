/* oxlint-disable jsx-a11y/prefer-tag-over-role -- reviewed: legacy patterns, behavior preserved */
import Link from "next/link";
import type { HomeCanonConfig } from "@aphrody/shenron-config/home";
import type { CanonConfig } from "@/lib/canon-engine";
import { T } from "@/components/T";
import { HomeSection } from "./HomeSection";

/**
 * L'arbitre de canonicité sur l'accueil.
 *
 * Un `<form method="get">` vers `/wiki/canon` (`/wiki/canon?q=…`) :
 * navigation faite par le navigateur, résultat rendu côté serveur, page
 * partageable par son URL, lisible sans JavaScript. Le bloc est un composant
 * serveur pur : il reçoit la doctrine déjà lue par la page (pas de cookie, pas
 * d'en-tête, l'accueil reste cacheable) et n'affiche que ce qu'elle contient —
 * les rangs tels qu'ils sont définis, et des sujets tranchés à la main.
 */
export function HomeCanonArbitre({
  config,
  doctrine,
  references,
  compact = false,
  className = "",
}: {
  config: HomeCanonConfig;
  doctrine: CanonConfig;
  /** Nombre de preuves du corpus ingéré (table `canon_references`). */
  references: number;
  /** Mode barre Scouter fine d'une seule ligne pour l'accueil condensé. */
  compact?: boolean;
  className?: string;
}) {
  if (!config.enabled) return null;
  const rangs = doctrine.tiers;
  const sujets = config.sujets > 0 ? doctrine.entries.slice(0, config.sujets) : [];
  const placeholder = doctrine.placeholder?.trim() || config.placeholder;

  if (compact) {
    return (
      <div
        id="canon"
        className={`relative overflow-hidden rounded-2xl border border-amber-300/25 bg-gradient-to-r from-dbz-card/90 via-dbz-bg/90 to-dbz-card/85 px-3.5 py-3 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.75)] sm:px-4 ${className}`}
      >
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <form
            action="/wiki/canon"
            method="get"
            role="search"
            aria-labelledby="home-canon-form-label"
            className="flex min-w-0 flex-1 items-center gap-2"
          >
            <span id="home-canon-form-label" className="sr-only">
              <T k="home.canon.formLabel" />
            </span>
            <label htmlFor="home-canon-q" className="sr-only">
              <T k="home.canon.inputLabel" />
            </label>
            <input
              id="home-canon-q"
              name="q"
              type="search"
              required
              minLength={2}
              maxLength={400}
              placeholder={placeholder}
              autoComplete="off"
              enterKeyHint="search"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/50 px-3.5 text-sm text-white placeholder:text-white/45 transition-[border-color,box-shadow] duration-150 focus:border-amber-300/80 focus:shadow-[0_0_18px_-4px_rgba(254,134,72,0.45)] focus:outline-none"
            />
            <button
              type="submit"
              className="cursor-pointer min-h-11 shrink-0 rounded-xl bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-4 font-display text-xs font-extrabold text-black shadow-[0_4px_14px_-4px_rgba(254,134,72,0.5)] transition-[transform,filter] duration-150 ease-out hover:brightness-110 active:scale-[0.96] motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
            >
              <T k="home.canon.submit" />
            </button>
          </form>

          <div className="mobile-scroll-x flex flex-nowrap items-center gap-1.5 overflow-x-auto lg:shrink-0 lg:flex-wrap">
            {rangs.slice(0, 4).map((rang) => (
              <Link
                key={rang.id}
                href={`/wiki/canon?tier=${encodeURIComponent(rang.id)}`}
                className="inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-white/12 bg-white/[0.04] px-3 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-gold/60 hover:bg-white/[0.08] hover:text-white"
              >
                <span
                  aria-hidden
                  className="inline-block size-2 rounded-full"
                  style={{ backgroundColor: rang.couleur }}
                />
                {rang.court}
              </Link>
            ))}
            <Link
              href="/wiki/canon"
              className="ml-1 inline-flex min-h-11 shrink-0 items-center whitespace-nowrap px-2 text-xs font-semibold text-white/65 transition-colors hover:text-dbz-gold"
            >
              <T k="home.canon.counts" values={{ sujets: doctrine.entries.length, references }} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <HomeSection
      id="canon"
      title={config.title}
      subtitle={config.subtitle}
      moreHref="/wiki/canon"
      moreLabel={<T k="home.canon.readDoctrine" />}
      className={className}
    >
      <div className="relative overflow-hidden rounded-2xl border border-amber-300/20 bg-gradient-to-br from-dbz-card/90 via-dbz-bg/90 to-dbz-card/80 p-4 shadow-[0_12px_36px_-16px_rgba(0,0,0,0.75)] sm:p-6">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-28 bg-[radial-gradient(ellipse_60%_70%_at_50%_0%,rgba(254,134,72,0.14),transparent_72%)]"
        />
        <form
          action="/wiki/canon"
          method="get"
          role="search"
          aria-labelledby="home-canon-form-label"
          className="relative z-10 flex flex-col gap-2.5 sm:flex-row"
        >
          {/* Un composant serveur ne sait pas remplir un `aria-label` depuis le
					    dictionnaire — il n'a pas de contexte de langue. L'étiquette est
					    donc un nœud, traduit comme le reste, que l'élément désigne. */}
          <span id="home-canon-form-label" className="sr-only">
            <T k="home.canon.formLabel" />
          </span>
          <label htmlFor="home-canon-q" className="sr-only">
            <T k="home.canon.inputLabel" />
          </label>
          <input
            id="home-canon-q"
            name="q"
            type="search"
            required
            minLength={2}
            maxLength={400}
            placeholder={placeholder}
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-12 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/50 px-4 text-base text-white placeholder:text-white/45 transition-[border-color,box-shadow] duration-150 focus:border-amber-300/80 focus:shadow-[0_0_24px_-4px_rgba(254,134,72,0.45)] focus:outline-none"
          />
          <button
            type="submit"
            className="cursor-pointer min-h-12 rounded-xl bg-gradient-to-r from-dbz-orange via-amber-400 to-dbz-gold px-6 font-display text-sm font-extrabold text-black shadow-[0_6px_20px_-6px_rgba(254,134,72,0.55)] transition-[transform,filter] duration-150 ease-out hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.96] motion-reduce:transition-none motion-reduce:hover:translate-y-0 motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
          >
            <T k="home.canon.submit" />
          </button>
        </form>

        <p id="home-canon-rangs" className="sr-only">
          <T k="home.canon.tiersLabel" />
        </p>
        <ul className="relative z-10 mt-4 flex flex-wrap gap-2" aria-labelledby="home-canon-rangs">
          {rangs.map((rang) => (
            <li key={rang.id}>
              <Link
                href={`/wiki/canon?tier=${encodeURIComponent(rang.id)}`}
                className="flex items-center gap-2 rounded-full border border-white/12 bg-white/[0.04] px-3 py-1 text-xs font-semibold text-white/85 transition-colors hover:border-dbz-gold/60 hover:bg-white/[0.08] hover:text-white"
              >
                <span
                  aria-hidden
                  className="inline-block size-2.5 rounded-full shadow-[0_0_8px_currentColor]"
                  style={{ backgroundColor: rang.couleur, color: rang.couleur }}
                />
                {rang.court}
              </Link>
            </li>
          ))}
        </ul>

        {sujets.length > 0 && (
          <div className="mt-5">
            <p className="text-sm font-semibold text-white/70">
              <T k="home.canon.settled" />
            </p>
            <ul className="mt-2 divide-y divide-white/[0.06]">
              {sujets.map((sujet) => {
                const rang = rangs.find((t) => t.id === sujet.tier);
                return (
                  <li key={sujet.id}>
                    <Link
                      href={`/wiki/canon?q=${encodeURIComponent(sujet.title)}`}
                      className="group -mx-2 flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 transition-[background-color,scale] duration-150 ease-out hover:bg-white/[0.04] active:scale-[0.99] motion-reduce:transition-none motion-reduce:active:scale-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange"
                    >
                      <span
                        aria-hidden
                        className="inline-block size-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: rang?.couleur ?? "var(--muted-foreground)" }}
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-white transition-colors group-hover:text-dbz-gold">
                          {sujet.title}
                        </span>
                        <span className="block truncate text-xs text-white/55">
                          {rang?.court ?? sujet.tier}
                          {" — "}
                          {sujet.verdict}
                        </span>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <p className="mt-4 text-xs text-white/50">
          <T k="home.canon.counts" values={{ sujets: doctrine.entries.length, references }} />
        </p>
      </div>
    </HomeSection>
  );
}
