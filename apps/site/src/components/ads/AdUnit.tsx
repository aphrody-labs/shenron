"use client";
/* oxlint-disable react/exhaustive-effect-dependencies -- reviewed: legacy patterns, behavior preserved */

/**
 * AdUnit — bloc AdSense manuel, sûr pour un App Router.
 *
 * Ce que le snippet officiel d'AdSense ne gère pas et qu'on gère ici :
 *
 *  - **Navigation SPA** : `adsbygoogle.push({})` ne « rafraîchit » pas un `<ins>`
 *    déjà rempli. Sans remontage, une même annonce resterait figée d'une page à
 *    l'autre. On clé le `<ins>` sur le pathname → nouveau nœud DOM, nouveau push.
 *  - **Double push** (StrictMode, re-render) : AdSense marque le `<ins>` traité
 *    via `data-adsbygoogle-status="done"` ; on relit cet attribut avant de
 *    pousser, sinon la console crache `adsbygoogle.push() error: TagError`.
 *  - **Invendus** : quand aucune enchère ne remplit, AdSense pose
 *    `data-ad-status="unfilled"` et laisse un bloc vide. On l'observe pour
 *    replier complètement le conteneur (pas de trou blanc au milieu du contenu).
 *  - **CLS** : on réserve la hauteur de l'emplacement avant remplissage, puis on
 *    la relâche — l'annonce ne pousse pas le contenu vers le bas.
 *  - **Aucune réponse du tout** : bloqueur de publicité, script jamais chargé,
 *    consentement refusé côté CMP… `adsbygoogle.push()` ne lève PAS dans ces
 *    cas (empiler dans un tableau réussit toujours) et AdSense ne pose jamais
 *    `data-ad-status`. La réservation de hauteur serait alors définitive : un
 *    trou de 120 à 260 px au milieu de l'article. On la relâche donc au bout de
 *    `DELAI_REPLI_MS` sans démonter le bloc — si l'annonce arrive plus tard,
 *    elle s'affiche quand même.
 *  - **Largeur nulle** : un `<ins>` responsive monté dans un parent de largeur 0
 *    échoue (`availableWidth=0`) et reste vide définitivement. On attend une
 *    largeur mesurable avant de pousser.
 *
 * Un emplacement dont l'ID de bloc n'est pas posé en env ne rend rien (cf.
 * `@/lib/ads`) : la page est identique à aujourd'hui tant que le bloc n'existe
 * pas côté console AdSense.
 */

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLangue } from "@/lib/i18n/client";
import { useT } from "@/components/T";
import { AD_PLACEMENTS, ADSENSE_CLIENT, getAdPlacement, type AdPlacement } from "@/lib/ads";
import { useAdsEligibility } from "@/lib/ads-eligibility";
import { isAdEligibleHost } from "@/lib/public-ads";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

interface AdUnitProps {
  /** Emplacement logique (résolu en ID de bloc via l'env). */
  placement: AdPlacement;
  /** Classes du conteneur (marges verticales notamment). */
  className?: string;
  /**
   * Libellé affiché au-dessus du bloc. Les règles AdSense imposent que la
   * publicité ne puisse pas être confondue avec le contenu éditorial —
   * « Publicité » est le libellé attendu côté FR. `null` pour l'omettre sur les
   * formats déjà auto-libellés (multiplex).
   */
  label?: string | null;
}

interface DirectCampaignCandidate {
  campaignId: string;
  creativeId: string;
  format: "banner" | "native" | "rectangle";
  headline: string;
  body: string | null;
  imageUrl: string | null;
}

interface ResolvedDirectAd extends DirectCampaignCandidate {
  destinationUrl: string;
}

/**
 * Au-delà de ce délai sans le moindre signe d'AdSense, on considère que rien ne
 * viendra remplir l'emplacement. Pour éviter tout décalage de mise en page (CLS),
 * on ne replie le bloc que s'il se trouve strictement sous le viewport courant.
 */
