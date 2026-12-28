// SPDX-License-Identifier: Apache-2.0
/**
 * Multilingual UI catalogues and locale helpers for `docs.dragonballfr.com`.
 * Mirrors `apps/site/src/lib/i18n/types.ts` (`fr` default, `en`, `ja`).
 */

export type DocsLocale = "fr" | "en" | "ja";

export const DOCS_LOCALES: readonly DocsLocale[] = ["fr", "en", "ja"] as const;
export const DEFAULT_DOCS_LOCALE: DocsLocale = "fr";

export interface LocaleMeta {
  code: DocsLocale;
  shortLabel: string;
  nativeName: string;
  htmlLang: string;
  ogLocale: string;
}

export const LOCALE_META: Record<DocsLocale, LocaleMeta> = {
  fr: {
    code: "fr",
    shortLabel: "FR",
    nativeName: "Français",
    htmlLang: "fr",
    ogLocale: "fr_FR",
  },
  en: {
    code: "en",
    shortLabel: "EN",
    nativeName: "English",
    htmlLang: "en",
    ogLocale: "en_US",
  },
  ja: {
    code: "ja",
    shortLabel: "JA",
    nativeName: "日本語",
    htmlLang: "ja",
    ogLocale: "ja_JP",
  },
};

export type SectionKey =
  | "getting-started"
  | "api-reference"
  | "sdk-plugins"
  | "server-runtime"
  | "corpus";

export const SECTION_ORDER: readonly SectionKey[] = [
  "getting-started",
  "api-reference",
  "sdk-plugins",
  "server-runtime",
  "corpus",
] as const;

export interface DocsStrings {
  siteTitle: string;
  homeTitle: string;
  ogImageAlt: string;
  defaultKeywords: readonly string[];
  docsBadge: string;
  skipToContent: string;
  topNavLabel: string;
  sidebarLabel: string;
  tocLabel: string;
  tocTitle: string;
  langSwitcherLabel: string;
  menuOpen: string;
  menuClose: string;
  themeToggleLabel: string;
  themeDark: string;
  themeLight: string;
  searchButton: string;
  searchPlaceholder: string;
  searchNoResults: string;
  searchHint: string;
  searchClose: string;
  copyCode: string;
  copiedCode: string;
  prevPage: string;
  nextPage: string;
  editOnGithub: string;
  navApi: string;
  navSdk: string;
  navMcp: string;
  navCorpus: string;
  navOpenApi: string;
  navSite: string;
  calloutDefault: {
    note: string;
    tip: string;
    warning: string;
  };
  authLabels: Record<string, string>;
  sections: Record<SectionKey, string>;
  footer: {
    tagline: string;
    colDocs: string;
    colEcosystem: string;
    colResources: string;
    links: {
      wiki: string;
      tv: string;
      mcp: string;
      pluginOpen: string;
      github: string;
      openApi: string;
      llmsTxt: string;
    };
    legal: string;
  };
  notFound: {
    title: string;
    description: string;
    bodyPrefix: string;
    bodyLink: string;
  };
}

