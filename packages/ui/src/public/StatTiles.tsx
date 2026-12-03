/* oxlint-disable react/no-array-index-key -- behavior-preserving legacy pattern, reviewed */
/**
 * StatTiles — la rangée de compteurs, mesurés et jamais inventés.
 *
 * Chaque valeur vient d'un `COUNT` réel : un compteur décoratif (« 10 000+
 * fiches ! ») sur un wiki encyclopédique détruit la confiance qu'on met des mois
 * à construire. Un compteur inconnu affiche « — », pas un zéro trompeur.
 *
 * Responsive : deux colonnes sur mobile — à quatre, les nombres à quatre
 * chiffres se coupaient en deux lignes sur un écran de 360 px.
 *
 * Server component.
 */
import type { ReactNode } from "react";
import type { UiLinkComponent } from "../navigation/link";

export interface StatTile {
  label: ReactNode;
  value: number | null;
  /** Rend la tuile cliquable vers la rubrique correspondante. */
  href?: string;
  /** Précision sous la valeur (« cette semaine », « visibles »). */
  hint?: ReactNode;
}

export function StatTiles({
  items,
  className = "",
  linkComponent: Link = "a",
  formatNumber,
}: {
  items: readonly StatTile[];
  /**
   * Prints a value in the reader's language. A server component of a cached page cannot know
   * it, so the host passes a client island (the site: `<TNumber>`).
   */
  formatNumber: (value: number) => ReactNode;
  className?: string;
  linkComponent?: UiLinkComponent;
}) {
  if (items.length === 0) return null;
  return (
    <dl className={`grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 ${className}`}>
      {items.map((item, index) => {
        const body = (
          <>
            <dt className="font-display text-[0.6875rem] font-bold uppercase tracking-[0.14em] text-[var(--muted-foreground)]">
              {item.label}
            </dt>
            <dd className="mt-1.5 font-display text-[clamp(1.375rem,1.1rem+1.2vw,1.875rem)] font-bold leading-none tabular-nums text-card-foreground">
              {item.value === null ? "—" : formatNumber(item.value)}
            </dd>
            {item.hint && (
              <p className="mt-1 text-[0.6875rem] text-[var(--muted-foreground)]">{item.hint}</p>
            )}
          </>
        );
        // La clé était le libellé ; traduit, ce n'est plus une chaîne. Le
        // rang dans une liste écrite à la main l'est, lui, et il est stable.
        return item.href ? (
          <Link
            key={item.href ?? index}
            href={item.href}
            className="rounded-xl border border-border bg-card p-3.5 transition-colors hover:border-primary/60 sm:p-4"
          >
            {body}
          </Link>
        ) : (
          <div key={index} className="rounded-xl border border-border bg-card p-3.5 sm:p-4">
            {body}
          </div>
        );
      })}
    </dl>
  );
}