const DELAI_REPLI_MS = 4000;
const DIRECT_CACHE_TTL_MS = 60_000;
const DIRECT_FETCH_TIMEOUT_MS = 350;
const LAZY_ROOT_MARGIN = "350px 0px";

const directCampaignCache = new Map<
  string,
  { expiresAt: number; request: Promise<DirectCampaignCandidate[]> }
>();

function fetchWithTimeout(input: string, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return fetch(input, { cache: "no-store", signal: controller.signal }).finally(() => {
    window.clearTimeout(timer);
  });
}

function getDirectCampaignCandidates(
  placement: AdPlacement,
  pathname: string,
  locale: "fr" | "en" | "ja",
): Promise<DirectCampaignCandidate[]> {
  const section = pathname.split("/").slice(0, 2).join("/") || "/";
  const cacheKey = `${placement}:${locale}:${section}`;
  const now = Date.now();
  const cached = directCampaignCache.get(cacheKey);
  if (cached && cached.expiresAt > now) return cached.request;

  const params = new URLSearchParams({ placement, path: pathname, locale });
  const request = fetchWithTimeout(`/api/ads/campaigns?${params}`, DIRECT_FETCH_TIMEOUT_MS)
    .then(async (response) => {
      if (!response.ok) return [];
      const payload: unknown = await response.json();
      if (!payload || typeof payload !== "object" || !("ads" in payload)) return [];
      const ads = payload.ads;
      if (!Array.isArray(ads) || !ads.length) return [];
      const candidates: DirectCampaignCandidate[] = [];
      for (const ad of ads) {
        if (!ad || typeof ad !== "object") continue;
        const row = ad as Record<string, unknown>;
        if (
          typeof row.creativeId !== "string" ||
          typeof row.headline !== "string" ||
          typeof row.campaignId !== "string" ||
          !["banner", "native", "rectangle"].includes(String(row.format))
        ) {
          continue;
        }
        candidates.push({
          campaignId: row.campaignId,
          creativeId: row.creativeId,
          format: row.format as "banner" | "native" | "rectangle",
          headline: row.headline,
          body: typeof row.body === "string" ? row.body : null,
          imageUrl: typeof row.imageUrl === "string" ? row.imageUrl : null,
        });
      }
      return candidates;
    })
    .catch(() => {
      // Do not cache transient timeouts or network errors for 60s.
      directCampaignCache.delete(cacheKey);
      return [];
    });

  directCampaignCache.set(cacheKey, { expiresAt: now + DIRECT_CACHE_TTL_MS, request });
  return request;
}

function isStrictlyBelowViewport(el: HTMLElement): boolean {
  return el.getBoundingClientRect().top >= window.innerHeight;
}

export function AdUnit(props: AdUnitProps) {
  const pathname = usePathname();
  return <AdUnitSlot key={pathname ?? ""} pathname={pathname} {...props} />;
}

