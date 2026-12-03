// SPDX-License-Identifier: Apache-2.0
"use client";
/**
 * The manga translation editor runs wherever an engine is reachable:
 *
 * - on a site served by `shenron-server`, when `/api/local/health` reports the `koharu`
 *   group: the engine is a `koharu-sdk` child reached through `/api/local/koharu`;
 * - on the public site, an authenticated account owns an isolated engine through `/api/studio`.
 * The first paint shows the presentation; the editor is fetched once an engine is available.
 */
import dynamic from "next/dynamic";
import { type ReactNode, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import type { LocalHealthResponse } from "@aphrody/shenron-api/contract";
import { SignInDiscord } from "@/components/SignInDiscord";
import { ShenronWebStudio, type StudioSource } from "@/components/studio/ShenronWebStudio";

const StudioDesktop = dynamic(() => import("./StudioDesktop"), { ssr: false });

/** `LOCAL_HEALTH_PATH` of the contract (a type import keeps zod out of this bundle). */
const LOCAL_HEALTH_PATH = "/api/local/health";

/** `true` when the serving `shenron-server` has the editor engine (one probe per page). */
async function localEngine(signal: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch(LOCAL_HEALTH_PATH, { cache: "no-store", signal });
    if (!response.ok && response.status !== 503) return false;
    const health = (await response.json()) as Partial<LocalHealthResponse>;
    return health.service === "shenron-server" && health.groups?.koharu?.available === true;
  } catch {
    return false;
  }
}

export function StudioEditor({
  fallback,
  source = null,
}: {
  fallback: ReactNode;
  source?: StudioSource | null;
}) {
  const [bridge, setBridge] = useState<"local" | "hosted" | null>(null);
  const [webStatus, setWebStatus] = useState<"signIn" | "unavailable" | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void localEngine(controller.signal)
      .then(async (available) => {
        if (controller.signal.aborted) return;
        if (available) {
          setBridge("local");
          return;
        }
        const response = await fetch("/api/studio/health", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        if (response.status === 401) {
          setWebStatus("signIn");
          return;
        }
        if (!response.ok || (await response.json()).available !== true) {
          setWebStatus("unavailable");
          return;
        }
        const transport = await import("@aphrody/shenron-koharu/transport");
        if (controller.signal.aborted) return;
        transport.configureKoharuBridge("/api/studio", true);
        setBridge("hosted");
        return undefined;
      })
      .catch(() => {
        if (!controller.signal.aborted) setWebStatus("unavailable");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    // The editor is about to open: stream and compile its canvas module meanwhile.
    if (!bridge) return;
    void import("@aphrody/shenron-ui/koharu")
      .then((editor) => editor.preloadCanvasModule())
      .catch(() => undefined);
  }, [bridge]);

  return bridge ? (
    <StudioDesktop />
  ) : (
    <div className="flex flex-col gap-6">
      <ShenronWebStudio source={source} />
      {webStatus && <WebAccess status={webStatus} />}
      {fallback}
    </div>
  );
}

function WebAccess({ status }: { status: "signIn" | "unavailable" }) {
  const t = useTranslations("library.studio");
  const returnPath =
    typeof window === "undefined" ? "/studio" : window.location.pathname + window.location.search;
  return (
    <section className="mx-auto my-6 w-[calc(100%-2rem)] max-w-6xl rounded-2xl border border-border bg-card p-5 text-card-foreground">
      <h2 className="text-lg font-semibold">{t("webTitle")}</h2>
      <p
        role={status === "unavailable" ? "status" : undefined}
        className="mt-2 text-sm text-muted-foreground"
      >
        {t(status === "signIn" ? "webText" : "webUnavailable")}
      </p>
      {status === "signIn" && (
        <SignInDiscord
          callbackURL={returnPath}
          className="mt-4 inline-flex min-h-12 items-center rounded-xl bg-primary px-5 font-semibold text-primary-foreground"
        >
          {t("webSignIn")}
        </SignInDiscord>
      )}
    </section>
  );
}
