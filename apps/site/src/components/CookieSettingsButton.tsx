"use client";
// SPDX-License-Identifier: Apache-2.0
import { useCallback } from "react";
import { useTranslations } from "next-intl";

interface GoogleFcApi {
  callbackQueue?: Array<() => void>;
  showRevocationMessage?: () => void;
}

declare global {
  interface Window {
    googlefc?: GoogleFcApi;
  }
}

/**
 * Persistent GDPR / Google EU User Consent Policy revocation trigger.
 * Opens Google Funding Choices CMP when loaded, otherwise dispatches an event
 * so the fallback ConsentGate banner reopens immediately.
 */
export function CookieSettingsButton({ className }: { className?: string }) {
  const t = useTranslations("privacy");

  const handleOpen = useCallback(() => {
    if (typeof window === "undefined") return;
    if (typeof window.googlefc?.showRevocationMessage === "function") {
      window.googlefc.showRevocationMessage();
      return;
    }
    if (Array.isArray(window.googlefc?.callbackQueue)) {
      let opened = false;
      window.googlefc.callbackQueue.push(() => {
        if (typeof window.googlefc?.showRevocationMessage === "function") {
          opened = true;
          window.googlefc.showRevocationMessage();
        }
      });
      setTimeout(() => {
        if (!opened) window.dispatchEvent(new CustomEvent("dbfr:open-consent"));
      }, 250);
      return;
    }
    window.dispatchEvent(new CustomEvent("dbfr:open-consent"));
  }, []);

  return (
    <button type="button" onClick={handleOpen} className={className}>
      {t("manageCookies")}
    </button>
  );
}
