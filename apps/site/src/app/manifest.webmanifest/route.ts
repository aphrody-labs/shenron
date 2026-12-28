import { normalizeLocale } from "@/lib/i18n";
import { pwaText, pwaTheme, pwaPalette } from "@/lib/pwa";
import { isTvHostname } from "@/lib/tv";

const shortcutIcons = [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }];

export function GET(request: Request) {
  const reqUrl = new URL(request.url);
  const forwardedHost = (
    request.headers.get("x-forwarded-host") ||
    request.headers.get("host") ||
    ""
  )
    .split(",")[0]!
    .trim();
  const hostname = forwardedHost ? forwardedHost.replace(/:\d+$/, "") : reqUrl.hostname;
  const lang = normalizeLocale(reqUrl.searchParams.get("lang"));
  const t = pwaText(lang);
  const colors = pwaPalette[pwaTheme(reqUrl.searchParams.get("theme"))];
  const isTv = isTvHostname(hostname);

  return Response.json(
    {
      id: "/",
      scope: "/",
      start_url: "/",
      lang,
      name: isTv ? "DBMedia — Dragon Ball France Media" : "DBFR — Dragon Ball France",
      short_name: isTv ? "DBMedia" : "DBFR",
      description: t("description"),
      display: "standalone",
      display_override: ["window-controls-overlay", "standalone", "minimal-ui"],
      orientation: "any",
      categories: isTv ? ["entertainment", "video", "books"] : ["entertainment", "books", "education"],
      dir: "ltr",
      prefer_related_applications: false,
      launch_handler: { client_mode: ["navigate-existing", "auto"] },
      background_color: colors.background,
      theme_color: colors.background,
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
        { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
      ],
      shortcuts: isTv
        ? [
            { name: "Épisodes", short_name: "Épisodes", url: "/", icons: shortcutIcons },
            { name: "Films & OAV", short_name: "Films", url: "/movies", icons: shortcutIcons },
            { name: "Manga", short_name: "Manga", url: "/manga", icons: shortcutIcons },
            { name: "Databooks", short_name: "Databooks", url: "/databooks", icons: shortcutIcons },
            {
              name: "Chronologie",
              short_name: "Chronologie",
              url: "/timeline",
              icons: shortcutIcons,
            },
          ]
        : [
            { name: t("wiki"), short_name: t("wiki"), url: "/wiki", icons: shortcutIcons },
            { name: t("games"), short_name: t("games"), url: "/games", icons: shortcutIcons },
            { name: t("home"), short_name: t("home"), url: "/", icons: shortcutIcons },
          ],
    },
    {
      headers: {
        "Content-Type": "application/manifest+json; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
