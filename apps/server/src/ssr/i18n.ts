// SPDX-License-Identifier: Apache-2.0
/**
 * BCP 47 localization catalogues for the Bun SSR Living UI (`fr`, `en`, `ja`).
 * Zero emoji, strict UTF-8, natural French typography.
 */

export const SUPPORTED_LOCALES = ["fr", "en", "ja"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export interface SsrMessages {
  siteName: string;
  tagline: string;
  skipToContent: string;
  navLabel: string;
  langLabel: string;
  themeLabel: string;
  themes: {
    neutral: string;
    goku: string;
    beerus: string;
  };
  nav: {
    home: string;
    tv: string;
    episodes: string;
    movies: string;
    manga: string;
    timeline: string;
    games: string;
    admin: string;
  };
  home: {
    title: string;
    description: string;
    watchNow: string;
    openEncyclopedia: string;
    liveReelHeading: string;
    liveReelLead: string;
    pillarsHeading: string;
    moviesHeading: string;
    showcaseHeading: string;
    showcaseLead: string;
    exploreEpisodes: string;
    openGames: string;
    frameSampleActive: string;
  };
  pillars: {
    animeTitle: string;
    animeDesc: string;
    animeAction: string;
    mangaTitle: string;
    mangaDesc: string;
    mangaAction: string;
    gamesTitle: string;
    gamesDesc: string;
    gamesAction: string;
    wikiTitle: string;
    wikiDesc: string;
    wikiAction: string;
  };
  tv: {
    title: string;
    description: string;
    theaterToggle: string;
    autoplayLabel: string;
    sourcesHeading: string;
    seriesHeading: string;
    filterPlaceholder: string;
    filterLabel: string;
    emptyFilter: string;
    resetFilter: string;
    scrubberLabel: string;
    failoverReady: string;
    openOfficial: string;
    episodePrefix: string;
    allSeries: string;
  };
  episodes: {
    title: string;
    description: string;
    detailDescription: string;
    stillsHeading: string;
    sourcesHeading: string;
    metadataHeading: string;
    watchInTheater: string;
    previousEpisode: string;
    nextEpisode: string;
    noEpisodes: string;
    durationMin: string;
    framesUnit: string;
  };
  movies: {
    title: string;
    description: string;
    runtimeMin: string;
    empty: string;
  };
  manga: {
    title: string;
    description: string;
    spreadMode: string;
    singleMode: string;
    rtlMode: string;
    ltrMode: string;
    prevSpread: string;
    nextSpread: string;
    volumesHeading: string;
    volumePrefix: string;
  };
  timeline: {
    title: string;
    description: string;
    agePrefix: string;
    canonOnly: string;
    allEvents: string;
    canonBadge: string;
    nonCanonBadge: string;
    sourcePrefix: string;
  };
  games: {
    title: string;
    description: string;
    launcherHeading: string;
    catalogHeading: string;
    webgpuChecking: string;
    webgpuReady: string;
    webgpuFallback: string;
    launchNative: string;
    openStore: string;
    bt3Desc: string;
    xv2Desc: string;
    dragonPixelDesc: string;
  };
  admin: {
    title: string;
    description: string;
    runtimeHeading: string;
    databaseHeading: string;
    apiHeading: string;
    connected: string;
    fallbackMode: string;
    openSpec: string;
    liveFramesEndpoint: string;
    healthEndpoint: string;
  };
  notFound: {
    title: string;
    heading: string;
    detail: string;
    backHome: string;
  };
  footer: {
    note: string;
    openapi: string;
    health: string;
  };
}

export const MESSAGES: Readonly<Record<Locale, SsrMessages>> = {
  fr: {
    siteName: "Dragon Ball FR — Shenron",
    tagline: "L’anime, le manga, les jeux natifs et l’encyclopédie Dragon Ball en direct du CDN.",
    skipToContent: "Aller au contenu principal",
    navLabel: "Navigation principale",
    langLabel: "Langue",
    themeLabel: "Thème visuel",
    themes: {
      neutral: "Neutre",
      goku: "Goku SSG",
      beerus: "Beerus",
    },
    nav: {
      home: "Découvrir",
      tv: "TV",
      episodes: "Épisodes",
      movies: "Films",
      manga: "Manga",
      timeline: "Chronologie",
      games: "Jeux",
      admin: "Admin",
    },
    home: {
      title: "Dragon Ball FR — Portail vivant Anime, Manga, Jeux & Encyclopédie",
      description:
        "Interface vivante alimentée en temps réel par les frames officielles du CDN Dragon Ball FR : théâtre anime, liseuse manga, jeux natifs WebGPU et chronologie complète.",
      watchNow: "Regarder sur Shenron TV",
      openEncyclopedia: "Explorer les épisodes",
      liveReelHeading: "Frames extraites en temps réel du CDN",
      liveReelLead:
        "Sélectionnez une frame pour recalculer instantanément l’éclairage ambiant et l’aura de la scène.",
      pillarsHeading: "Quatre piliers natifs dans une seule interface",
      moviesHeading: "Longs métrages à l’affiche",
      showcaseHeading: "Dragon Ball Super : Beerus et les arènes natives",
      showcaseLead:
        "Du sanctuaire du Dieu de la Destruction aux combats 120 FPS de Budokai Tenkaichi 3, Xenoverse 2 et Dragon Pixel, chaque surface lit directement les assets vérifiés du CDN.",
      exploreEpisodes: "Parcourir les 882 épisodes",
      openGames: "Ouvrir le lanceur Jeux",
      frameSampleActive: "Aura extraite en direct",
    },
    pillars: {
      animeTitle: "Théâtre Anime",
      animeDesc:
        "Lecteur 16:9 haute fréquence avec scrubber de frames CDN en direct, pistes de sous-titres et bascule automatique des sources.",
      animeAction: "Ouvrir Shenron TV",
      mangaTitle: "Liseuse Manga Double Page",
      mangaDesc:
        "Lecture japonaise authentique de droite à gauche en double planche ou simple page, pilotée au clavier.",
      mangaAction: "Lire le manga",
      gamesTitle: "Lanceur Jeux Natifs WebGPU",
      gamesDesc:
        "Budokai Tenkaichi 3, Xenoverse 2 et Dragon Pixel réunis dans un lanceur natif WebGPU, WASM et Steam.",
      gamesAction: "Lancer un jeu",
      wikiTitle: "Encyclopédie & Chronologie",
      wikiDesc:
        "Épisodes, films, sagas et frise chronologique par Âges diégétiques issus de la base canonique.",
      wikiAction: "Consulter la chronologie",
    },
    tv: {
      title: "Shenron TV — Théâtre Anime",
      description:
        "Théâtre anime Dragon Ball avec scrubber de frames CDN en temps réel, bascule récursive des sources et trois thèmes visuels AAA.",
      theaterToggle: "Mode théâtre",
      autoplayLabel: "Lecture automatique",
      sourcesHeading: "Sources de lecture",
      seriesHeading: "Séries",
      filterPlaceholder: "Filtrer par numéro ou titre…",
      filterLabel: "Filtrer les épisodes",
      emptyFilter: "Aucun épisode ne correspond à ce filtre.",
      resetFilter: "Effacer le filtre",
      scrubberLabel: "Frise de frames CDN de l’épisode",
      failoverReady: "Bascule automatique active",
      openOfficial: "Ouvrir la source officielle",
      episodePrefix: "ÉP.",
      allSeries: "Toutes les séries",
    },
    episodes: {
      title: "Catalogue des épisodes — Dragon Ball FR",
      description:
        "Parcourez les épisodes de Dragon Ball, DBZ, Kai, GT, Super, Beerus et DAIMA avec leurs frames CDN vérifiées.",
      detailDescription: "Fiche d’épisode, galerie de frames CDN et sources de lecture.",
      stillsHeading: "Frames vérifiées du CDN",
      sourcesHeading: "Sources de lecture",
      metadataHeading: "Repères de l’épisode",
      watchInTheater: "Ouvrir dans le théâtre TV",
      previousEpisode: "Épisode précédent",
      nextEpisode: "Épisode suivant",
      noEpisodes: "Aucun épisode disponible pour cette sélection.",
      durationMin: "min",
      framesUnit: "frames",
    },
    movies: {
      title: "Films Dragon Ball — Affiches & Fiches",
      description: "Catalogue complet des longs métrages Dragon Ball avec affiches 2:3 en direct du CDN.",
      runtimeMin: "min",
      empty: "Aucun film trouvé.",
    },
    manga: {
      title: "Liseuse Manga Double Page — Dragon Ball FR",
      description:
        "Liseuse manga native en double page droite-gauche construite sur les planches et couvertures vérifiées du CDN.",
      spreadMode: "Double page",
      singleMode: "Page simple",
      rtlMode: "Sens japonais (D→G)",
      ltrMode: "Sens occidental (G→D)",
      prevSpread: "Planche précédente",
      nextSpread: "Planche suivante",
      volumesHeading: "Tomes du catalogue",
      volumePrefix: "Tome",
    },
    timeline: {
      title: "Chronologie universelle par Âges — Dragon Ball FR",
      description:
        "Tous les repères historiques de l’univers Dragon Ball classés par Âge diégétique (Daizenshuu 7).",
      agePrefix: "Âge",
      canonOnly: "Canon uniquement",
      allEvents: "Toute la frise",
      canonBadge: "Canon",
      nonCanonBadge: "Hors-série",
      sourcePrefix: "Source :",
    },
    games: {
      title: "Jeux Natifs WebGPU & WASM — Dragon Ball FR",
      description:
        "Lanceur natif pour Budokai Tenkaichi 3, Xenoverse 2 et Dragon Pixel avec sonde WebGPU intégrée.",
      launcherHeading: "Lanceur WebGPU / WASM",
      catalogHeading: "Catalogue des jeux Dragon Ball",
      webgpuChecking: "Vérification de l’accélération WebGPU…",
      webgpuReady: "WebGPU actif — rendu matériel 120 FPS disponible",
      webgpuFallback: "WebGPU indisponible — repli WebGL2 / WASM prêt",
      launchNative: "Démarrer le lanceur",
      openStore: "Page officielle",
      bt3Desc:
        "Arène 3D culte aux 161 combattants, prête pour le runtime natif WebGPU/WASM et les sauvegardes locales.",
      xv2Desc:
        "Conton City, quêtes parallèles et base complète des techniques avec lancement direct Steam.",
      dragonPixelDesc:
        "Combats arcade 120 FPS natifs conçus pour Web, Desktop et Mobile sans plugin externe.",
    },
    admin: {
      title: "Administration — Shenron Server",
      description: "État du serveur Bun autonome, santé PostgreSQL et contrats OpenAPI 3.1.",
      runtimeHeading: "Moteur Bun autonome",
      databaseHeading: "Base PostgreSQL",
      apiHeading: "Points d’entrée API",
      connected: "Connectée",
      fallbackMode: "Mode catalogue canonique autonome",
      openSpec: "Ouvrir /api/openapi.json",
      liveFramesEndpoint: "Flux /api/v1/frames/live",
      healthEndpoint: "Santé /api/v1/health",
    },
    notFound: {
      title: "Page introuvable — Dragon Ball FR",
      heading: "Cette page n’existe pas",
      detail: "Vérifiez l’adresse saisie ou revenez au portail principal.",
      backHome: "Retourner à l’accueil",
    },
    footer: {
      note: "Shenron Server · Rendu natif Bun 1.4.5 · Frames en temps réel depuis cdn.dragonballfr.com",
      openapi: "OpenAPI 3.1",
      health: "Santé API",
    },
  },
  en: {
    siteName: "Dragon Ball FR — Shenron",
    tagline: "Anime, manga, native games, and Dragon Ball encyclopedia driven live from CDN frames.",
    skipToContent: "Skip to main content",
    navLabel: "Primary navigation",
    langLabel: "Language",
    themeLabel: "Visual theme",
    themes: {
      neutral: "Neutral",
      goku: "Goku SSG",
      beerus: "Beerus",
    },
    nav: {
      home: "Discover",
      tv: "TV",
      episodes: "Episodes",
      movies: "Movies",
      manga: "Manga",
      timeline: "Timeline",
      games: "Games",
      admin: "Admin",
    },
    home: {
      title: "Dragon Ball FR — Live Anime, Manga, Games & Encyclopedia Portal",
      description:
        "Living interface driven in real time by verified Dragon Ball FR CDN frames: anime theater, manga spread reader, native WebGPU games, and full chronology.",
      watchNow: "Watch on Shenron TV",
      openEncyclopedia: "Browse episodes",
      liveReelHeading: "Live frames extracted from the CDN",
      liveReelLead:
        "Pick any frame to recompute the stage ambient aura and luminance in real time.",
      pillarsHeading: "Four native pillars in one living shell",
      moviesHeading: "Featured movies",
      showcaseHeading: "Dragon Ball Super: Beerus and native arenas",
      showcaseLead:
        "From the Destroyer’s sanctuary to 120 FPS battles in Budokai Tenkaichi 3, Xenoverse 2, and Dragon Pixel, every surface streams verified CDN artwork directly.",
      exploreEpisodes: "Browse all episodes",
      openGames: "Open Games Launcher",
      frameSampleActive: "Live frame aura active",
    },
    pillars: {
      animeTitle: "Anime Theater",
      animeDesc:
        "High-frame-rate 16:9 stage with real-time CDN frame scrubber, subtitle tracks, and automatic source failover.",
      animeAction: "Open Shenron TV",
      mangaTitle: "Manga Spread Reader",
      mangaDesc:
        "Authentic right-to-left double-page spread and single-page reader with keyboard controls.",
      mangaAction: "Read manga",
      gamesTitle: "Native WebGPU Games Launcher",
      gamesDesc:
        "Budokai Tenkaichi 3, Xenoverse 2, and Dragon Pixel unified in a native WebGPU, WASM, and Steam launcher.",
      gamesAction: "Launch a game",
      wikiTitle: "Encyclopedia & Chronology",
      wikiDesc:
        "Episodes, movies, sagas, and diegetic Age chronology powered by the canonical database.",
      wikiAction: "Explore chronology",
    },
    tv: {
      title: "Shenron TV — Anime Theater",
      description:
        "Dragon Ball anime theater with real-time CDN frame scrubber, recursive source failover, and three AAA themes.",
      theaterToggle: "Theater mode",
      autoplayLabel: "Autoplay next",
      sourcesHeading: "Playback sources",
      seriesHeading: "Series",
      filterPlaceholder: "Filter by number or title...",
      filterLabel: "Filter episodes",
      emptyFilter: "No episode matches this filter.",
      resetFilter: "Clear filter",
      scrubberLabel: "Episode CDN frame strip",
      failoverReady: "Automatic failover ready",
      openOfficial: "Open official source",
      episodePrefix: "EP.",
      allSeries: "All series",
    },
    episodes: {
      title: "Episodes Catalog — Dragon Ball FR",
      description:
        "Browse Dragon Ball, DBZ, Kai, GT, Super, Beerus, and DAIMA episodes with verified CDN frames.",
      detailDescription: "Episode overview, CDN stills gallery, and playback sources.",
      stillsHeading: "Verified CDN frames",
      sourcesHeading: "Playback sources",
      metadataHeading: "Episode details",
      watchInTheater: "Open in TV theater",
      previousEpisode: "Previous episode",
      nextEpisode: "Next episode",
      noEpisodes: "No episodes match this selection.",
      durationMin: "min",
      framesUnit: "frames",
    },
    movies: {
      title: "Dragon Ball Movies — Posters & Catalog",
      description: "Complete Dragon Ball film catalog with 2:3 posters streamed from the CDN.",
      runtimeMin: "min",
      empty: "No movies found.",
    },
    manga: {
      title: "Manga Spread Reader — Dragon Ball FR",
      description:
        "Native right-to-left double-page manga reader powered by verified CDN covers and spreads.",
      spreadMode: "Double spread",
      singleMode: "Single page",
      rtlMode: "Japanese order (R→L)",
      ltrMode: "Western order (L→R)",
      prevSpread: "Previous spread",
      nextSpread: "Next spread",
      volumesHeading: "Catalog volumes",
      volumePrefix: "Vol.",
    },
    timeline: {
      title: "Universal Age Chronology — Dragon Ball FR",
      description:
        "Every canonical milestone of the Dragon Ball universe ordered by diegetic Age.",
      agePrefix: "Age",
      canonOnly: "Canon only",
      allEvents: "Full timeline",
      canonBadge: "Canon",
      nonCanonBadge: "Non-canon",
      sourcePrefix: "Source:",
    },
    games: {
      title: "Native WebGPU & WASM Games — Dragon Ball FR",
      description:
        "Native launcher for Budokai Tenkaichi 3, Xenoverse 2, and Dragon Pixel with live WebGPU detection.",
      launcherHeading: "WebGPU / WASM Launcher",
      catalogHeading: "Dragon Ball Games Catalog",
      webgpuChecking: "Checking WebGPU hardware support...",
      webgpuReady: "WebGPU active — 120 FPS hardware rendering available",
      webgpuFallback: "WebGPU unavailable — WebGL2 / WASM fallback ready",
      launchNative: "Start launcher",
      openStore: "Official page",
      bt3Desc:
        "Iconic 161-fighter 3D arena ready for the native WebGPU/WASM runtime and local saves.",
      xv2Desc:
        "Conton City, parallel quests, and complete technique index with direct Steam launch.",
      dragonPixelDesc:
        "Native 120 FPS arcade combat built for Web, Desktop, and Mobile with zero plugins.",
    },
    admin: {
      title: "Administration — Shenron Server",
      description: "Standalone Bun runtime telemetry, PostgreSQL health, and OpenAPI 3.1 contracts.",
      runtimeHeading: "Standalone Bun Runtime",
      databaseHeading: "PostgreSQL Database",
      apiHeading: "API Endpoints",
      connected: "Connected",
      fallbackMode: "Standalone canonical catalog mode",
      openSpec: "Open /api/openapi.json",
      liveFramesEndpoint: "Live /api/v1/frames/live",
      healthEndpoint: "Health /api/v1/health",
    },
    notFound: {
      title: "Page not found — Dragon Ball FR",
      heading: "This page does not exist",
      detail: "Check the address or return to the main portal.",
      backHome: "Return home",
    },
    footer: {
      note: "Shenron Server · Native Bun 1.4.5 SSR · Real-time frames from cdn.dragonballfr.com",
      openapi: "OpenAPI 3.1",
      health: "API Health",
    },
  },
  ja: {
    siteName: "Dragon Ball FR — Shenron",
    tagline: "CDNの公式フレームからリアルタイムに構築されるドラゴンボール統合ポータル。",
    skipToContent: "メインコンテンツへ移動",
    navLabel: "メインナビゲーション",
    langLabel: "言語",
    themeLabel: "テーマ",
    themes: {
      neutral: "ニュートラル",
      goku: "悟空 SSG",
      beerus: "ビルス",
    },
    nav: {
      home: "ホーム",
      tv: "TV",
      episodes: "エピソード",
      movies: "映画",
      manga: "漫画",
      timeline: "年表",
      games: "ゲーム",
      admin: "管理",
    },
    home: {
      title: "Dragon Ball FR — アニメ・漫画・ゲーム・百科事典ポータル",
      description:
        "CDNの公式フレームをリアルタイム抽出して描画する次世代ポータル。アニメシアター、見開き漫画リーダー、WebGPUネイティブゲーム、公式年表を一つに。",
      watchNow: "Shenron TV で視聴",
      openEncyclopedia: "エピソード一覧",
      liveReelHeading: "CDNリアルタイム抽出フレーム",
      liveReelLead:
        "フレームを選択すると、ステージの環境光とオーラがリアルタイムに再計算されます。",
      pillarsHeading: "一つのシェルに統合された4つの柱",
      moviesHeading: "劇場版ラインナップ",
      showcaseHeading: "ドラゴンボール超 ビルスとネイティブ対戦",
      showcaseLead:
        "破壊神の聖域から Sparking! METEOR、ゼノバース2、Dragon Pixel まで、すべての画面がCDNの公式素材を直接描画します。",
      exploreEpisodes: "全エピソードを見る",
      openGames: "ゲームランチャーを開く",
      frameSampleActive: "リアルタイム環境光稼働中",
    },
    pillars: {
      animeTitle: "アニメシアター",
      animeDesc:
        "リアルタイムCDNフレームスクラバー、字幕トラック、自動ソース切替を備えた16:9シアター。",
      animeAction: "Shenron TV を開く",
      mangaTitle: "見開き漫画リーダー",
      mangaDesc: "右から左への本格的な見開き・単ページ閲覧をキーボード操作で快適に。",
      mangaAction: "漫画を読む",
      gamesTitle: "WebGPUネイティブゲーム",
      gamesDesc:
        "Budokai Tenkaichi 3、ゼノバース2、Dragon Pixel をWebGPU・WASM・Steamで起動。",
      gamesAction: "ゲームを起動",
      wikiTitle: "百科事典・年表",
      wikiDesc: "公式エイジ年表、エピソード、映画、サーガを統合データベースから参照。",
      wikiAction: "年表を見る",
    },
    tv: {
      title: "Shenron TV — アニメシアター",
      description:
        "CDNフレームスクラバー、ソース自動フェイルオーバー、3モードAAAテーマ搭載のアニメシアター。",
      theaterToggle: "シアターモード",
      autoplayLabel: "連続再生",
      sourcesHeading: "再生ソース",
      seriesHeading: "シリーズ",
      filterPlaceholder: "話数またはタイトルで絞り込み…",
      filterLabel: "エピソードを絞り込み",
      emptyFilter: "一致するエピソードがありません。",
      resetFilter: "絞り込みを解除",
      scrubberLabel: "エピソードCDNフレーム一覧",
      failoverReady: "自動フェイルオーバー待機中",
      openOfficial: "公式配信を開く",
      episodePrefix: "第",
      allSeries: "すべてのシリーズ",
    },
    episodes: {
      title: "エピソード一覧 — Dragon Ball FR",
      description:
        "ドラゴンボール各シリーズのエピソードとCDN検証済みフレームを一覧表示。",
      detailDescription: "エピソード詳細、CDNスチル、再生ソース一覧。",
      stillsHeading: "CDN検証済みフレーム",
      sourcesHeading: "再生ソース",
      metadataHeading: "エピソード情報",
      watchInTheater: "TVシアターで開く",
      previousEpisode: "前のエピソード",
      nextEpisode: "次のエピソード",
      noEpisodes: "該当するエピソードがありません。",
      durationMin: "分",
      framesUnit: "枚",
    },
    movies: {
      title: "劇場版ドラゴンボール — ポスター一覧",
      description: "CDNから配信される2:3ポスター付きの劇場版カタログ。",
      runtimeMin: "分",
      empty: "映画が見つかりません。",
    },
    manga: {
      title: "見開き漫画リーダー — Dragon Ball FR",
      description: "CDNの公式表紙・ページによる右開き見開き漫画リーダー。",
      spreadMode: "見開き表示",
      singleMode: "単ページ表示",
      rtlMode: "右開き (右→左)",
      ltrMode: "左開き (左→右)",
      prevSpread: "前の見開き",
      nextSpread: "次の見開き",
      volumesHeading: "収録単行本",
      volumePrefix: "巻",
    },
    timeline: {
      title: "ドラゴンボール宇宙エイジ年表 — Dragon Ball FR",
      description: "大全集7準拠のエイジ順ドラゴンボール歴史年表。",
      agePrefix: "エイジ",
      canonOnly: "正史のみ",
      allEvents: "全イベント",
      canonBadge: "正史",
      nonCanonBadge: "外伝",
      sourcePrefix: "出典：",
    },
    games: {
      title: "WebGPU・WASMネイティブゲーム — Dragon Ball FR",
      description:
        "Sparking! METEOR、ゼノバース2、Dragon Pixel 対応のネイティブゲームランチャー。",
      launcherHeading: "WebGPU / WASM ランチャー",
      catalogHeading: "ドラゴンボール ゲーム一覧",
      webgpuChecking: "WebGPU対応状況を確認中…",
      webgpuReady: "WebGPU有効 — 120 FPS ハードウェア描画利用可能",
      webgpuFallback: "WebGPU未検出 — WebGL2 / WASM フォールバック待機",
      launchNative: "ランチャーを起動",
      openStore: "公式ページ",
      bt3Desc: "161キャラが集結する名作3DバトルをWebGPU/WASMネイティブ環境で起動。",
      xv2Desc: "コントン都と技カタログを完全収録。Steamクライアントへ直接連携。",
      dragonPixelDesc: "Web・デスクトップ・モバイル対応の120 FPSネイティブアクション。",
    },
    admin: {
      title: "管理コンソール — Shenron Server",
      description: "スタンドアロンBunサーバー、PostgreSQL接続状態、OpenAPI 3.1仕様。",
      runtimeHeading: "スタンドアロン Bun ランタイム",
      databaseHeading: "PostgreSQL データベース",
      apiHeading: "API エンドポイント",
      connected: "接続済み",
      fallbackMode: "スタンドアロン標準カタログモード",
      openSpec: "/api/openapi.json を開く",
      liveFramesEndpoint: "/api/v1/frames/live",
      healthEndpoint: "/api/v1/health",
    },
    notFound: {
      title: "ページが見つかりません — Dragon Ball FR",
      heading: "お探しのページは存在しません",
      detail: "URLをご確認のうえ、トップページへお戻りください。",
      backHome: "トップへ戻る",
    },
    footer: {
      note: "Shenron Server · ネイティブ Bun 1.4.5 SSR · cdn.dragonballfr.com リアルタイムフレーム",
      openapi: "OpenAPI 3.1",
      health: "APIヘルス",
    },
  },
};

export function resolveLocale(
  pathname: string,
  url: URL,
  request: Request,
): { locale: Locale; strippedPath: string } {
  const seg = /^\/(fr|en|ja)(\/.*|$)/.exec(pathname);
  if (seg) {
    return {
      locale: seg[1] as Locale,
      strippedPath: seg[2] && seg[2] !== "" ? seg[2] : "/",
    };
  }
  const qLang = url.searchParams.get("lang")?.trim().toLowerCase();
  if (qLang === "fr" || qLang === "en" || qLang === "ja") {
    return { locale: qLang, strippedPath: pathname };
  }
  const cookie = request.headers.get("cookie") ?? "";
  const cookieMatch = /(?:^|;\s*)shenron_locale=(fr|en|ja)(?:;|$)/.exec(cookie);
  if (cookieMatch) {
    return { locale: cookieMatch[1] as Locale, strippedPath: pathname };
  }
  const accept = (request.headers.get("accept-language") ?? "").toLowerCase();
  if (accept.startsWith("ja") || accept.includes(",ja")) return { locale: "ja", strippedPath: pathname };
  if (accept.startsWith("en") || accept.includes(",en")) return { locale: "en", strippedPath: pathname };
  return { locale: "fr", strippedPath: pathname };
}

export function localizedHref(locale: Locale, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (locale === "fr") return clean;
  return clean === "/" ? `/${locale}` : `/${locale}${clean}`;
}
