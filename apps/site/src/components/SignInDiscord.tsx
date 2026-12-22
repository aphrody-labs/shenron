"use client";

import { authClient } from "@/lib/auth-client";
import { SITE_URL } from "@/lib/config";
import { useState } from "react";

const CANONICAL_HOST = new URL(SITE_URL).hostname.toLowerCase();

function resolveReturnPath(explicit?: string): string {
  if (explicit && explicit.startsWith("/") && !explicit.startsWith("//")) return explicit;
  if (typeof window !== "undefined") {
    const p = `${window.location.pathname}${window.location.search}`;
    if (p && p.startsWith("/") && !p.startsWith("/signin")) return p;
  }
  return "/dashboard";
}

function isNonCanonicalProductionHost(): boolean {
  if (typeof window === "undefined") return false;
  const host = window.location.hostname.toLowerCase();
  if (host === "localhost" || host === "127.0.0.1" || host === CANONICAL_HOST) return false;
  return host.endsWith(`.${CANONICAL_HOST}`);
}

export function SignInDiscord({
  callbackURL,
  className,
  children,
}: {
  callbackURL?: string;
  className?: string;
  children: React.ReactNode;
}) {
  const [loading, setLoading] = useState(false);
  return (
    <button
      type="button"
      disabled={loading}
      aria-busy={loading}
      onClick={async () => {
        if (loading) return;
        const targetCallback = resolveReturnPath(callbackURL);
        // Discord OAuth redirect_uri and __Secure- state cookies are bound to the canonical origin.
        if (isNonCanonicalProductionHost()) {
          window.location.assign(
            `${SITE_URL}/signin?callbackURL=${encodeURIComponent(targetCallback)}`,
          );
          return;
        }
        setLoading(true);
        const failsafe = window.setTimeout(() => setLoading(false), 8000);
        try {
          // Pass clean `/signin` so Better Auth appends the exact `?error=<code>` without shadowing it.
          const res = await authClient.signIn.social({
            provider: "discord",
            callbackURL: targetCallback,
            errorCallbackURL: "/signin",
          });
          if (res?.error) {
            window.clearTimeout(failsafe);
            setLoading(false);
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = `/signin?error=${encodeURIComponent(res.error.code ?? "server_error")}`;
            return;
          }
          // Better Auth répond en JSON avec {url, redirect: true}. On navigue
          // explicitement vers Discord pour déclencher l'écran OAuth.
          const oauthURL = res?.data?.url;
          if (res?.data?.redirect && typeof oauthURL === "string") {
            const parsed = new URL(oauthURL);
            if (parsed.origin === "https://discord.com") {
              window.clearTimeout(failsafe);
              window.location.assign(parsed.toString());
              return;
            }
          }
          window.clearTimeout(failsafe);
          setLoading(false);
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = "/signin";
        } catch {
          window.clearTimeout(failsafe);
          setLoading(false);
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.href = "/signin?error=server_error";
        }
      }}
      className={className}
    >
      {children}
    </button>
  );
}