function AdUnitSlot({
  pathname,
  placement,
  className = "",
  label,
}: AdUnitProps & { pathname: string | null }) {
  const t = useT();
  const labelText = label === undefined ? t("ads.label") : label;
  const removeAdsLabel = t("ads.removeAds");
  const spec = getAdPlacement(placement);
  const directPlacement = process.env.NODE_ENV === "development" ? null : placement;
  const { locale } = useLangue();
  const eligible = useAdsEligibility(pathname);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [directStatus, setDirectStatus] = useState<"idle" | "resolved">(
    directPlacement ? "idle" : "resolved",
  );
  // `sans-reponse` : délai expiré sans réponse d'AdSense — ne replie jamais si visible.
  const [state, setState] = useState<"pending" | "filled" | "unfilled" | "sans-reponse">("pending");
  const [collapsed, setCollapsed] = useState(false);
  const [directAd, setDirectAd] = useState<ResolvedDirectAd | null>(null);

  // `eligible` is always false during SSR/initial hydration and only turns true after
  // `useAdsEligibility` resolves on the client, so checking window/DOM here is hydration-safe.
  const hostBlocked =
    eligible &&
    typeof window !== "undefined" &&
    (!isAdEligibleHost(window.location.hostname) ||
      document.querySelector('[data-ads-blocked="true"]') !== null);

  // Lazy-activate each slot via IntersectionObserver (rootMargin 350px) to maximize Active View viewability.
  useEffect(() => {
    if (!eligible || hostBlocked || inView) return;
    if (!isAdEligibleHost(window.location.hostname)) return;
    if (document.querySelector('[data-ads-blocked="true"]')) return;
    const host = hostRef.current;
    if (!host) return;
    if (typeof IntersectionObserver === "undefined") {
      let active = true;
      queueMicrotask(() => {
        if (active) setInView(true);
      });
      return () => {
        active = false;
      };
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          io.disconnect();
        }
      },
      { rootMargin: LAZY_ROOT_MARGIN },
    );
    io.observe(host);
    return () => {
      io.disconnect();
    };
  }, [eligible, hostBlocked, inView, pathname, spec]);

  // Resolve direct sponsor campaigns BEFORE pushing an AdSense auction.
  useEffect(() => {
    if (!eligible || hostBlocked || !pathname || !directPlacement || !inView) return;
    if (
      !isAdEligibleHost(window.location.hostname) ||
      document.querySelector('[data-ads-blocked="true"]')
    ) {
      return;
    }

    let active = true;
    const normalizedLocale: "fr" | "en" | "ja" =
      locale === "en" || locale === "ja" ? locale : "fr";

    void getDirectCampaignCandidates(directPlacement, pathname, normalizedLocale)
      .then(async (candidates) => {
        for (const candidate of candidates) {
          const impressionParams = new URLSearchParams({
            placement: directPlacement,
            path: pathname,
            locale: normalizedLocale,
            campaign: candidate.campaignId,
            creative: candidate.creativeId,
          });
          const impression = await fetchWithTimeout(
            `/api/ads/impression?${impressionParams}`,
            DIRECT_FETCH_TIMEOUT_MS,
          );
          if (!impression.ok) continue;
          const receipt: unknown = await impression.json();
          if (!receipt || typeof receipt !== "object" || !("ad" in receipt)) continue;
          const rendered = receipt.ad;
          if (
            !rendered ||
            typeof rendered !== "object" ||
            !("destinationUrl" in rendered) ||
            typeof rendered.destinationUrl !== "string"
          ) {
            continue;
          }
          return {
            ...candidate,
            destinationUrl: rendered.destinationUrl,
          };
        }
        return null;
      })
      .then((ad) => {
        if (active) {
          setDirectAd(ad);
          setDirectStatus("resolved");
        }
        return ad;
      })
      .catch(() => {
        if (active) {
          setDirectAd(null);
          setDirectStatus("resolved");
        }
      });

    return () => {
      active = false;
    };
  }, [directPlacement, eligible, hostBlocked, inView, locale, pathname]);

  // Trigger AdSense push only when in/near viewport AND no direct sponsor claimed the slot.
  useEffect(() => {
    if (!spec || !eligible || hostBlocked || !inView || directStatus !== "resolved" || directAd) {
      return;
    }
    if (!isAdEligibleHost(window.location.hostname)) return;
    if (document.querySelector('[data-ads-blocked="true"]')) return;
    const host = hostRef.current;
    const ins = host?.querySelector<HTMLElement>("ins.adsbygoogle");
    if (!host || !ins) return;

    const collapseIfSafe = () => {
      if (isStrictlyBelowViewport(host)) setCollapsed(true);
    };

    const observer = new MutationObserver(() => {
      const status = ins.getAttribute("data-ad-status");
      if (status === "unfilled") {
        setState("unfilled");
        collapseIfSafe();
      } else if (status === "filled") {
        setState("filled");
        setCollapsed(false);
      }
    });
    observer.observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });

    let cancelled = false;
    const push = () => {
      if (cancelled) return;
      if (host.offsetWidth === 0) {
        requestAnimationFrame(push);
        return;
      }
      if (ins.dataset.adsbygoogleStatus) return;
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch {
        setState("unfilled");
        collapseIfSafe();
      }
    };
    push();

    // Never collapse a visible slot on timeout (zero-CLS protection); only collapse if below viewport.
    const repli = window.setTimeout(() => {
      setState((s) => (s === "pending" ? "sans-reponse" : s));
      collapseIfSafe();
    }, DELAI_REPLI_MS);

    return () => {
      cancelled = true;
      observer.disconnect();
      window.clearTimeout(repli);
    };
  }, [spec, pathname, eligible, hostBlocked, inView, directStatus, directAd]);

  // En développement, aucun `<ins>` réel n'est poussé (charger de vraies
  // annonces hors production est un motif de suspension du compte AdSense) :
  // on rend un gabarit à la bonne empreinte pour valider la mise en page.
  if (!spec && process.env.NODE_ENV === "development") {
    const shape = AD_PLACEMENTS[placement];
    return (
      <div
        className={`ed-no-print print:hidden grid w-full place-items-center rounded-sm border border-dashed border-white/15 bg-white/[0.02] text-[11px] uppercase tracking-[0.18em] text-white/50 ${className}`}
        style={{ minHeight: shape.minHeight }}
      >
        {t("ads.developmentPlacement", { placement, format: shape.format })}
      </div>
    );
  }

  if (process.env.NODE_ENV !== "development" && (!eligible || hostBlocked)) return null;

  if (directAd) {
    return (
      <aside
        className={`rounded-xl border border-white/12 bg-white/[0.035] p-4 ${className}`}
        aria-label={t("ads.sponsored")}
      >
        <p className="mb-2 text-center text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">
          {t("ads.sponsored")}
        </p>
        <a
          className="flex items-center gap-4 text-inherit no-underline"
          href={directAd.destinationUrl}
          target="_blank"
          rel="sponsored nofollow noopener noreferrer"
          data-ad-creative={directAd.creativeId}
        >
          {directAd.imageUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              className="max-h-28 max-w-40 rounded-lg object-contain"
              src={directAd.imageUrl}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
            />
          )}
          <span className="min-w-0">
            <strong className="block">{directAd.headline}</strong>
            {directAd.body && (
              <span className="mt-1 block text-sm text-white/70">{directAd.body}</span>
            )}
          </span>
        </a>
      </aside>
    );
  }

  if (!spec) {
    if (!directPlacement) return null;
    // Lightweight IntersectionObserver sentinel so direct campaigns can still load lazily.
    return <div ref={hostRef} className="ed-no-print print:hidden w-full" aria-hidden />;
  }

  const showHeader =
    (Boolean(labelText) || Boolean(removeAdsLabel)) &&
    !collapsed &&
    state !== "unfilled" &&
    state !== "sans-reponse";

  return (
    <div
      ref={hostRef}
      // Jamais d'annonce à l'impression. `print:hidden` couvre tous les points d'appel.
      className={`ed-no-print print:hidden w-full ${collapsed ? "hidden" : ""} ${className}`}
      // Reserve full slot height while not collapsed and not yet filled to prevent CLS.
      style={!collapsed && state !== "filled" ? { minHeight: spec.minHeight } : undefined}
      aria-hidden={collapsed}
    >
      {showHeader && (
        <div className="mb-3 flex items-center justify-center gap-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/50">
          {labelText && <span>{labelText}</span>}
          {removeAdsLabel && (
            <Link
              href="/vip"
              className="underline decoration-white/30 underline-offset-2 transition-colors hover:text-white/80"
            >
              {removeAdsLabel}
            </Link>
          )}
        </div>
      )}
      <ins
        // Clé sur le pathname : force un nœud neuf à chaque page (cf. en-tête).
        key={`${spec.slot}-${pathname}`}
        className="adsbygoogle block"
        style={{ display: "block" }}
        data-ad-client={ADSENSE_CLIENT}
        data-ad-slot={spec.slot}
        data-ad-format={spec.format}
        data-ad-layout={spec.layout}
        data-ad-layout-key={spec.layoutKey}
        // Laisse le bloc occuper toute la largeur disponible sur mobile.
        data-full-width-responsive="true"
      />
    </div>
  );
}
