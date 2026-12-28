"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { allowsPublicAds, isAdEligibleHost, needsAdvertisingReset } from "@/lib/public-ads";
import { useAdsEligibility } from "@/lib/ads-eligibility";

const ELIGIBILITY_RELOAD_GRACE_MS = 1500;

export function PublicAdsScript({ client }: { client: string }) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const hadEligibleRef = useRef(false);
  const eligible = useAdsEligibility(pathname);
  const allowed = allowsPublicAds(pathname) && eligible;

  useEffect(() => {
    // Third-party scripts keep running after SPA navigation. A fresh document
    // removes the public advertising CMP before entering a staff or non-ad route.
    if (needsAdvertisingReset(previousPath.current, pathname)) window.location.reload();
    previousPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (eligible) {
      hadEligibleRef.current = true;
      return;
    }
    if (!hadEligibleRef.current) return;
    // Wait briefly so transient SPA pathname transitions that immediately re-resolve
    // to eligible do not trigger reloads; reload cleanly if a visitor just became VIP.
    const timer = window.setTimeout(() => {
      const hasAdScript = document.querySelector(
        'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]',
      );
      if (hasAdScript) window.location.reload();
    }, ELIGIBILITY_RELOAD_GRACE_MS);
    return () => {
      window.clearTimeout(timer);
    };
  }, [eligible]);

  useEffect(() => {
    if (!allowed || !pathname) return;
    if (!isAdEligibleHost(window.location.hostname)) return;
    if (document.querySelector('[data-ads-blocked="true"]')) return;
    // Consent Mode v2 defaults to `denied` in EEA/UK/CH in layout.tsx <head> before hydration.
    // Load adsbygoogle.js directly on eligible public routes so Google's certified
    // IAB TCF v2.2 CMP (__tcfapi, awaited by ConsentGate) and AdSense site crawlers
    // can initialize without deadlocking behind the non-certified fallback banner.
    const src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(client)}`;
    if (document.querySelector(`script[src="${src}"]`)) return;
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.crossOrigin = "anonymous";
    document.head.appendChild(script);
  }, [allowed, client, pathname]);

  return null;
}
