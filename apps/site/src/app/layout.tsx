import type { Metadata } from "next";
import { pwaPalette } from "@/lib/pwa";
import "./fonts.css";
import "./globals.css";
import { FONT_PRELOADS } from "@/lib/font-preloads";
// Conséquences de la barre de navigation basse (réserve sous le contenu,
// remontée des pastilles flottantes et du bandeau de consentement).
import "@aphrody/shenron-ui/barre-nav.css";
import dynamic from "next/dynamic";
import { GoogleAnalytics } from "@next/third-parties/google";
import { DeferredGoogleTagManager } from "@/components/DeferredGoogleTagManager";
import { ShellBoot } from "@aphrody/shenron-ui/navigation/ShellBoot";
import { SiteShell } from "@/components/SiteShell";
import { LocaleProvider } from "@/lib/i18n/client";
import { T } from "@/components/T";
import { PageTransition } from "@/components/PageTransition";
import { NavigationProgress } from "@/components/NavigationProgress";
import { PageViewTracker } from "@/components/PageViewTracker";
import { ConsentGate } from "@/components/ConsentGate";
import { PublicAdsScript } from "@/components/ads/PublicAdsScript";
import { ChunkReloadGuard } from "@/components/ChunkReloadGuard";
import { SiteJsonLd } from "@/components/SiteJsonLd";
import { DISCORD_CDN } from "@aphrody/shenron-config/public-urls";
import { API_ORIGIN, ASSET_ORIGIN, CDN_ORIGIN, SITE_URL, STATIC_PREFIX } from "@/lib/config";
import { env } from "@/lib/env";
import { getSiteTheme } from "@/lib/theme-config";
import { themeCssVars } from "@/lib/site-theme";
import { EPISODE_THEME_BOOT } from "@/lib/episode-theme";
import { ARC_THEME_BOOT } from "@/lib/arc-theme";
import { PwaProvider } from "@/components/PwaProvider";
import { DRAGON_BALL_CORE_KEYWORDS } from "@/lib/seo-keywords";

// FAB Discord lazy : composant client gated par localStorage, jamais critical.
/** Site map for LLM agents (llmstxt.org), linked from <head> and the HTTP `Link` header. */
const LLMS_TXT = { title: "llms.txt", href: "/llms.txt" } as const;
const RSS_FEED = { title: "Dragon Ball France RSS", href: "/news/rss.xml" } as const;
const OPENSEARCH_XML = { title: "DBFR — Dragon Ball", href: "/opensearch.xml" } as const;

const DiscordInviteFAB = dynamic(() =>
  import("@/components/DiscordInviteFAB").then((m) => m.DiscordInviteFAB),
);
const DragonBallHunterWidget = dynamic(() =>
  import("@/components/community/DragonBallHunterWidget").then((m) => m.DragonBallHunterWidget),
);
const WikiPageActions = dynamic(() =>
  import("@/components/WikiPageActions").then((m) => m.WikiPageActions),
);

// Bouton flottant « Signaler une erreur » (îlot client, jamais critical).
const ReportButton = dynamic(() => import("@/components/ReportButton").then((m) => m.ReportButton));

// Polices : servies par le CDN (`public/fonts`, `./fonts.css` généré par
// `scripts/fonts.ts`), plus par `next/font` — le build Next ne télécharge ni ne traite
// aucune police. Variables `--font-*` posées sur `:root` par la feuille.

