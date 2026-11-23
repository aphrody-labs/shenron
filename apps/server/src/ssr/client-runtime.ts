// SPDX-License-Identifier: Apache-2.0
/**
 * Zero-dependency interactive browser runtime for Dragon Ball FR (Portal, TV, Wiki, Games):
 *  - Custom YouTube / Crunchyroll Cinema Video Player (`<video>` + `hls.js` + MP4 + iframe failover)
 *    with seekbar, buffered indicator, live frame hover preview, volume, speed, quality, subtitles,
 *    audio/source switcher, theater mode, PiP, fullscreen, keyboard shortcuts (`Space/K/J/L/M/F/T/C/0-9`),
 *    watch progress persistence (`shenron:tv:progress`), and 5s Up-Next autoplay countdown.
 *  - Crunchyroll Discover Hero Carousel & Continue Watching shelf hydration.
 *  - Global live search autocomplete (`Cmd+K` / `Ctrl+K`) calling `/api/v1/search`.
 *  - 3-Mode AAA Theme Switcher (`neutral`, `goku`, `beerus`) synced across subdomains via `/api/v1/theme`.
 *  - 120 FPS ambient frame color/luminance extractor (`extractFrameAura`) honoring `prefers-reduced-motion`.
 *  - Manga RTL/LTR double-page spread reader & WebGPU probe.
 */