export const DOCS_STRINGS: Record<DocsLocale, DocsStrings> = {
  fr: {
    siteTitle: "Shenron Docs | Dragon Ball FR",
    homeTitle: "Shenron Docs — API Dragon Ball, OpenAPI 3.1, MCP & SDK TypeScript | DBFR",
    ogImageAlt: "Shenron Docs — Documentation développeur Dragon Ball FR (API, OpenAPI 3.1, MCP, SDK)",
    defaultKeywords: [
      "Dragon Ball",
      "API Dragon Ball",
      "OpenAPI 3.1",
      "MCP",
      "SDK TypeScript",
      "Corpus Dragon Ball",
      "Shenron",
      "dragonballfr.com",
      "DBFR",
    ],
    docsBadge: "Docs",
    skipToContent: "Aller au contenu principal",
    topNavLabel: "Navigation principale",
    sidebarLabel: "Navigation de la documentation",
    tocLabel: "Sur cette page",
    tocTitle: "Sur cette page",
    langSwitcherLabel: "Changer de langue",
    menuOpen: "Menu",
    menuClose: "Fermer",
    themeToggleLabel: "Basculer le thème Shenron Nuit / Jour",
    themeDark: "Nuit",
    themeLight: "Jour",
    searchButton: "Rechercher",
    searchPlaceholder: "Rechercher un endpoint, un outil MCP, le SDK, le canon…",
    searchNoResults: "Aucun résultat pour cette requête.",
    searchHint: "Flèches pour naviguer, Entrée pour ouvrir, Échap pour fermer",
    searchClose: "Fermer la recherche",
    copyCode: "Copier",
    copiedCode: "Copié",
    prevPage: "Page précédente",
    nextPage: "Page suivante",
    editOnGithub: "Modifier cette page sur GitHub",
    navApi: "API",
    navSdk: "SDK & Plugins",
    navMcp: "MCP",
    navCorpus: "Corpus DB",
    navOpenApi: "OpenAPI 3.1",
    navSite: "dragonballfr.com",
    calloutDefault: {
      note: "Note",
      tip: "Astuce",
      warning: "Attention",
    },
    authLabels: {
      public: "public",
      user: "utilisateur",
      reader: "lecteur",
      owner: "propriétaire",
      admin: "admin",
      bot: "bot",
    },
    sections: {
      "getting-started": "Démarrage",
      "api-reference": "Référence API",
      "sdk-plugins": "SDK & Plugins IA",
      "server-runtime": "Serveur & Opérations",
      corpus: "Corpus Dragon Ball",
    },
    footer: {
      tagline:
        "Documentation développeur et encyclopédique de la plateforme Shenron (dragonballfr.com) : API REST, OpenAPI 3.1, MCP Streamable HTTP, SDK TypeScript et corpus Dragon Ball vérifié.",
      colDocs: "Documentation",
      colEcosystem: "Écosystème DBFR",
      colResources: "Ressources",
      links: {
        wiki: "Encyclopédie Wiki",
        tv: "Portail TV & Épisodes",
        mcp: "Serveur MCP Public",
        pluginOpen: "Plugin IA Open (v1.4.7)",
        github: "Dépôt GitHub Shenron",
        openApi: "Spécification OpenAPI 3.1",
        llmsTxt: "Index IA (llms.txt)",
      },
      legal:
        "Shenron / Dragon Ball FR : projet communautaire indépendant. Dragon Ball appartient à Bird Studio / Shueisha et Toei Animation.",
    },
    notFound: {
      title: "Page introuvable",
      description: "La page de documentation demandée n'existe pas ou a été déplacée.",
      bodyPrefix: "Retourner à ",
      bodyLink: "l'accueil de Shenron Docs",
    },
  },
  en: {
    siteTitle: "Shenron Docs | Dragon Ball FR",
    homeTitle: "Shenron Docs — Dragon Ball API, OpenAPI 3.1, MCP & TypeScript SDK | DBFR",
    ogImageAlt: "Shenron Docs — Dragon Ball FR Developer Documentation (API, OpenAPI 3.1, MCP, SDK)",
    defaultKeywords: [
      "Dragon Ball",
      "Dragon Ball API",
      "OpenAPI 3.1",
      "MCP",
      "TypeScript SDK",
      "Dragon Ball Corpus",
      "Shenron",
      "dragonballfr.com",
      "DBFR",
    ],
    docsBadge: "Docs",
    skipToContent: "Skip to main content",
    topNavLabel: "Primary navigation",
    sidebarLabel: "Documentation sidebar",
    tocLabel: "On this page",
    tocTitle: "On this page",
    langSwitcherLabel: "Switch language",
    menuOpen: "Menu",
    menuClose: "Close",
    themeToggleLabel: "Toggle Shenron Night / Day theme",
    themeDark: "Night",
    themeLight: "Day",
    searchButton: "Search",
    searchPlaceholder: "Search endpoints, MCP tools, TypeScript SDK, canon rules…",
    searchNoResults: "No matching documentation pages.",
    searchHint: "Arrows to move, Enter to open, Esc to close",
    searchClose: "Close search",
    copyCode: "Copy",
    copiedCode: "Copied",
    prevPage: "Previous",
    nextPage: "Next",
    editOnGithub: "Edit this page on GitHub",
    navApi: "API",
    navSdk: "SDK & Plugins",
    navMcp: "MCP",
    navCorpus: "DB Corpus",
    navOpenApi: "OpenAPI 3.1",
    navSite: "dragonballfr.com",
    calloutDefault: {
      note: "Note",
      tip: "Tip",
      warning: "Warning",
    },
    authLabels: {
      public: "public",
      user: "user",
      reader: "reader",
      owner: "owner",
      admin: "admin",
      bot: "bot",
    },
    sections: {
      "getting-started": "Getting Started",
      "api-reference": "API Reference",
      "sdk-plugins": "SDK & AI Plugins",
      "server-runtime": "Server & Operations",
      corpus: "Dragon Ball Corpus",
    },
    footer: {
      tagline:
        "Complete developer and corpus documentation for the Shenron platform (dragonballfr.com): REST API, OpenAPI 3.1, Streamable HTTP MCP, TypeScript SDK, and verified Dragon Ball archives.",
      colDocs: "Documentation",
      colEcosystem: "DBFR Ecosystem",
      colResources: "Resources",
      links: {
        wiki: "Wiki Encyclopedia",
        tv: "TV & Episodes Portal",
        mcp: "Public MCP Endpoint",
        pluginOpen: "Open AI Plugin (v1.4.7)",
        github: "Shenron GitHub Repository",
        openApi: "OpenAPI 3.1 Specification",
        llmsTxt: "AI Index (llms.txt)",
      },
      legal:
        "Shenron / Dragon Ball FR: independent community platform. Dragon Ball is © Bird Studio / Shueisha and Toei Animation.",
    },
    notFound: {
      title: "Page not found",
      description: "The documentation page you requested does not exist or has moved.",
      bodyPrefix: "Return to ",
      bodyLink: "Shenron Docs home",
    },
  },
  ja: {
    siteTitle: "Shenron Docs | Dragon Ball FR",
    homeTitle: "Shenron Docs — ドラゴンボール API・OpenAPI 3.1・MCP・TypeScript SDK | DBFR",
    ogImageAlt: "Shenron Docs — ドラゴンボール FR 開発者ドキュメント（API・OpenAPI 3.1・MCP・SDK）",
    defaultKeywords: [
      "ドラゴンボール",
      "Dragon Ball",
      "ドラゴンボール API",
      "OpenAPI 3.1",
      "MCP",
      "TypeScript SDK",
      "コーパス",
      "Shenron",
      "dragonballfr.com",
      "DBFR",
    ],
    docsBadge: "Docs",
    skipToContent: "本文へスキップ",
    topNavLabel: "メインナビゲーション",
    sidebarLabel: "ドキュメント目次",
    tocLabel: "このページの目次",
    tocTitle: "このページの目次",
    langSwitcherLabel: "言語を切り替え",
    menuOpen: "メニュー",
    menuClose: "閉じる",
    themeToggleLabel: "シェンロン ダーク / ライト テーマを切り替え",
    themeDark: "夜",
    themeLight: "昼",
    searchButton: "検索",
    searchPlaceholder: "エンドポイント、MCPツール、SDK、正史ルールを検索…",
    searchNoResults: "該当するドキュメントが見つかりませんでした。",
    searchHint: "矢印キーで選択、Enterで開く、Escで閉じる",
    searchClose: "検索を閉じる",
    copyCode: "コピー",
    copiedCode: "コピー済",
    prevPage: "前のページ",
    nextPage: "次のページ",
    editOnGithub: "GitHub でこのページを編集",
    navApi: "API",
    navSdk: "SDK・プラグイン",
    navMcp: "MCP",
    navCorpus: "DBコーパス",
    navOpenApi: "OpenAPI 3.1",
    navSite: "dragonballfr.com",
    calloutDefault: {
      note: "メモ",
      tip: "ヒント",
      warning: "注意",
    },
    authLabels: {
      public: "公開",
      user: "ユーザー",
      reader: "閲覧者",
      owner: "オーナー",
      admin: "管理者",
      bot: "ボット",
    },
    sections: {
      "getting-started": "はじめに",
      "api-reference": "APIリファレンス",
      "sdk-plugins": "SDK・AIプラグイン",
      "server-runtime": "サーバーと運用",
      corpus: "ドラゴンボール・コーパス",
    },
    footer: {
      tagline:
        "Shenron プラットフォーム（dragonballfr.com）の総合開発者・データベースドキュメント。REST API、OpenAPI 3.1、Streamable HTTP MCP、TypeScript SDK、検証済みドラゴンボール資料を網羅しています。",
      colDocs: "ドキュメント",
      colEcosystem: "DBFR エコシステム",
      colResources: "リソース",
      links: {
        wiki: "Wiki 百科事典",
        tv: "TV・エピソード ポータル",
        mcp: "公開 MCP エンドポイント",
        pluginOpen: "オープン AI プラグイン (v1.4.7)",
        github: "Shenron GitHub リポジトリ",
        openApi: "OpenAPI 3.1 仕様書",
        llmsTxt: "AI インデックス (llms.txt)",
      },
      legal:
        "Shenron / Dragon Ball FR（独立したコミュニティプラットフォーム）。ドラゴンボールの著作権はバードスタジオ／集英社・東映アニメーションに帰属します。",
    },
    notFound: {
      title: "ページが見つかりません",
      description: "指定されたドキュメントページは存在しないか、移動されました。",
      bodyPrefix: "",
      bodyLink: "Shenron Docs トップへ戻る",
    },
  },
};

export function normalizeDocsLocale(input?: string | null): DocsLocale {
  if (!input) return DEFAULT_DOCS_LOCALE;
  const low = input.toLowerCase();
  for (const part of low.split(",")) {
    const code = part.trim().split(";")[0]?.slice(0, 2);
    if (code === "fr") return "fr";
    if (code === "en") return "en";
    if (code === "ja" || code === "jp") return "ja";
  }
  return DEFAULT_DOCS_LOCALE;
}

export function localizedHref(locale: DocsLocale, slugPath: string): string {
  const clean = slugPath.replace(/^\/+|\/+$/g, "");
  return clean ? `/${locale}/${clean}/` : `/${locale}/`;
}