// SaiyanSans + DBSScouter ne sont plus chargées : les tokens `font-saiyan` et
// `font-scouter` sont remappés sur Google Sans Flex (globals.css) pour la
// lisibilité — DBSScouter rendait des glyphes aliens illisibles. Aucun
// composant ne charge donc ces .ttf décoratifs.

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),

  title: {
    default: "DBFR — Dragon Ball France",
    template: "%s — DBFR",
  },
  description:
    "Un voyage à travers l'univers Dragon Ball en français : personnages, sagas, planètes, films, jeux et actualités anime + manga.",
  applicationName: "DBFR",
  authors: [{ name: "Dragon Ball France (DBFR)", url: SITE_URL }],
  creator: "Dragon Ball France (DBFR)",
  publisher: "Dragon Ball France (DBFR)",
  category: "entertainment",
  keywords: [...DRAGON_BALL_CORE_KEYWORDS],
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-16.png", type: "image/png", sizes: "16x16" },
      { url: "/favicon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-48.png", type: "image/png", sizes: "48x48" },
      { url: "/favicon-96.png", type: "image/png", sizes: "96x96" },
    ],
    apple: { url: "/apple-touch-icon.png", sizes: "180x180" },
    shortcut: "/favicon.ico",
    other: [{ rel: "mask-icon", url: "/safari-pinned-tab.svg", color: "#e78220" }],
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    alternateLocale: ["en_US", "ja_JP"],
    siteName: "DBFR",
    // Default OG image = `app/opengraph-image.tsx` (1200x630 brand card), inherited when no page image is set.
  },
  twitter: {
    card: "summary_large_image",
    site: "@dragonballfr",
    creator: "@dragonballfr",
  },
  // Uniquement si la vraie valeur est posée en env — pas de placeholder factice
  // dans le <head> (bruit Search Console / meta AdSense inerte sinon).
  verification: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
  other: {
    // Tuile Windows : pas de browserconfig.xml, les deux meta suffisent.
    "msapplication-TileColor": pwaPalette.neutral.background,
    "msapplication-TileImage": "/mstile-150.png",
    ...(env.NEXT_PUBLIC_ADSENSE_CLIENT
      ? { "google-adsense-account": env.NEXT_PUBLIC_ADSENSE_CLIENT }
      : {}),
  },
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: pwaPalette.neutral.background,
  colorScheme: "dark light" as const,
  viewportFit: "cover" as const,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const gtmId = env.NEXT_PUBLIC_GTM_ID || "GTM-KLSS5787";
  // Thème de design global (éditeur /admin/design). Sans thème posé → chaîne vide
  // → aucune injection, la palette d'origine de globals.css s'applique. Lecture
  // DB sans cookies/headers → cache CDN préservé sur toutes les pages.
  const themeCss = themeCssVars(await getSiteTheme());

  return (
    // The bootstrap restores local theme attributes before hydration; children still hydrate normally.
    <html lang="fr" className="dark" suppressHydrationWarning dir="ltr">
      <head>
        {/* Polices critiques : même origine que `fonts.css` sous Workers Static Assets. */}
        {FONT_PRELOADS.map((href) => (
          <link
            key={href}
            rel="preload"
            href={
              href.startsWith("http") || process.env.SHENRON_WORKERS_ASSETS === "1"
                ? href
                : `${STATIC_PREFIX}${href}`
            }
            as="font"
            type="font/woff2"
            crossOrigin="anonymous"
          />
        ))}
        {/* Toutes les images, vidéos et cartes de profil du site viennent du bot :
				    100 requêtes vers cette origine sur une page de liste. Sans
				    `preconnect`, le navigateur paie DNS + TCP + TLS avant la PREMIÈRE
				    d'entre elles — un aller-retour complet, avant tout octet d'image.
				    `crossOrigin` est requis pour que la connexion préouverte serve
				    aussi les requêtes CORS (vidéos, fetch). */}
        {/* Preconnect & DNS-prefetch to the canonical CDN and API origins (deduplicated). */}
        <link rel="preconnect" href={CDN_ORIGIN} />
        <link rel="preconnect" href={CDN_ORIGIN} crossOrigin="anonymous" />
        <link rel="dns-prefetch" href={CDN_ORIGIN} />
        {ASSET_ORIGIN !== CDN_ORIGIN && (
          <>
            <link rel="preconnect" href={ASSET_ORIGIN} />
            <link rel="preconnect" href={ASSET_ORIGIN} crossOrigin="anonymous" />
            <link rel="dns-prefetch" href={ASSET_ORIGIN} />
          </>
        )}
        <link rel="dns-prefetch" href="https://dbmedia.fun" />
        <link
          rel="preconnect"
          href={
            API_ORIGIN === "https://bot.dragonballfr.com"
              ? "https://api.dragonballfr.com"
              : API_ORIGIN
          }
        />
        <link
          rel="preconnect"
          href={
            API_ORIGIN === "https://bot.dragonballfr.com"
              ? "https://api.dragonballfr.com"
              : API_ORIGIN
          }
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href={
            API_ORIGIN === "https://bot.dragonballfr.com"
              ? "https://api.dragonballfr.com"
              : API_ORIGIN
          }
        />
        <link rel="dns-prefetch" href="https://comic.dragonballcn.com" />
        <link rel="dns-prefetch" href="https://s4.anilist.co" />
        <link rel="dns-prefetch" href={DISCORD_CDN} />
        <link rel="dns-prefetch" href="https://image.tmdb.org" />
        <link rel="preconnect" href="https://pagead2.googlesyndication.com" />
        <link rel="dns-prefetch" href="https://googleads.g.doubleclick.net" />
        {/* Préférences du shell (barre latérale repliée) avant la première
				    peinture : sans elles, la barre se déplierait puis se replierait. */}
        <ShellBoot />
        <script dangerouslySetInnerHTML={{ __html: EPISODE_THEME_BOOT }} />
        <script dangerouslySetInnerHTML={{ __html: ARC_THEME_BOOT }} />
        {/* Official regionalized Google Consent Mode v2 bootstrap before any third-party script */}
        <script
          dangerouslySetInnerHTML={{
            __html: `
							window.dataLayer = window.dataLayer || [];
							function gtag(){window.dataLayer.push(arguments);}
							gtag('consent', 'default', {
								ad_storage: 'denied',
								ad_user_data: 'denied',
								ad_personalization: 'denied',
								analytics_storage: 'denied',
								wait_for_update: 500,
								region: ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH']
							});
							gtag('consent', 'default', {
								ad_storage: 'granted',
								ad_user_data: 'granted',
								ad_personalization: 'granted',
								analytics_storage: 'denied',
								wait_for_update: 500
							});
							gtag('set', 'ads_data_redaction', true);
							gtag('set', 'url_passthrough', true);
						`,
          }}
        />
        {/* Robots et agents IA : la carte du site pour les LLM et le serveur MCP. Rien de
            visible ; les mêmes liens partent en en-tête HTTP `Link` (next.config.ts). */}
        <link rel="alternate" type="text/plain" title={LLMS_TXT.title} href={LLMS_TXT.href} />
        <link rel="describedby" type="text/plain" href={LLMS_TXT.href} />
        <link rel="alternate" type="application/rss+xml" title={RSS_FEED.title} href={RSS_FEED.href} />
        <link
          rel="search"
          type="application/opensearchdescription+xml"
          title={OPENSEARCH_XML.title}
          href={OPENSEARCH_XML.href}
        />
        <link rel="service-desc" type="application/json" href="/.well-known/mcp.json" />
        {/* Thème de design global surchargeant les tokens `--dbz-*` (voir globals.css). */}
        {themeCss && (
          <style id="site-theme" dangerouslySetInnerHTML={{ __html: `:root{${themeCss}}` }} />
        )}
      </head>
      <body className="antialiased min-h-screen relative flex flex-col font-sans bg-dbz-bg text-os">
        {/* Google Tag Manager — chargé après interaction ou au repos (cf. lib/deferred-third-party) */}
        <DeferredGoogleTagManager gtmId={gtmId} />
        {/* Google Analytics GA4 — seulement si une vraie property est posée en env
				    (sinon GA4 est déjà géré par le conteneur GTM ci-dessus). */}
        {env.NEXT_PUBLIC_GA_ID && <GoogleAnalytics gaId={env.NEXT_PUBLIC_GA_ID} />}
        {/* Google AdSense Script */}
        {env.NEXT_PUBLIC_ADSENSE_CLIENT && (
          <PublicAdsScript client={env.NEXT_PUBLIC_ADSENSE_CLIENT} />
        )}
        {/* GTM noscript — fallback sans JS, juste après l'ouverture de <body>. */}
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${gtmId}`}
            sandbox=""
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        {/* Données structurées site (Organization + WebSite/SearchAction) —
				    rendues sur toutes les pages, inertes, sans cookie/header. */}
        <SiteJsonLd />
        {/* Progress bar scroll natif (animation-timeline: scroll(root)) */}
        <div className="scroll-progress" aria-hidden />
        {/* Nébuleuse de fond — couche FIXE (viewport) plutôt que
				    `background-attachment: fixed` sur <body>, ignoré sur mobile
				    (sinon le dégradé s'étire sur tout le document → haut des pages
				    longues trop sombre). Rendue avant le starfield (passe dessous). */}
        <div className="fixed inset-0 z-[-1] pointer-events-none nebula-bg" aria-hidden />
        {/* Starfield drift cosmique — fixe en arrière-plan, pure CSS */}
        <div
          className="fixed inset-0 z-[-1] pointer-events-none starfield starfield-anim opacity-80"
          aria-hidden
        />
        {/* Évitement de navigation (WCAG 2.4.1) — premier élément focusable du
				    document, visible seulement au clavier. Sans lui, un utilisateur au
				    clavier ou au lecteur d'écran retraverse toute la nav (+ le menu
				    « Plus ») à chaque page avant d'atteindre le contenu. Il est rendu
				    dans `LocaleProvider` (ci-dessous), qui traduit son libellé. */}
        {/* Un onglet ouvert avant une release recharge une fois si un chunk a disparu. */}
        <ChunkReloadGuard />
        <NavigationProgress />
        <PageViewTracker />
        {/* La langue d'interface vit dans un contexte CLIENT : lire le cookie
				    ici rendrait tout le site dynamique et tuerait le cache CDN. */}
        <LocaleProvider>
          <a href="#contenu" className="skip-link">
            <T k="shell.skipToContent" />
          </a>
          {/* La coque unique : barre latérale (desktop), onglets et feuille (mobile),
				    palette ⌘K, fil d'Ariane. Elle porte le `main#contenu`
				    et le pied de page ; les onglets mobiles viennent après dans le DOM (ordre
				    de tabulation : contenu, pied, puis navigation basse). */}
          <PwaProvider>
            <SiteShell>
              <PageTransition>{children}</PageTransition>
              <WikiPageActions />
            </SiteShell>
          </PwaProvider>
          <DiscordInviteFAB />
          <DragonBallHunterWidget />
          <ReportButton />
          {/* Inside the provider: the consent banner reads its labels through useTranslations. */}
          <ConsentGate />
        </LocaleProvider>
        {/* L'assistant flottant est retiré des pages publiques (2026-09-12).
				    C'était un bouton rond à anneau dégradé, halo flou, survol qui
				    grossit de 10 % et un emoji pour visage — tout ce que DESIGN.md
				    écarte (« pas d'emoji dans l'interface », « aucun dégradé », « les
				    seuls halos autorisés sont les auras de ki sur des blocs de
				    héros ») — et il annonçait sur chaque page, article compris, que le
				    site répond par une IA. L'assistant reste disponible sur sa propre
				    page, `/ask`, où c'est le sujet. */}
      </body>
    </html>
  );
}
