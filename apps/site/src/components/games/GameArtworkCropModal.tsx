// SPDX-License-Identifier: Apache-2.0
"use client";

import { useState, type ChangeEvent } from "react";

export interface ArtworkCropConfig {
  x: number; // 0..100
  y: number; // 0..100
  zoom: number; // 100..220
  customUrl?: string;
}

export function GameArtworkCropModal({
  unitName,
  defaultImageUrl,
  initialCrop,
  onSave,
  onReset,
  onClose,
}: {
  unitName: string;
  defaultImageUrl?: string;
  initialCrop?: ArtworkCropConfig;
  onSave: (crop: ArtworkCropConfig) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [x, setX] = useState<number>(initialCrop?.x ?? 50);
  const [y, setY] = useState<number>(initialCrop?.y ?? 20);
  const [zoom, setZoom] = useState<number>(initialCrop?.zoom ?? 112);
  const [customUrl, setCustomUrl] = useState<string>(initialCrop?.customUrl ?? "");
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const previewUrl = customUrl.trim() || defaultImageUrl || "";

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadErr(null);
    if (!file.type.startsWith("image/")) {
      setUploadErr("Choisis un fichier image (PNG, JPG, WebP).");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Resize cleanly to max 560px so it stays lightweight inside user_preferences
        const maxSide = 560;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, w, h);
        const compressed = canvas.toDataURL("image/webp", 0.82);
        setCustomUrl(compressed);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Recadrer l'illustration de ${unitName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg space-y-4 rounded-3xl border border-amber-400/40 bg-dbz-card p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              Recadrage &amp; Illustration en fondu
            </p>
            <h3 className="truncate text-base font-extrabold text-white">{unitName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-10 min-w-10 rounded-xl border border-white/15 text-xs font-bold text-zinc-300 hover:border-white/40"
          >
            ✕
          </button>
        </div>

        {/* Aperçu en direct du bloc avec fondu */}
        <div className="relative h-36 w-full overflow-hidden rounded-2xl border border-white/15 bg-black/70">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={unitName}
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
              style={{
                objectPosition: `${x}% ${y}%`,
                transform: `scale(${zoom / 100})`,
                transformOrigin: `${x}% ${y}%`,
              }}
            />
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-zinc-500">
              Aucune illustration — importe ou colle une URL ci-dessous
            </div>
          )}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(100deg, rgba(10,12,20,0.92) 32%, rgba(10,12,20,0.45) 68%, rgba(10,12,20,0.18) 100%)",
            }}
          />
          <div className="absolute inset-y-0 left-4 flex flex-col justify-center">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-300">
              Aperçu du bloc
            </span>
            <p className="text-base font-extrabold text-white drop-shadow">{unitName}</p>
          </div>
        </div>

        {/* Sliders Position X / Y / Zoom */}
        <div className="space-y-3 rounded-2xl border border-white/10 bg-black/35 p-3.5 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>Position horizontale (X)</span>
              <span className="font-mono font-bold text-amber-300">{x}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={x}
              onChange={(e) => setX(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>Position verticale (Y)</span>
              <span className="font-mono font-bold text-amber-300">{y}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={y}
              onChange={(e) => setY(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>Zoom</span>
              <span className="font-mono font-bold text-amber-300">{zoom}%</span>
            </div>
            <input
              type="range"
              min={100}
              max={220}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        {/* URL personnalisée ou upload d'artwork */}
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-zinc-300">
            Remplacer l&apos;illustration (URL ou fichier image)
          </label>
          <input
            type="url"
            value={customUrl.startsWith("data:") ? "" : customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://… (laisser vide pour garder l'artwork officiel)"
            className="min-h-11 w-full rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white"
          />
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25">
            <span>📁 Importer une image (rognage auto)</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>
          {uploadErr && <p className="text-xs text-rose-300">{uploadErr}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="min-h-11 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-zinc-300 hover:border-rose-400 hover:text-rose-200"
          >
            Réinitialiser
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-zinc-300"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({
                  x,
                  y,
                  zoom,
                  customUrl: customUrl.trim() || undefined,
                });
                onClose();
              }}
              className="min-h-11 rounded-xl bg-dbz-orange px-4 text-xs font-extrabold text-black hover:bg-amber-400"
            >
              ✓ Appliquer le recadrage
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
