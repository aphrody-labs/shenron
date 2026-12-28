import { isWorkshopStaffPath } from "@/lib/library";
import { staffLegacyRedirect } from "@/lib/legacy-routes";

const AD_ELIGIBLE_HOSTS: ReadonlySet<string> = new Set([
  "dragonballfr.com",
  "www.dragonballfr.com",
  "wiki.dragonballfr.com",
  "games.dragonballfr.com",
]);

const DEV_LOCAL_HOSTS: ReadonlySet<string> = new Set(["localhost", "127.0.0.1"]);

/**
 * Only the editorial apex and its public encyclopedia/games hosts are eligible
 * for Google AdSense. Media mirrors (`dbmedia.fun`), staging (`dev.*`), legacy
 * subdomains (`tv.*`, `manga.*`), and asset CDNs are excluded.
 */
export function isAdEligibleHost(hostname: string | null | undefined): boolean {
  if (!hostname) return false;
  const normalized = hostname.trim().toLowerCase().replace(/:\d+$/, "");
  if (AD_ELIGIBLE_HOSTS.has(normalized)) return true;
  if (process.env.NODE_ENV !== "production" && DEV_LOCAL_HOSTS.has(normalized)) return true;
  return false;
}

// Routes excluded from Google AdSense per Google Publisher Policies:
// - Staff / private workspaces
// - Screens without publisher content (auth, account, settings, search, forms, coming-soon, preview, embed)
// - Payment / checkout / donation flows
// - Third-party video streaming embeds (/tv, /watch)
const NO_AD_PREFIXES = [
  "/admin",
  "/admin-access",
  "/studio",
  "/desktop",
  "/signin",
  "/signup",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/two-factor",
  "/oauth",
  "/account",
  "/settings",
  "/dashboard",
  "/profile",
  "/favorites",
  "/watchlist",
  "/coming-soon",
  "/preview",
  "/embed",
  "/donations",
  "/vip",
  "/shop",
  "/tv",
  "/watch",
  "/wiki/search",
  "/wiki/contribute",
  "/wiki/corrections",
  "/wiki/random",
  "/wiki/manga/review",
  "/ask",
  "/lens",
  "/canvas",
  "/catalog",
  "/assets",
  "/download",
  "/pws",
  "/tierlists/new",
  "/tierlists/mine",
] as const;

export function allowsPublicAds(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    !NO_AD_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)) &&
    !isWorkshopStaffPath(pathname) &&
    staffLegacyRedirect(pathname) === null
  );
}

export function needsAdvertisingReset(
  previousPath: string | null,
  nextPath: string | null,
): boolean {
  return allowsPublicAds(previousPath) && !allowsPublicAds(nextPath);
}
