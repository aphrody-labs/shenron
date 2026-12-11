// SPDX-License-Identifier: Apache-2.0
/**
 * Progressive-enhancement client script emitted to `/assets/docs.js`.
 * Zero dependencies, < 5 KB:
 * - Shenron Nuit / Jour theme toggle (`localStorage["shenron-docs-theme"]`)
 * - Instant full-text search modal (`Ctrl+K` / `Cmd+K` / `/`) backed by `/assets/search-index.<locale>.json`
 * - Localized Copy buttons on `<pre><code>` blocks
 * - Mobile sidebar drawer toggle
 */
export const DOCS_THEME_BOOT_JS = `(function(){try{var t=localStorage.getItem("shenron-docs-theme");if(t==="light"||t==="dark"){document.documentElement.dataset.theme=t;}else if(window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches){document.documentElement.dataset.theme="light";}else{document.documentElement.dataset.theme="dark";}}catch(e){document.documentElement.dataset.theme="dark";}})();`;

export const DOCS_CLIENT_JS = `(function () {
  var root = document.documentElement;
  var locale = root.dataset.locale || "fr";
  var copyLabel = root.dataset.copyLabel || "Copy";
  var copiedLabel = root.dataset.copiedLabel || "Copied";
  var noResultsLabel = root.dataset.noResults || "No results.";

  // 1. Theme toggle
  var themeBtn = document.getElementById("theme-toggle");
  if (themeBtn) {
    themeBtn.addEventListener("click", function () {
      var next = root.dataset.theme === "light" ? "dark" : "light";
      root.dataset.theme = next;
      try {
        localStorage.setItem("shenron-docs-theme", next);
      } catch (e) {}
    });
  }

  // 2. Mobile drawer toggle
  var menuBtn = document.getElementById("mobile-menu-toggle");
  var sidebar = document.getElementById("docs-sidebar");
  if (menuBtn && sidebar) {
    menuBtn.addEventListener("click", function () {
      var open = sidebar.classList.toggle("is-open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  // 3. Copy code buttons
  var pres = document.querySelectorAll(".content pre");
  pres.forEach(function (pre) {
    var code = pre.querySelector("code");
    if (!code) return;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "copy-btn";
    btn.textContent = copyLabel;
    btn.addEventListener("click", function () {
      var text = code.textContent || "";
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          btn.textContent = copiedLabel;
          btn.classList.add("copied");
          setTimeout(function () {
            btn.textContent = copyLabel;
            btn.classList.remove("copied");
          }, 1600);
        });
      }
    });
    pre.appendChild(btn);
  });

  // 4. Full-text search modal (Ctrl+K / Cmd+K / '/')
  var dialog = document.getElementById("search-modal");
  var openBtn = document.getElementById("search-open");
  var closeBtn = document.getElementById("search-close");
  var input = document.getElementById("search-input");
  var list = document.getElementById("search-results");
  var indexCache = null;
  var activeIdx = 0;

  function loadIndex() {
    if (indexCache) return Promise.resolve(indexCache);
    return fetch("/assets/search-index." + locale + ".json")
      .then(function (r) { return r.json(); })
      .then(function (data) {
        indexCache = Array.isArray(data) ? data : [];
        return indexCache;
      })
      .catch(function () {
        indexCache = [];
        return [];
      });
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderResults(query) {
    if (!list) return;
    var q = (query || "").trim().toLowerCase();
    var items = indexCache || [];
    var scored = [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!q) {
        scored.push({ item: item, score: 1 });
        continue;
      }
      var title = (item.title || "").toLowerCase();
      var desc = (item.description || "").toLowerCase();
      var sec = (item.section || "").toLowerCase();
      var body = (item.text || "").toLowerCase();
      var score = 0;
      if (title.indexOf(q) !== -1) score += 10;
      if (desc.indexOf(q) !== -1) score += 5;
      if (sec.indexOf(q) !== -1) score += 3;
      if (body.indexOf(q) !== -1) score += 2;
      if (score > 0) scored.push({ item: item, score: score });
    }
    scored.sort(function (a, b) { return b.score - a.score; });
    var top = scored.slice(0, 12);
    activeIdx = 0;
    if (top.length === 0) {
      list.innerHTML = '<li class="search-empty">' + escapeHtml(noResultsLabel) + "</li>";
      return;
    }
    list.innerHTML = top
      .map(function (entry, idx) {
        var it = entry.item;
        return (
          '<li><a class="search-item' +
          (idx === 0 ? " is-active" : "") +
          '" href="' +
          escapeHtml(it.href) +
          '"><span class="search-item-meta">' +
          escapeHtml(it.section) +
          '</span><span class="search-item-title">' +
          escapeHtml(it.title) +
          '</span><span class="search-item-desc">' +
          escapeHtml(it.description) +
          "</span></a></li>"
        );
      })
      .join("");
  }

  function openSearch() {
    if (!dialog) return;
    dialog.hidden = false;
    loadIndex().then(function () {
      renderResults(input ? input.value : "");
    });
    if (input) {
      input.focus();
      input.select();
    }
  }

  function closeSearch() {
    if (!dialog) return;
    dialog.hidden = true;
  }

  function moveActive(delta) {
    if (!list) return;
    var links = list.querySelectorAll("a.search-item");
    if (!links.length) return;
    if (links[activeIdx]) links[activeIdx].classList.remove("is-active");
    activeIdx = (activeIdx + delta + links.length) % links.length;
    links[activeIdx].classList.add("is-active");
    links[activeIdx].scrollIntoView({ block: "nearest" });
  }

  if (openBtn) openBtn.addEventListener("click", openSearch);
  if (closeBtn) closeBtn.addEventListener("click", closeSearch);
  if (dialog) {
    dialog.addEventListener("click", function (ev) {
      if (ev.target === dialog) closeSearch();
    });
  }
  if (input) {
    input.addEventListener("input", function () {
      renderResults(input.value);
    });
    input.addEventListener("keydown", function (ev) {
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        moveActive(1);
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        moveActive(-1);
      } else if (ev.key === "Enter") {
        var active = list && list.querySelector("a.search-item.is-active");
        if (active) {
          ev.preventDefault();
          window.location.href = active.getAttribute("href");
        }
      } else if (ev.key === "Escape") {
        closeSearch();
      }
    });
  }

  document.addEventListener("keydown", function (ev) {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "k") {
      ev.preventDefault();
      if (dialog && !dialog.hidden) closeSearch();
      else openSearch();
    } else if (
      ev.key === "/" &&
      dialog &&
      dialog.hidden &&
      document.activeElement &&
      document.activeElement.tagName !== "INPUT" &&
      document.activeElement.tagName !== "TEXTAREA"
    ) {
      ev.preventDefault();
      openSearch();
    } else if (ev.key === "Escape" && dialog && !dialog.hidden) {
      closeSearch();
    }
  });
})();
`;
