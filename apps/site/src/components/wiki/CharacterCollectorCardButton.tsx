"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { assetUrl } from "@/lib/assets";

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
 * Exporte une carte Collector PNG 2× façon Carddass / Databook pour un
 * personnage du wiki, prête à être partagée sur Discord ou les réseaux.
 */
export function CharacterCollectorCardButton({
  name,
  nameJa,
  slug,
  race,
  canonStatus,
  affiliations,
  planet,
  ki,
  maxKi,
  image,
  techniques,
  battleWins,
  battleTotal,
  consensusTier,
  label = "Exporter la carte Collector PNG",
  exportingLabel = "Génération…",
}: {
  name: string;
  nameJa?: string | null;
  slug: string;
  race: string;
  canonStatus: string;
  affiliations: readonly string[];
  planet?: string | null;
  ki?: string | null;
  maxKi?: string | null;
  image?: string | null;
  techniques: readonly string[];
  battleWins?: number;
  battleTotal?: number;
  consensusTier?: string | null;
  label?: string;
  exportingLabel?: string;
}) {
  const [busy, setBusy] = useState(false);

  async function exportCard() {
    if (busy) return;
    setBusy(true);
    try {
      const W = 720;
      const H = 1040;
      const scale = 2;
      const canvas = document.createElement("canvas");
      canvas.width = W * scale;
      canvas.height = H * scale;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.scale(scale, scale);

      // Fond énergétique Dragon Ball
      const bg = ctx.createLinearGradient(0, 0, W, H);
      bg.addColorStop(0, "#1c130b");
      bg.addColorStop(0.5, "#111015");
      bg.addColorStop(1, "#0a0a0e");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Cadre doré Carddass
      ctx.strokeStyle = "#f38418";
      ctx.lineWidth = 4;
      ctx.strokeRect(18, 18, W - 36, H - 36);
      ctx.strokeStyle = "rgba(246,177,45,0.35)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(26, 26, W - 52, H - 52);

      // En-tête
      ctx.fillStyle = "#f6b12d";
      ctx.font = "700 13px system-ui, -apple-system, sans-serif";
      ctx.fillText("DRAGONBALLFR.COM · FICHE COLLECTOR", 46, 62);

      // Pastille Statut canonique en haut à droite
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      const canonW = ctx.measureText(canonStatus).width + 24;
      ctx.fillStyle = "rgba(243,132,24,0.22)";
      ctx.fillRect(W - 46 - canonW, 44, canonW, 26);
      ctx.strokeStyle = "rgba(243,132,24,0.65)";
      ctx.lineWidth = 1;
      ctx.strokeRect(W - 46 - canonW, 44, canonW, 26);
      ctx.fillStyle = "#ffd54f";
      ctx.fillText(canonStatus, W - 46 - canonW + 12, 61);

      // Cadre portrait
      const px = 46;
      const py = 84;
      const pw = W - 92;
      const ph = 460;
      ctx.fillStyle = "#0e0d12";
      ctx.fillRect(px, py, pw, ph);

      const loaded = image ? await loadImage(assetUrl(image)) : null;
      if (loaded && loaded.naturalWidth > 0 && loaded.naturalHeight > 0) {
        const ratio = Math.max(pw / loaded.naturalWidth, ph / loaded.naturalHeight);
        const dw = loaded.naturalWidth * ratio;
        const dh = loaded.naturalHeight * ratio;
        const dx = px + (pw - dw) / 2;
        const dy = py;
        ctx.save();
        ctx.beginPath();
        ctx.rect(px, py, pw, ph);
        ctx.clip();
        ctx.drawImage(loaded, dx, dy, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = "rgba(243,132,24,0.16)";
        ctx.fillRect(px, py, pw, ph);
        ctx.fillStyle = "#f6b12d";
        ctx.font = "900 120px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(name.slice(0, 2).toUpperCase(), px + pw / 2, py + ph / 2);
        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
      }

      // Dégradé bas du portrait
      const fade = ctx.createLinearGradient(0, py + ph - 140, 0, py + ph);
      fade.addColorStop(0, "rgba(17,16,21,0)");
      fade.addColorStop(1, "rgba(17,16,21,0.95)");
      ctx.fillStyle = fade;
      ctx.fillRect(px, py + ph - 140, pw, 140);

      ctx.strokeStyle = "rgba(255,255,255,0.18)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(px, py, pw, ph);

      // Pastille Race sur le portrait
      ctx.font = "700 13px system-ui, -apple-system, sans-serif";
      const raceW = ctx.measureText(race).width + 24;
      ctx.fillStyle = "rgba(0,0,0,0.72)";
      ctx.fillRect(px + 14, py + 14, raceW, 28);
      ctx.strokeStyle = "#f6b12d";
      ctx.strokeRect(px + 14, py + 14, raceW, 28);
      ctx.fillStyle = "#ffd54f";
      ctx.fillText(race, px + 26, py + 33);

      // Rang Consensus si disponible
      if (consensusTier) {
        const badgeText = `RANG ${consensusTier}`;
        const bw = ctx.measureText(badgeText).width + 24;
        ctx.fillStyle = "#ff5252";
        ctx.fillRect(px + pw - bw - 14, py + 14, bw, 28);
        ctx.fillStyle = "#000000";
        ctx.font = "900 13px system-ui, sans-serif";
        ctx.fillText(badgeText, px + pw - bw - 2, py + 33);
      }

      // Nom & Nom japonais
      ctx.fillStyle = "#ffffff";
      ctx.font = "900 40px system-ui, -apple-system, sans-serif";
      ctx.fillText(name.slice(0, 28), 46, 594);

      if (nameJa) {
        ctx.fillStyle = "#f38418";
        ctx.font = "700 20px system-ui, sans-serif";
        ctx.fillText(nameJa.slice(0, 32), 46, 626);
      }

      // Affiliations (jusqu'à 4 pastilles)
      let ax = 46;
      const ay = 648;
      ctx.font = "700 12px system-ui, -apple-system, sans-serif";
      for (const aff of affiliations.slice(0, 4)) {
        const tw = ctx.measureText(aff).width + 20;
        if (ax + tw > W - 46) break;
        ctx.fillStyle = "rgba(52,211,153,0.14)";
        ctx.fillRect(ax, ay, tw, 26);
        ctx.strokeStyle = "rgba(52,211,153,0.5)";
        ctx.strokeRect(ax, ay, tw, 26);
        ctx.fillStyle = "#a7f3d0";
        ctx.fillText(aff, ax + 10, ay + 17);
        ax += tw + 8;
      }

      // Grille d'attributs (4 cartes)
      const boxes: Array<[string, string]> = [
        ["PLANÈTE", planet || "Non établie"],
        ["KI / PUISSANCE", maxKi || ki || "Non établi"],
        [
          "PALMARÈS",
          battleTotal && battleTotal > 0 ? `${battleWins ?? 0}V / ${battleTotal} combats` : "—",
        ],
        ["RANG DBFR", consensusTier ? `Tier ${consensusTier}` : "À classer"],
      ];
      const boxW = (W - 92 - 16) / 2;
      const boxH = 74;
      boxes.forEach(([k, v], i) => {
        const col = i % 2;
        const row = Math.floor(i / 2);
        const bx = 46 + col * (boxW + 16);
        const by = 696 + row * (boxH + 12);
        ctx.fillStyle = "rgba(255,255,255,0.04)";
        ctx.fillRect(bx, by, boxW, boxH);
        ctx.strokeStyle = "rgba(255,255,255,0.12)";
        ctx.strokeRect(bx, by, boxW, boxH);
        ctx.fillStyle = "rgba(255,255,255,0.48)";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillText(k, bx + 16, by + 25);
        ctx.fillStyle = "#ffffff";
        ctx.font = "800 18px system-ui, sans-serif";
        ctx.fillText(v.slice(0, 24), bx + 16, by + 54);
      });

      // Techniques signatures
      if (techniques.length > 0) {
        ctx.fillStyle = "rgba(255,255,255,0.48)";
        ctx.font = "700 11px system-ui, sans-serif";
        ctx.fillText("TECHNIQUES RÉPERTORIÉES", 46, 892);
        ctx.fillStyle = "#ffd54f";
        ctx.font = "600 14px system-ui, sans-serif";
        ctx.fillText(techniques.slice(0, 4).join(" · ").slice(0, 74), 46, 918);
      }

      // Pied de page
      ctx.fillStyle = "rgba(255,255,255,0.4)";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText(`https://dragonballfr.com/wiki/characters/${slug}`, 46, H - 46);

      const link = document.createElement("a");
      link.download = `${slug}-dbfr-card.png`;
      link.href = canvas.toDataURL("image/png");
      link.click();
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={exportCard}
      disabled={busy}
      className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-dbz-amber/40 bg-dbz-amber/10 px-3.5 py-2 text-xs font-bold text-dbz-amber transition-colors hover:bg-dbz-amber/20 disabled:opacity-50"
    >
      <Download size={14} aria-hidden />
      <span>{busy ? exportingLabel : label}</span>
    </button>
  );
}
