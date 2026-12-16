"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { allowsPublicAds, needsAdvertisingReset } from "@/lib/public-ads";
import { useAdsEligibility } from "@/lib/ads-eligibility";

export function PublicAdsScript({ client }: { client: string }) {
  const pathname = usePathname();
  const previousPath = useRef(pathname);
  const eligible = useAdsEligibility(pathname);
  const allowed = allowsPublicAds(pathname) && eligible;

  useEffect(() => {
    // Third-party scripts keep running after SPA navigation. A fresh document
    // removes the public advertising CMP before entering a staff or non-ad route.
    if (needsAdvertisingReset(previousPath.current, pathname)) window.location.reload();
    previousPath.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!allowed) return;
    // Consent Mode v2 defaults to `denied` in layout.tsx <head> before hydration.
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
  }, [allowed, client]);

  return null;
}
