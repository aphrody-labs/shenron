import { isWorkshopStaffPath } from "@/lib/library";
import { staffLegacyRedirect } from "@/lib/legacy-routes";

// Routes excluded from Google AdSense per Google Publisher Policies:
// - Staff / private workspaces
// - Screens without publisher content (auth, account, settings, coming-soon, preview, embed)
// - Payment / checkout / donation flows
// - Third-party video streaming embeds (/tv, /watch)
const NO_AD_PREFIXES = [
  "/admin",
  "/admin-access",
  "/studio",
  "/desktop",
  "/signin",
  "/forgot-password",
  "/reset-password",
  "/two-factor",
  "/oauth",
  "/account",
  "/settings",
  "/coming-soon",
  "/preview",
  "/embed",
  "/donations",
  "/vip",
  "/shop",
  "/tv",
  "/watch",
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
