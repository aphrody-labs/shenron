"use client";

import { useState } from "react";
import { Check, Download, Link2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { assetUrl } from "@/lib/assets";
import type { TierlistTier } from "@/db/schema";

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6000);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

/**
 * Boutons d'export PNG (rendu Canvas haute résolution prêt pour Discord/X)
 * et de copie du lien de partage d'une tierlist.
 */
export function TierlistExportButton({
  title,
  author,
  tiers,
}: {
  title: string;
  author: string | null;
  tiers: TierlistTier[];
}) {
  const t = useTranslations("tierlists.export");
  const [exporting, setExporting] = useState(false);
  const [copied, setCopied] = useState(false);

  async function copyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API indisponible : on ignore silencieusement.
    }
  }

  async function downloadPng() {
    if (exporting) return;
    setExporting(true);
    try {
      const width = 1200;
      const padding = 32;
      const headerHeight = 96;
      const footerHeight = 46;
      const labelWidth = 104;
      const cardSize = 84;
      const cardGap = 8;
      const rowPad = 10;
      const rowGap = 10;
      const contentWidth = width - padding * 2 - labelWidth - rowPad * 2;
      const cardsPerRow = Math.max(1, Math.floor((contentWidth + cardGap) / (cardSize + cardGap)));

      const rowHeights = tiers.map((tier) => {
        const rows = Math.max(1, Math.ceil(tier.items.length / cardsPerRow));
        return Math.max(cardSize + rowPad * 2, rows * cardSize + (rows - 1) * cardGap + rowPad * 2);
      });

      const totalHeight =
        headerHeight +
        rowHeights.reduce((sum, h) => sum + h, 0) +
        Math.max(0, tiers.length - 1) * rowGap +
        footerHeight +
        padding;

      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = width * scale;
      canvas.height = totalHeight * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(scale, scale);

      // Fond Dragon Ball FR sombre
      const bg = ctx.createLinearGradient(0, 0, width, totalHeight);
      bg.addColorStop(0, "#14110e");
      bg.addColorStop(1, "#0b0b0f");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, totalHeight);

      // En-tête
      ctx.fillStyle = "#f38418";
      ctx.font = "700 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("DRAGONBALLFR.COM · TIERLIST", padding, 36);

      ctx.fillStyle = "#ffffff";
      ctx.font = "800 28px system-ui, -apple-system, sans-serif";
      ctx.fillText(title.slice(0, 56), padding, 68);

      if (author) {
        ctx.fillStyle = "rgba(255,255,255,0.6)";
        ctx.font = "600 14px system-ui, -apple-system, sans-serif";
        const by = `par ${author}`;
        const m = ctx.measureText(by);
        ctx.fillText(by, width - padding - m.width, 66);
      }

      // Précharger les images en parallèle (avec repli monogramme si CORS/404)
      const allItems = tiers.flatMap((tier) => tier.items);
      const uniqueUrls = [
        ...new Set(allItems.map((i) => (i.image ? assetUrl(i.image) : "")).filter(Boolean)),
      ];
      const loaded = await Promise.all(
        uniqueUrls.map(async (u) => [u, await loadImage(u)] as const),
      );
      const imgMap = new Map(loaded);

      let y = headerHeight;
      tiers.forEach((tier, tierIdx) => {
        const h = rowHeights[tierIdx];
        // Cadre de la ligne
        ctx.fillStyle = "rgba(255,255,255,0.04)";
        ctx.fillRect(padding, y, width - padding * 2, h);
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.lineWidth = 1;
        ctx.strokeRect(padding, y, width - padding * 2, h);

        // Pastille de tier colorée
        ctx.fillStyle = tier.color || "#ff9800";
        ctx.fillRect(padding, y, labelWidth, h);
        ctx.fillStyle = "rgba(0,0,0,0.88)";
        ctx.font = "900 26px system-ui, -apple-system, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tier.label.slice(0, 8), padding + labelWidth / 2, y + h / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";

        // Cartes
        tier.items.forEach((item, idx) => {
          const col = idx % cardsPerRow;
          const row = Math.floor(idx / cardsPerRow);
          const x = padding + labelWidth + rowPad + col * (cardSize + cardGap);
          const cy = y + rowPad + row * (cardSize + cardGap);

          ctx.fillStyle = "#1c1917";
          ctx.fillRect(x, cy, cardSize, cardSize);

          const url = item.image ? assetUrl(item.image) : "";
          const img = url ? imgMap.get(url) : null;
          if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
            // Cover crop centré sur le haut (visage)
            const ratio = Math.max(cardSize / img.naturalWidth, cardSize / img.naturalHeight);
            const dw = img.naturalWidth * ratio;
            const dh = img.naturalHeight * ratio;
            const dx = x + (cardSize - dw) / 2;
            const dy = cy;
            ctx.save();
            ctx.beginPath();
            ctx.rect(x, cy, cardSize, cardSize);
            ctx.clip();
            ctx.drawImage(img, dx, dy, dw, dh);
            ctx.restore();
          } else {
            ctx.fillStyle = "rgba(243,132,24,0.18)";
            ctx.fillRect(x, cy, cardSize, cardSize);
            ctx.fillStyle = "#f6b12d";
            ctx.font = "800 20px system-ui, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(
              item.label.slice(0, 2).toUpperCase(),
              x + cardSize / 2,
              cy + cardSize / 2 - 8,
            );
            ctx.fillStyle = "rgba(255,255,255,0.85)";
            ctx.font = "600 10px system-ui, sans-serif";
            ctx.fillText(item.label.slice(0, 12), x + cardSize / 2, cy + cardSize - 14);
            ctx.textAlign = "left";
            ctx.textBaseline = "alphabetic";
          }

          ctx.strokeStyle = "rgba(255,255,255,0.16)";
          ctx.strokeRect(x, cy, cardSize, cardSize);
        });

        y += h + rowGap;
      });

      // Pied de page
      ctx.fillStyle = "rgba(255,255,255,0.42)";
      ctx.font = "600 12px system-ui, -apple-system, sans-serif";
      ctx.fillText("Créée sur dragonballfr.com/tierlists", padding, totalHeight - 18);

      const link = document.createElement("a");
      const safeName = title
        .toLowerCase()
        .replace(/[^a-z0-9]+/gi, "-")
        .replace(/^-|-$/g, "")
        .slice(0, 48);
      link.download = `${safeName || "tierlist-dbfr"}.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={downloadPng}
        disabled={exporting}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-dbz-amber/40 bg-dbz-amber/10 px-4 py-2 text-sm font-bold text-dbz-amber transition-colors hover:bg-dbz-amber/20 disabled:opacity-50"
      >
        <Download size={16} aria-hidden />
        <span>{exporting ? t("exporting") : t("downloadPng")}</span>
      </button>
      <button
        type="button"
        onClick={copyShareLink}
        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2 text-sm font-semibold text-white/80 transition-colors hover:border-white/40 hover:text-white"
      >
        {copied ? (
          <Check size={16} className="text-emerald-400" aria-hidden />
        ) : (
          <Link2 size={16} aria-hidden />
        )}
        <span>{copied ? t("copied") : t("copyLink")}</span>
      </button>
    </div>
  );
}