export const CLIENT_RUNTIME_JS = `(() => {
  const THEME_KEY = "shenron:tv:theme";
  const EPISODE_THEME_KEY = "shenron:episode-theme";
  const AUTOPLAY_KEY = "shenron:tv:autoplay";
  const PROGRESS_KEY = "shenron:tv:progress";
  const WATCHLIST_KEY = "shenron:tv:watchlist";
  const VALID_THEMES = ["neutral", "goku", "beerus"];
  const root = document.documentElement;
  const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch { return fallback; }
  }
  function writeJsonStorage(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  // 1. 3-Mode AAA Theme Switcher (persisted across subdomains via /api/v1/theme + localStorage)
  function applyTheme(theme, persistRemote) {
    const next = VALID_THEMES.includes(theme) ? theme : "neutral";
    root.dataset.shenronTheme = next;
    root.dataset.episodeTheme = next;
    root.classList.toggle("dark", next !== "goku");
    try {
      localStorage.setItem(THEME_KEY, next);
      localStorage.setItem(EPISODE_THEME_KEY, next);
    } catch {}
    const domainPart = location.hostname.endsWith("dragonballfr.com") ? "; Domain=.dragonballfr.com" : "";
    try { document.cookie = "shenron_theme=" + next + "; Path=/; Max-Age=31536000; SameSite=Lax" + domainPart; } catch {}
    document.querySelectorAll("[data-theme-mode]").forEach((btn) => {
      btn.setAttribute("aria-checked", String(btn.dataset.themeMode === next));
    });
    if (persistRemote) {
      fetch("/api/v1/theme", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: next }),
      }).catch(() => {});
    }
  }

  try {
    const saved = localStorage.getItem(EPISODE_THEME_KEY) || localStorage.getItem(THEME_KEY);
    if (saved && VALID_THEMES.includes(saved) && saved !== root.dataset.shenronTheme) applyTheme(saved, false);
  } catch {}

  const themeBtns = Array.from(document.querySelectorAll("[data-theme-mode]"));
  themeBtns.forEach((btn, idx) => {
    btn.addEventListener("click", () => applyTheme(btn.dataset.themeMode, true));
    btn.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        const nextIdx = (idx + (e.key === "ArrowRight" ? 1 : -1) + themeBtns.length) % themeBtns.length;
        themeBtns[nextIdx].focus();
        applyTheme(themeBtns[nextIdx].dataset.themeMode, true);
      }
    });
  });

  // 2. 120 FPS Ambient Color & Luminance Extractor from the active real-time CDN frame
  let currentRgb = [237, 199, 96];
  let targetRgb = [237, 199, 96];
  let auraRaf = 0;

  function extractFrameAura(img, canvas) {
    if (!img || !img.complete || !img.naturalWidth) return;
    try {
      const sample = document.createElement("canvas");
      sample.width = 24;
      sample.height = 14;
      const ctx = sample.getContext("2d", { willReadFrequently: true });
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, 24, 14);
      const data = ctx.getImageData(0, 0, 24, 14).data;
      let rSum = 0, gSum = 0, bSum = 0, weightSum = 0;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        const sat = max === 0 ? 0 : (max - min) / max;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        const w = 0.25 + sat * 1.5 + (lum > 0.15 && lum < 0.88 ? 0.6 : 0.1);
        rSum += r * w; gSum += g * w; bSum += b * w; weightSum += w;
      }
      if (weightSum > 0) {
        targetRgb = [Math.round(rSum / weightSum), Math.round(gSum / weightSum), Math.round(bSum / weightSum)];
      }
      if (canvas && !reducedMotion()) {
        const cctx = canvas.getContext("2d");
        if (cctx) {
          cctx.filter = "blur(10px) saturate(1.35)";
          cctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
      }
    } catch {}
    if (reducedMotion()) {
      currentRgb = targetRgb.slice();
      root.style.setProperty("--live-aura-rgb", currentRgb.join(", "));
      return;
    }
    if (!auraRaf) {
      const step = () => {
        let delta = 0;
        for (let i = 0; i < 3; i++) {
          const diff = targetRgb[i] - currentRgb[i];
          currentRgb[i] += diff * 0.14;
          delta += Math.abs(diff);
        }
        root.style.setProperty("--live-aura-rgb", currentRgb.map((v) => Math.round(v)).join(", "));
        if (delta > 0.75) auraRaf = requestAnimationFrame(step);
        else auraRaf = 0;
      };
      auraRaf = requestAnimationFrame(step);
    }
  }
  window.extractFrameAura = extractFrameAura;

  const stageImg = document.getElementById("sr-stage-frame");
  const auraCanvas = document.getElementById("sr-aura-canvas");
  if (stageImg) {
    stageImg.addEventListener("load", () => extractFrameAura(stageImg, auraCanvas));
    if (stageImg.complete) extractFrameAura(stageImg, auraCanvas);
  }

  // 3. Resilient CDN image mirror fallback (zero broken image icons)
  document.querySelectorAll("img").forEach((img) => {
    img.addEventListener("error", () => {
      const mirror = img.dataset.mirror;
      if (mirror && img.src !== mirror) {
        img.dataset.mirror = "";
        img.src = mirror;
        return;
      }
      img.classList.add("sr-img-failed");
      img.style.opacity = "0";
    });
  });

  // 4. Live frame reel tile selector
  const frameButtons = Array.from(document.querySelectorAll("button[data-live-frame]"));
  frameButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      frameButtons.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
      if (stageImg && btn.dataset.liveFrame) stageImg.src = btn.dataset.liveFrame;
      const heroTitle = document.getElementById("sr-hero-title");
      const heroSub = document.getElementById("sr-hero-sub");
      if (heroTitle && btn.dataset.frameTitle) heroTitle.textContent = btn.dataset.frameTitle;
      if (heroSub && btn.dataset.frameSub) heroSub.textContent = btn.dataset.frameSub;
      const video = document.getElementById("sr-video");
      if (video && btn.dataset.timecode) {
        const tc = Number(btn.dataset.timecode);
        if (Number.isFinite(tc) && tc >= 0) {
          video.currentTime = tc;
          video.play().catch(() => {});
        }
      }
    });
  });

  // 5. Global Header Search Autocomplete + Cmd+K / Ctrl+K
  const searchInput = document.getElementById("sr-global-search");
  const searchDrop = document.getElementById("sr-search-dropdown");
  if (searchInput && searchDrop) {
    let timer = 0;
    document.addEventListener("keydown", (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInput.focus();
        searchInput.select();
      }
    });
    const closeDrop = () => { searchDrop.hidden = true; };
    searchInput.addEventListener("input", () => {
      clearTimeout(timer);
      const q = searchInput.value.trim();
      if (q.length < 2) { closeDrop(); return; }
      timer = setTimeout(() => {
        Promise.all([
          fetch("/api/v1/search?limit=6&q=" + encodeURIComponent(q)).then((r) => r.ok ? r.json() : null).catch(() => null),
          fetch("/api/v1/corpus/search?limit=4&q=" + encodeURIComponent(q)).then((r) => r.ok ? r.json() : null).catch(() => null),
        ])
          .then(([data, corpus]) => {
            const entityItems = (data && Array.isArray(data.items)) ? data.items : [];
            const corpusRaw = (corpus && Array.isArray(corpus.hits)) ? corpus.hits : (corpus && Array.isArray(corpus.items) ? corpus.items : []);
            const corpusItems = corpusRaw.map((c) => ({
              kind: "corpus",
              title: c.title,
              subtitle: c.source + " · " + c.snippet.slice(0, 72),
              href: c.url,
              image: null,
            }));
            const combined = [...entityItems, ...corpusItems];
            if (!combined.length) {
              searchDrop.innerHTML = '<div class="sr-search-empty">Aucun résultat pour « ' + q.replace(/</g, "&lt;") + ' »</div>';
              searchDrop.hidden = false;
              return;
            }
            searchDrop.innerHTML = combined.map((item) => {
              const img = item.image ? '<img src="' + item.image.replace(/"/g, "&quot;") + '" alt="" />' : '<span class="sr-search-badge">' + String(item.kind || "INFO").toUpperCase() + '</span>';
              const sub = item.subtitle ? '<span class="sr-frame-sub">' + String(item.subtitle).replace(/</g, "&lt;") + '</span>' : "";
              return '<a class="sr-search-item" href="' + String(item.href || "#").replace(/"/g, "&quot;") + '">' +
                '<div class="sr-search-thumb">' + img + '</div>' +
                '<div class="sr-search-meta"><span class="sr-frame-title">' + String(item.title || "").replace(/</g, "&lt;") + '</span>' + sub + '</div>' +
                '</a>';
            }).join("");
            searchDrop.hidden = false;
          })
          .catch(() => closeDrop());
      }, 180);
    });
    document.addEventListener("click", (e) => {
      if (!searchDrop.contains(e.target) && e.target !== searchInput) closeDrop();
    });
  }

  // 6. Crunchyroll Discover Hero Carousel
  const carousel = document.getElementById("sr-cr-carousel");
  if (carousel) {
    const slides = Array.from(carousel.querySelectorAll("[data-hero-slide]"));
    const dots = Array.from(carousel.querySelectorAll("[data-hero-dot]"));
    let activeSlide = 0;
    const showSlide = (i) => {
      activeSlide = (i + slides.length) % slides.length;
      slides.forEach((s, idx) => { s.hidden = idx !== activeSlide; });
      dots.forEach((d, idx) => d.setAttribute("aria-selected", String(idx === activeSlide)));
    };
    dots.forEach((d, idx) => d.addEventListener("click", () => showSlide(idx)));
    const prevS = carousel.querySelector("[data-hero-prev]");
    const nextS = carousel.querySelector("[data-hero-next]");
    if (prevS) prevS.addEventListener("click", () => showSlide(activeSlide - 1));
    if (nextS) nextS.addEventListener("click", () => showSlide(activeSlide + 1));
    if (slides.length > 1 && !reducedMotion()) {
      setInterval(() => showSlide(activeSlide + 1), 8000);
    }
  }

  // 7. Discord Session + Continue Watching Rail Hydration (PG + localStorage)
  let accountAuthenticated = false;
  const accountBtn = document.getElementById("sr-account-btn");
  const cwSection = document.getElementById("sr-continue-watching");
  const cwGrid = document.getElementById("sr-continue-grid");

  function renderContinueWatching(entries) {
    if (!cwSection || !cwGrid) return;
    if (!entries.length) {
      cwSection.hidden = true;
      return;
    }
    cwSection.hidden = false;
    cwGrid.innerHTML = entries.slice(0, 8).map((e) => {
      const pct = Math.min(100, Math.max(2, Math.round((e.time / e.duration) * 100)));
      const remMin = Math.max(1, Math.round((e.duration - e.time) / 60));
      return '<a class="sr-cr-card" href="' + String(e.href || "#").replace(/"/g, "&quot;") + '">' +
        '<div class="sr-cr-thumb">' +
          (e.image ? '<img src="' + String(e.image).replace(/"/g, "&quot;") + '" alt="" loading="lazy" />' : '') +
          '<span class="sr-cr-badge sr-mono">' + remMin + ' min restantes</span>' +
          '<div class="sr-cr-progress"><div class="sr-cr-progress-fill" style="width:' + pct + '%"></div></div>' +
        '</div>' +
        '<div class="sr-cr-body">' +
          '<span class="sr-cr-series">' + String(e.series || "Dragon Ball").replace(/</g, "&lt;") + '</span>' +
          '<span class="sr-cr-title">' + String(e.title || "").replace(/</g, "&lt;") + '</span>' +
        '</div></a>';
    }).join("");
  }

  if (cwSection && cwGrid) {
    const progressMap = readJsonStorage(PROGRESS_KEY, {});
    const entries = Object.values(progressMap)
      .filter((e) => e && e.href && e.time > 5 && e.duration > 30 && (e.time / e.duration) < 0.96)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    renderContinueWatching(entries);
  }

  fetch("/api/v1/account/session")
    .then((r) => r.ok ? r.json() : null)
    .then((sess) => {
      if (!sess || !sess.user) return;
      accountAuthenticated = true;
      if (accountBtn) {
        const displayName = sess.user.name || sess.user.email || "Compte Discord";
        accountBtn.textContent = String(displayName).slice(0, 18);
        accountBtn.setAttribute("data-authenticated", "true");
        accountBtn.href = "/api/v1/account/session";
      }
      if (cwSection && cwGrid) {
        fetch("/api/v1/account/watch-progress?limit=8")
          .then((r) => r.ok ? r.json() : null)
          .then((res) => {
            if (!res || !Array.isArray(res.items) || !res.items.length) return;
            const mapped = res.items
              .filter((x) => x.durationSec > 30 && x.positionSec > 5 && (x.positionSec / x.durationSec) < 0.96)
              .map((x) => ({
                href: x.episodeId ? "/watch/" + x.episodeId : "/",
                time: x.positionSec,
                duration: x.durationSec,
                title: x.title || ("Épisode #" + x.episodeId),
                series: x.series || "Dragon Ball",
                image: x.image || "",
                updatedAt: Date.parse(x.updatedAt || "") || Date.now(),
              }));
            if (mapped.length) renderContinueWatching(mapped);
          })
          .catch(() => {});
      }
    })
    .catch(() => {});

  // 8. Watchlist / Favorite Toggle (localStorage + PG /api/v1/account/favorites)
  const favBtn = document.getElementById("sr-watchlist-btn");
  if (favBtn && favBtn.dataset.itemId) {
    const id = favBtn.dataset.itemId;
    const syncFav = () => {
      const list = readJsonStorage(WATCHLIST_KEY, []);
      const saved = list.includes(id);
      favBtn.setAttribute("aria-pressed", String(saved));
      const lbl = favBtn.querySelector("span");
      if (lbl) lbl.textContent = saved ? (favBtn.dataset.savedLabel || "Dans ma liste") : (favBtn.dataset.addLabel || "Ma liste");
    };
    syncFav();
    favBtn.addEventListener("click", () => {
      const list = readJsonStorage(WATCHLIST_KEY, []);
      const removing = list.includes(id);
      const next = removing ? list.filter((x) => x !== id) : [...list, id];
      writeJsonStorage(WATCHLIST_KEY, next);
      syncFav();
      if (accountAuthenticated) {
        const [kind, rawId] = id.split(":");
        fetch("/api/v1/account/favorites", {
          method: removing ? "DELETE" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ entityType: kind === "movie" ? "movie" : "episode", entityId: rawId || id }),
        }).catch(() => {});
      }
    });
  }

  // 9. Share Button
  const shareBtn = document.getElementById("sr-share-btn");
  if (shareBtn) {
    shareBtn.addEventListener("click", () => {
      if (navigator.clipboard) navigator.clipboard.writeText(location.href).catch(() => {});
      const lbl = shareBtn.querySelector("span");
      if (lbl) {
        const orig = lbl.textContent;
        lbl.textContent = "Lien copié";
        setTimeout(() => { lbl.textContent = orig; }, 1800);
      }
    });
  }

  // 10. Custom YouTube / Crunchyroll Watch Cinema Video Player
  const playerRoot = document.getElementById("sr-cinema-player");
  if (playerRoot) {
    const video = document.getElementById("sr-video");
    const iframeHost = document.getElementById("sr-iframe-host");
    const statusEl = document.getElementById("sr-failover-status");
    const playBtn = document.getElementById("sr-ctrl-play");
    const bigPlayBtn = document.getElementById("sr-big-play");
    const back10Btn = document.getElementById("sr-ctrl-back10");
    const fwd10Btn = document.getElementById("sr-ctrl-fwd10");
    const muteBtn = document.getElementById("sr-ctrl-mute");
    const volSlider = document.getElementById("sr-ctrl-vol");
    const seekSlider = document.getElementById("sr-ctrl-seek");
    const timeEl = document.getElementById("sr-ctrl-time");
    const speedSel = document.getElementById("sr-ctrl-speed");
    const qualitySel = document.getElementById("sr-ctrl-quality");
    const ccSel = document.getElementById("sr-ctrl-cc");
    const pipBtn = document.getElementById("sr-ctrl-pip");
    const fsBtn = document.getElementById("sr-ctrl-fs");
    const theaterBtn = document.getElementById("sr-theater-btn");
    const autoplayBtn = document.getElementById("sr-autoplay-btn");
    const tvLayout = document.getElementById("sr-tv-layout");
    const upNextOverlay = document.getElementById("sr-upnext-overlay");
    const upNextCount = document.getElementById("sr-upnext-count");
    const upNextCancel = document.getElementById("sr-upnext-cancel");
    const controlsBar = document.getElementById("sr-player-controls");
    const hostSelect = document.getElementById("sr-host-select");
    const seekPreview = document.getElementById("sr-seek-preview");
    const seekPreviewImg = document.getElementById("sr-seek-preview-img");
    const seekPreviewTime = document.getElementById("sr-seek-preview-time");

    let sources = [];
    let subtitles = [];
    let seekFrames = [];
    try { sources = JSON.parse(playerRoot.dataset.sources || "[]"); } catch {}
    try { subtitles = JSON.parse(playerRoot.dataset.subtitles || "[]"); } catch {}
    try { seekFrames = JSON.parse(playerRoot.dataset.frames || "[]"); } catch {}
    const playableSources = sources.filter((s) => s.kind !== "official");
    const mediaId = playerRoot.dataset.mediaId || "";
    const mediaTitle = playerRoot.dataset.mediaTitle || "";
    const mediaSeries = playerRoot.dataset.mediaSeries || "";
    const mediaImage = playerRoot.dataset.mediaImage || "";
    const nextHref = playerRoot.dataset.nextHref || "";

    let hlsInstance = null;
    let currentSourceIdx = -1;
    let failedIndices = new Set();
    let upNextTimer = 0;

    const fmtTime = (sec) => {
      if (!Number.isFinite(sec) || sec < 0) return "0:00";
      const s = Math.floor(sec);
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      const r = s % 60;
      return h > 0
        ? h + ":" + String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0")
        : m + ":" + String(r).padStart(2, "0");
    };

    const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };

    const destroyHls = () => {
      if (hlsInstance) { try { hlsInstance.destroy(); } catch {} hlsInstance = null; }
    };

    const updateSourceButtons = (activeIdx) => {
      document.querySelectorAll("button[data-source-idx]").forEach((b) => {
        b.setAttribute("aria-pressed", String(Number(b.dataset.sourceIdx) === activeIdx));
      });
      if (hostSelect && Number.isFinite(activeIdx) && activeIdx >= 0) {
        hostSelect.value = String(activeIdx);
      }
    };

    const mountSubtitles = () => {
      if (!video) return;
      video.querySelectorAll("track").forEach((t) => t.remove());
      subtitles.forEach((tr, idx) => {
        const el = document.createElement("track");
        el.kind = "subtitles";
        el.label = tr.label || tr.lang;
        el.srclang = tr.lang || "fr";
        el.src = tr.src;
        if (idx === 0) el.default = true;
        video.appendChild(el);
      });
      if (ccSel) {
        ccSel.innerHTML = '<option value="-1">Sous-titres : Off</option>' +
          subtitles.map((tr, i) => '<option value="' + i + '"' + (i === 0 ? " selected" : "") + '>' + (tr.label || tr.lang).replace(/</g, "&lt;") + '</option>').join("");
        ccSel.hidden = subtitles.length === 0;
      }
    };

    const failoverNext = (reason) => {
      if (currentSourceIdx >= 0) failedIndices.add(currentSourceIdx);
      const nextIdx = playableSources.findIndex((_, i) => !failedIndices.has(i));
      if (nextIdx >= 0) {
        setStatus("Bascule auto (" + reason + ") -> " + playableSources[nextIdx].label);
        loadSource(nextIdx, true);
      } else {
        setStatus("Flux indisponible — utilisez les sources officielles ci-dessous");
      }
    };

    const loadSource = (idx, autoPlay) => {
      if (idx < 0 || idx >= playableSources.length) return;
      currentSourceIdx = idx;
      updateSourceButtons(idx);
      const src = playableSources[idx];
      destroyHls();
      if (iframeHost) { iframeHost.innerHTML = ""; iframeHost.hidden = true; }
      if (!video) return;

      if (src.kind === "embed") {
        video.pause();
        video.hidden = true;
        if (controlsBar) controlsBar.hidden = true;
        if (bigPlayBtn) bigPlayBtn.hidden = true;
        if (iframeHost) {
          iframeHost.hidden = false;
          const ifr = document.createElement("iframe");
          ifr.src = src.url;
          ifr.allowFullscreen = true;
          ifr.allow = "autoplay; fullscreen; picture-in-picture";
          ifr.referrerPolicy = "no-referrer";
          iframeHost.appendChild(ifr);
        }
        setStatus("Lecteur externe : " + src.label);
        return;
      }

      video.hidden = false;
      if (controlsBar) controlsBar.hidden = false;
      mountSubtitles();

      const isHls = src.kind === "hls" || src.url.toLowerCase().includes(".m3u8") || src.url.includes("/api/v1/stream/");
      if (isHls && window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls({ enableWorker: true, lowLatencyMode: false, startLevel: -1 });
        hlsInstance = hls;
        hls.loadSource(src.url);
        hls.attachMedia(video);
        hls.on(window.Hls.Events.MANIFEST_PARSED, (_e, data) => {
          setStatus("HLS prêt · " + src.label);
          if (qualitySel && data.levels && data.levels.length > 1) {
            qualitySel.innerHTML = '<option value="-1">Auto</option>' +
              data.levels.map((lvl, i) => '<option value="' + i + '">' + (lvl.height ? lvl.height + "p" : "Niv. " + (i + 1)) + '</option>').join("");
            qualitySel.hidden = false;
          }
          if (autoPlay) video.play().catch(() => {});
        });
        hls.on(window.Hls.Events.ERROR, (_e, data) => {
          if (data && data.fatal) {
            if (data.type === window.Hls.ErrorTypes.MEDIA_ERROR) {
              hls.recoverMediaError();
            } else {
              failoverNext(data.details || "HLS");
            }
          }
        });
      } else {
        video.src = src.url;
        setStatus("Flux direct · " + src.label);
        if (qualitySel) qualitySel.hidden = true;
        if (autoPlay) video.play().catch(() => {});
      }
    };

    document.querySelectorAll("button[data-source-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        failedIndices.delete(Number(btn.dataset.sourceIdx));
        loadSource(Number(btn.dataset.sourceIdx), true);
      });
    });

    if (hostSelect) {
      hostSelect.addEventListener("change", () => {
        const picked = Number(hostSelect.value);
        if (Number.isFinite(picked)) {
          failedIndices.delete(picked);
          loadSource(picked, true);
        }
      });
    }

    const watchLangBtns = Array.from(document.querySelectorAll(".sr-watch-lang-btn"));
    watchLangBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const lang = (btn.dataset.watchLang || "vostfr").toLowerCase();
        watchLangBtns.forEach((other) => other.setAttribute("aria-pressed", String(other === btn)));
        const matchedIdx = playableSources.findIndex(
          (s) => String(s.lang || "").toLowerCase() === lang || String(s.label || "").toLowerCase().includes(lang),
        );
        if (matchedIdx >= 0) {
          failedIndices.delete(matchedIdx);
          loadSource(matchedIdx, true);
        } else if (playableSources.length > 0 && playableSources[0].url.includes("/api/v1/stream/")) {
          const base = playableSources[0].url.split("?")[0];
          playableSources[0] = { ...playableSources[0], url: base + "?lang=" + encodeURIComponent(lang), label: playableSources[0].label.split("·")[0].trim() + " · " + lang.toUpperCase() };
          failedIndices.delete(0);
          loadSource(0, true);
        }
        setStatus("Version audio : " + lang.toUpperCase());
      });
    });

    if (video) {
      video.addEventListener("error", () => {
        if (playableSources[currentSourceIdx]?.kind !== "embed") failoverNext("erreur flux");
      });

      // Restore saved playback position
      const savedMap = readJsonStorage(PROGRESS_KEY, {});
      const savedEntry = mediaId ? savedMap[mediaId] : null;
      video.addEventListener("loadedmetadata", () => {
        if (savedEntry && savedEntry.time > 5 && video.duration > 30 && savedEntry.time < video.duration - 15) {
          video.currentTime = savedEntry.time;
        }
        if (timeEl) timeEl.textContent = fmtTime(video.currentTime) + " / " + fmtTime(video.duration);
      });

      const syncPlayState = () => {
        const paused = video.paused;
        playerRoot.dataset.playing = String(!paused);
        if (playBtn) playBtn.setAttribute("aria-label", paused ? "Lire" : "Pause");
        if (playBtn) playBtn.textContent = paused ? "Lire" : "Pause";
        if (bigPlayBtn) bigPlayBtn.hidden = !paused;
      };
      video.addEventListener("play", syncPlayState);
      video.addEventListener("pause", syncPlayState);

      let lastSave = 0;
      video.addEventListener("timeupdate", () => {
        const dur = video.duration || 0;
        const cur = video.currentTime || 0;
        if (seekSlider && dur > 0) {
          seekSlider.value = String((cur / dur) * 1000);
          seekSlider.style.setProperty("--seek-pct", ((cur / dur) * 100).toFixed(2) + "%");
        }
        if (timeEl) timeEl.textContent = fmtTime(cur) + " / " + fmtTime(dur);
        const now = Date.now();
        if (mediaId && dur > 30 && now - lastSave > 4000) {
          lastSave = now;
          const map = readJsonStorage(PROGRESS_KEY, {});
          map[mediaId] = { id: mediaId, title: mediaTitle, series: mediaSeries, image: mediaImage, href: location.pathname + location.search, time: cur, duration: dur, updatedAt: now };
          writeJsonStorage(PROGRESS_KEY, map);
          if (accountAuthenticated && mediaId.startsWith("ep:")) {
            const epNum = Number(mediaId.slice(3));
            if (Number.isFinite(epNum)) {
              fetch("/api/v1/account/watch-progress", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ episodeId: epNum, positionSec: Math.round(cur), durationSec: Math.round(dur) }),
              }).catch(() => {});
            }
          }
        }
      });

      video.addEventListener("ended", () => {
        const autoOn = !autoplayBtn || autoplayBtn.getAttribute("aria-checked") === "true";
        if (autoOn && nextHref && upNextOverlay && upNextCount) {
          let left = 5;
          upNextCount.textContent = String(left);
          upNextOverlay.hidden = false;
          upNextTimer = setInterval(() => {
            left -= 1;
            if (left <= 0) {
              clearInterval(upNextTimer);
              location.href = nextHref;
            } else {
              upNextCount.textContent = String(left);
            }
          }, 1000);
        }
      });

      if (upNextCancel && upNextOverlay) {
        upNextCancel.addEventListener("click", () => {
          clearInterval(upNextTimer);
          upNextOverlay.hidden = true;
        });
      }

      const togglePlay = () => { if (video.paused) video.play().catch(() => {}); else video.pause(); };
      if (playBtn) playBtn.addEventListener("click", togglePlay);
      if (bigPlayBtn) bigPlayBtn.addEventListener("click", togglePlay);
      video.addEventListener("click", togglePlay);
      if (back10Btn) back10Btn.addEventListener("click", () => { video.currentTime = Math.max(0, video.currentTime - 10); });
      if (fwd10Btn) fwd10Btn.addEventListener("click", () => { video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); });
      if (seekSlider) {
        seekSlider.addEventListener("input", () => {
          if (video.duration > 0) video.currentTime = (Number(seekSlider.value) / 1000) * video.duration;
        });
        if (seekPreview && seekPreviewTime && seekPreviewImg) {
          seekSlider.addEventListener("mousemove", (ev) => {
            const rect = seekSlider.getBoundingClientRect();
            if (!rect.width) return;
            const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
            const estDur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1440;
            const hoverSec = Math.round(ratio * estDur);
            seekPreviewTime.textContent = fmtTime(hoverSec);
            if (seekFrames.length > 0) {
              let best = seekFrames[Math.min(seekFrames.length - 1, Math.floor(ratio * seekFrames.length))];
              let bestDist = Infinity;
              for (let i = 0; i < seekFrames.length; i++) {
                if (typeof seekFrames[i].t === "number") {
                  const d = Math.abs(seekFrames[i].t - hoverSec);
                  if (d < bestDist) { bestDist = d; best = seekFrames[i]; }
                }
              }
              if (best && best.url) {
                seekPreviewImg.src = best.url;
                seekPreviewImg.hidden = false;
              }
            } else {
              seekPreviewImg.hidden = true;
            }
            seekPreview.style.left = Math.max(8, Math.min(92, ratio * 100)).toFixed(1) + "%";
            seekPreview.hidden = false;
          });
          seekSlider.addEventListener("mouseleave", () => { seekPreview.hidden = true; });
        }
      }
      if (muteBtn) {
        muteBtn.addEventListener("click", () => {
          video.muted = !video.muted;
          muteBtn.textContent = video.muted ? "Muet" : "Son";
        });
      }
      if (volSlider) {
        volSlider.addEventListener("input", () => {
          video.volume = Number(volSlider.value);
          video.muted = video.volume === 0;
          if (muteBtn) muteBtn.textContent = video.muted ? "Muet" : "Son";
        });
      }
      if (speedSel) speedSel.addEventListener("change", () => { video.playbackRate = Number(speedSel.value) || 1; });
      if (qualitySel) qualitySel.addEventListener("change", () => { if (hlsInstance) hlsInstance.currentLevel = Number(qualitySel.value); });
      if (ccSel) {
        ccSel.addEventListener("change", () => {
          const picked = Number(ccSel.value);
          for (let i = 0; i < video.textTracks.length; i++) {
            video.textTracks[i].mode = i === picked ? "showing" : "disabled";
          }
        });
      }
      if (pipBtn) {
        pipBtn.addEventListener("click", () => {
          if (document.pictureInPictureElement) document.exitPictureInPicture().catch(() => {});
          else if (video.requestPictureInPicture) video.requestPictureInPicture().catch(() => {});
        });
      }
      if (fsBtn) {
        fsBtn.addEventListener("click", () => {
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          else if (playerRoot.requestFullscreen) playerRoot.requestFullscreen().catch(() => {});
        });
      }

      // YouTube-style guarded keyboard shortcuts
      document.addEventListener("keydown", (e) => {
        if (e.target && ["INPUT", "TEXTAREA", "SELECT", "BUTTON"].includes(e.target.tagName)) return;
        const k = e.key.toLowerCase();
        if (k === " " || k === "k") { e.preventDefault(); togglePlay(); }
        else if (k === "j" || e.key === "ArrowLeft") { e.preventDefault(); video.currentTime = Math.max(0, video.currentTime - 10); }
        else if (k === "l" || e.key === "ArrowRight") { e.preventDefault(); video.currentTime = Math.min(video.duration || 0, video.currentTime + 10); }
        else if (k === "m") { video.muted = !video.muted; if (muteBtn) muteBtn.textContent = video.muted ? "Muet" : "Son"; }
        else if (k === "f") { if (fsBtn) fsBtn.click(); }
        else if (k === "t") { if (theaterBtn) theaterBtn.click(); }
        else if (k === "c" && video.textTracks.length) {
          const active = Array.from(video.textTracks).findIndex((t) => t.mode === "showing");
          const next = active >= 0 ? -1 : 0;
          for (let i = 0; i < video.textTracks.length; i++) video.textTracks[i].mode = i === next ? "showing" : "disabled";
          if (ccSel) ccSel.value = String(next);
        } else if (k >= "0" && k <= "9" && video.duration > 0) {
          video.currentTime = (Number(k) / 10) * video.duration;
        }
      });

      // Auto-mount first playable source on load!
      if (playableSources.length > 0) {
        const boot = () => loadSource(0, false);
        if (window.Hls || !playableSources[0].url.includes(".m3u8")) boot();
        else window.addEventListener("load", boot, { once: true });
      }
    }

    if (tvLayout && theaterBtn) {
      theaterBtn.addEventListener("click", () => {
        const next = tvLayout.dataset.theater !== "true";
        tvLayout.dataset.theater = String(next);
        theaterBtn.setAttribute("aria-pressed", String(next));
      });
    }
    if (autoplayBtn) {
      try { if (localStorage.getItem(AUTOPLAY_KEY) === "0") autoplayBtn.setAttribute("aria-checked", "false"); } catch {}
      autoplayBtn.addEventListener("click", () => {
        const next = autoplayBtn.getAttribute("aria-checked") !== "true";
        autoplayBtn.setAttribute("aria-checked", String(next));
        try { localStorage.setItem(AUTOPLAY_KEY, next ? "1" : "0"); } catch {}
      });
    }
  }

  // 10b. VoirAnime Quickbar Episode Dropdown Navigation
  const epSelect = document.getElementById("sr-ep-select");
  if (epSelect) {
    epSelect.addEventListener("change", () => {
      if (epSelect.value) location.href = epSelect.value;
    });
  }

  // 11. Instant Episode Playlist Filter, Sort Toggle & Language Tabs
  const epFilter = document.getElementById("sr-ep-filter");
  const epList = document.getElementById("sr-ep-list");
  const epEmpty = document.getElementById("sr-ep-empty");
  const epReset = document.getElementById("sr-ep-reset");
  const epSortBtn = document.getElementById("sr-ep-sort-btn");
  if (epFilter && epList) {
    const fold = (s) => s.normalize("NFD").replace(/[\\u0300-\\u036f]/g, "").toLowerCase();
    const runFilter = () => {
      const q = fold(epFilter.value.trim());
      let visible = 0;
      epList.querySelectorAll("li").forEach((li) => {
        const hay = fold(li.dataset.epSearch || "");
        const show = !q || hay.includes(q);
        li.hidden = !show;
        if (show) visible++;
      });
      if (epEmpty) epEmpty.hidden = visible > 0;
    };
    epFilter.addEventListener("input", runFilter);
    epFilter.addEventListener("keydown", (e) => { if (e.key === "Escape") { epFilter.value = ""; runFilter(); } });
    if (epReset) epReset.addEventListener("click", () => { epFilter.value = ""; runFilter(); epFilter.focus(); });
  }
  if (epSortBtn && epList) {
    epSortBtn.addEventListener("click", () => {
      const nextDesc = epSortBtn.dataset.order !== "desc";
      epSortBtn.dataset.order = nextDesc ? "desc" : "asc";
      epSortBtn.setAttribute("aria-pressed", String(nextDesc));
      epSortBtn.textContent = nextDesc
        ? "Ordre chronologique (EP 1 d’abord)"
        : "Inverser l’ordre (Récent d’abord)";
      const items = Array.from(epList.children);
      items.sort((a, b) => {
        const na = Number(a.dataset.epNum || 0);
        const nb = Number(b.dataset.epNum || 0);
        return nextDesc ? nb - na : na - nb;
      });
      items.forEach((el) => epList.appendChild(el));
    });
  }

  const langTabBar = document.getElementById("sr-lang-tabs");
  if (langTabBar) {
    const tabs = Array.from(langTabBar.querySelectorAll("[data-lang-filter]"));
    tabs.forEach((tab) => {
      tab.addEventListener("click", () => {
        const picked = (tab.dataset.langFilter || "all").toLowerCase();
        tabs.forEach((other) => {
          const active = other === tab;
          other.setAttribute("aria-selected", String(active));
          other.setAttribute("aria-pressed", String(active));
        });
        document.querySelectorAll("[data-langs]").forEach((card) => {
          const langs = String(card.dataset.langs || "").toLowerCase().split(",");
          card.hidden = picked !== "all" && !langs.includes(picked);
        });
      });
    });
  }

  // 14. Community Ratings & Comments Panels (PostgreSQL /api/v1/ratings & /api/v1/comments)
  const ratingsPanel = document.getElementById("sr-ratings-panel");
  if (ratingsPanel && ratingsPanel.dataset.targetType && ratingsPanel.dataset.targetId) {
    const rType = ratingsPanel.dataset.targetType;
    const rId = ratingsPanel.dataset.targetId;
    const rSummary = document.getElementById("sr-rating-summary");
    const rFeedback = document.getElementById("sr-rating-feedback");
    const starBtns = Array.from(ratingsPanel.querySelectorAll("[data-rating-score]"));
    const paintStars = (summary) => {
      if (!summary) return;
      const activeVal = summary.userScore || Math.round(summary.average || 0);
      starBtns.forEach((b) => {
        const s = Number(b.dataset.ratingScore || 0);
        b.setAttribute("aria-pressed", String(s <= activeVal));
        b.classList.toggle("sr-star-active", s <= activeVal);
      });
      if (rSummary) {
        rSummary.textContent = summary.count > 0
          ? summary.average.toFixed(1) + " / 5 · " + summary.count + " vote" + (summary.count > 1 ? "s" : "")
          : "Soyez le premier à noter";
      }
    };
    fetch("/api/v1/ratings/" + encodeURIComponent(rType) + "/" + encodeURIComponent(rId))
      .then((r) => r.ok ? r.json() : null)
      .then(paintStars)
      .catch(() => { if (rSummary) rSummary.textContent = "Notes indisponibles"; });
    starBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const score = Number(btn.dataset.ratingScore || 0);
        if (score < 1 || score > 5) return;
        fetch("/api/v1/ratings/" + encodeURIComponent(rType) + "/" + encodeURIComponent(rId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ score }),
        })
          .then((r) => r.ok ? r.json() : null)
          .then((res) => {
            if (!res) return;
            paintStars(res);
            if (rFeedback) rFeedback.textContent = "Votre note (" + score + "/5) a été enregistrée.";
          })
          .catch(() => { if (rFeedback) rFeedback.textContent = "Erreur lors de l’enregistrement."; });
      });
    });
  }

  const commentsPanel = document.getElementById("sr-comments-panel");
  if (commentsPanel && commentsPanel.dataset.targetKind && commentsPanel.dataset.targetId) {
    const cKind = commentsPanel.dataset.targetKind;
    const cId = commentsPanel.dataset.targetId;
    const cList = document.getElementById("sr-comment-list");
    const cCount = document.getElementById("sr-comments-count");
    const cForm = document.getElementById("sr-comment-form");
    const cBody = document.getElementById("sr-comment-body");
    const cStatus = document.getElementById("sr-comment-status");

    const renderCommentItem = (item) => {
      const li = document.createElement("li");
      li.className = "sr-comment-item";
      const head = document.createElement("div");
      head.className = "sr-comment-head";
      const author = document.createElement("strong");
      author.textContent = item.authorName || "Membre Dragon Ball FR";
      const date = document.createElement("span");
      date.className = "sr-frame-sub sr-mono";
      date.textContent = item.createdAt ? new Date(item.createdAt).toLocaleDateString("fr-FR") : "";
      head.append(author, date);
      const bodyP = document.createElement("p");
      bodyP.className = "sr-comment-text";
      bodyP.textContent = item.body || "";
      const reactBtn = document.createElement("button");
      reactBtn.type = "button";
      reactBtn.className = "sr-chip sr-react-btn sr-mono";
      reactBtn.textContent = "Utile (" + (item.likes || 0) + ")";
      if (item.viewerLiked) reactBtn.setAttribute("aria-pressed", "true");
      reactBtn.addEventListener("click", () => {
        fetch("/api/v1/comments/" + encodeURIComponent(item.id) + "/react", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reaction: "like" }),
        })
          .then((r) => r.ok ? r.json() : null)
          .then((res) => {
            if (res && typeof res.count === "number") {
              reactBtn.textContent = "Utile (" + res.count + ")";
              reactBtn.setAttribute("aria-pressed", String(Boolean(res.reacted)));
            }
          })
          .catch(() => {});
      });
      li.append(head, bodyP, reactBtn);
      return li;
    };

    const loadComments = () => {
      fetch("/api/v1/comments/" + encodeURIComponent(cKind) + "/" + encodeURIComponent(cId))
        .then((r) => r.ok ? r.json() : null)
        .then((data) => {
          if (!data || !cList) return;
          cList.innerHTML = "";
          const items = Array.isArray(data.items) ? data.items : [];
          if (cCount) cCount.textContent = items.length + " avis";
          if (!items.length) {
            const empty = document.createElement("li");
            empty.className = "sr-frame-sub";
            empty.textContent = "Aucun commentaire pour le moment. Lancez la discussion.";
            cList.appendChild(empty);
            return;
          }
          items.forEach((it) => cList.appendChild(renderCommentItem(it)));
        })
        .catch(() => {});
    };
    loadComments();

    if (cForm && cBody) {
      cForm.addEventListener("submit", (ev) => {
        ev.preventDefault();
        const text = cBody.value.trim();
        if (text.length < 2) return;
        fetch("/api/v1/comments/" + encodeURIComponent(cKind) + "/" + encodeURIComponent(cId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text }),
        })
          .then((r) => r.ok ? r.json() : null)
          .then((created) => {
            if (!created) {
              if (cStatus) cStatus.textContent = "Impossible de publier le commentaire.";
              return;
            }
            cBody.value = "";
            if (cStatus) cStatus.textContent = "Commentaire publié.";
            loadComments();
          })
          .catch(() => { if (cStatus) cStatus.textContent = "Erreur réseau lors de la publication."; });
      });
    }
  }

  // 12. Manga Double-Page Spread Reader
  const spread = document.getElementById("sr-manga-spread");
  if (spread) {
    let pages = [];
    try { pages = JSON.parse(spread.dataset.pages || "[]"); } catch {}
    let idx = 0;
    let mode = "spread";
    let activeTitle = "";
    const statusEl = document.getElementById("sr-manga-status");
    const renderSpread = () => {
      spread.dataset.mode = mode;
      const step = mode === "spread" ? 2 : 1;
      const slice = pages.slice(idx, idx + step);
      spread.innerHTML = slice.map((p) => {
        const fig = document.createElement("figure");
        fig.className = "sr-manga-page";
        fig.style.margin = "0";
        const img = document.createElement("img");
        img.src = p.url;
        img.alt = p.label || "";
        img.referrerPolicy = "no-referrer";
        fig.appendChild(img);
        return fig.outerHTML;
      }).join("");
      if (statusEl && pages.length > 0) {
        const start = idx + 1;
        const end = Math.min(pages.length, idx + step);
        const range = start === end ? "p. " + start : "p. " + start + "–" + end;
        statusEl.textContent = (activeTitle ? activeTitle + " · " : "") + range + " / " + pages.length;
      }
    };
    const stepBy = (delta) => {
      if (!pages.length) return;
      const stride = mode === "spread" ? 2 : 1;
      idx = Math.max(0, Math.min(Math.max(0, pages.length - stride), idx + delta * stride));
      renderSpread();
    };
    spread.addEventListener("sr:manga:load", (e) => {
      const detail = e && e.detail ? e.detail : {};
      if (Array.isArray(detail.pages) && detail.pages.length > 0) {
        pages = detail.pages;
        activeTitle = detail.title || "";
        idx = 0;
        renderSpread();
      }
    });
    const prevBtn = document.getElementById("sr-manga-prev");
    const nextBtn = document.getElementById("sr-manga-next");
    const modeBtn = document.getElementById("sr-manga-mode");
    const dirBtn = document.getElementById("sr-manga-dir");
    if (prevBtn) prevBtn.addEventListener("click", () => stepBy(-1));
    if (nextBtn) nextBtn.addEventListener("click", () => stepBy(1));
    if (modeBtn) modeBtn.addEventListener("click", () => {
      mode = mode === "spread" ? "single" : "spread";
      modeBtn.setAttribute("aria-pressed", String(mode === "spread"));
      renderSpread();
    });
    if (dirBtn) dirBtn.addEventListener("click", () => {
      const nextDir = spread.getAttribute("dir") === "rtl" ? "ltr" : "rtl";
      spread.setAttribute("dir", nextDir);
      dirBtn.setAttribute("aria-pressed", String(nextDir === "rtl"));
    });
    document.addEventListener("keydown", (e) => {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.key === "ArrowLeft") stepBy(spread.getAttribute("dir") === "rtl" ? 1 : -1);
      if (e.key === "ArrowRight") stepBy(spread.getAttribute("dir") === "rtl" ? -1 : 1);
    });
  }

  // 13. WebGPU Hardware Probe on Games Hub
  const webgpuEl = document.getElementById("sr-webgpu-status");
  if (webgpuEl) {
    const readyText = webgpuEl.dataset.ready || "WebGPU ready";
    const fallbackText = webgpuEl.dataset.fallback || "WebGL2 / WASM fallback";
    if ("gpu" in navigator && navigator.gpu) {
      navigator.gpu.requestAdapter().then((adapter) => {
        webgpuEl.textContent = adapter ? readyText : fallbackText;
      }).catch(() => { webgpuEl.textContent = fallbackText; });
    } else {
      webgpuEl.textContent = fallbackText;
    }
  }
})();`;
