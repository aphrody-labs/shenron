// SPDX-License-Identifier: Apache-2.0
"use client";

import { useTranslations } from "next-intl";
import { useRef, useState, type ChangeEvent, type PointerEvent } from "react";

export interface ArtworkCropConfig {
  x: number; // 0..100
  y: number; // 0..100
  zoom: number; // 100..240
  customUrl?: string;
  /** Independent Tag Switch second artwork crop */
  x2?: number;
  y2?: number;
  zoom2?: number;
  customUrl2?: string;
  /** Swap left & right artworks on Tag Switch cards */
  swapped?: boolean;
}

export function GameArtworkCropModal({
  unitName,
  defaultImageUrl,
  tagImageUrl,
  isTagSwitch,
  initialCrop,
  onSave,
  onReset,
  onClose,
}: {
  unitName: string;
  defaultImageUrl?: string;
  tagImageUrl?: string;
  isTagSwitch?: boolean;
  initialCrop?: ArtworkCropConfig;
  onSave: (crop: ArtworkCropConfig) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const tUi = useTranslations("uiInline");
  const hasDualArt =
    Boolean(isTagSwitch && tagImageUrl) || Boolean(tagImageUrl) || Boolean(initialCrop?.customUrl2);

  // Artwork #1 (primary)
  const [x1, setX1] = useState<number>(initialCrop?.x ?? (hasDualArt ? 32 : 50));
  const [y1, setY1] = useState<number>(initialCrop?.y ?? 16);
  const [zoom1, setZoom1] = useState<number>(initialCrop?.zoom ?? 110);
  const [customUrl1, setCustomUrl1] = useState<string>(initialCrop?.customUrl ?? "");

  // Artwork #2 (Tag Switch / secondary)
  const [x2, setX2] = useState<number>(initialCrop?.x2 ?? 68);
  const [y2, setY2] = useState<number>(initialCrop?.y2 ?? 16);
  const [zoom2, setZoom2] = useState<number>(initialCrop?.zoom2 ?? 110);
  const [customUrl2, setCustomUrl2] = useState<string>(initialCrop?.customUrl2 ?? "");

  // Swap left <-> right on Tag Switch
  const [swapped, setSwapped] = useState<boolean>(Boolean(initialCrop?.swapped));
  // Active editing slot: 1 = Artwork #1, 2 = Artwork #2
  const [activeArt, setActiveArt] = useState<1 | 2>(1);
  const [uploadErr, setUploadErr] = useState<string | null>(null);

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );

  const url1 = customUrl1.trim() || defaultImageUrl || "";
  const url2 = customUrl2.trim() || tagImageUrl || "";

  // Current active artwork getters/setters
  const curX = activeArt === 1 ? x1 : x2;
  const curY = activeArt === 1 ? y1 : y2;
  const curZoom = activeArt === 1 ? zoom1 : zoom2;
  const curCustomUrl = activeArt === 1 ? customUrl1 : customUrl2;
  const setCurX = (v: number) => (activeArt === 1 ? setX1(v) : setX2(v));
  const setCurY = (v: number) => (activeArt === 1 ? setY1(v) : setY2(v));
  const setCurZoom = (v: number) => (activeArt === 1 ? setZoom1(v) : setZoom2(v));
  const setCurCustomUrl = (v: string) => (activeArt === 1 ? setCustomUrl1(v) : setCustomUrl2(v));

  // Resolved left/right display slots for Tag Switch preview
  const leftSrc = swapped ? url2 : url1;
  const rightSrc = swapped ? url1 : url2;
  const leftX = swapped ? x2 : x1;
  const leftY = swapped ? y2 : y1;
  const leftZoom = swapped ? zoom2 : zoom1;
  const rightX = swapped ? x1 : x2;
  const rightY = swapped ? y1 : y2;
  const rightZoom = swapped ? zoom1 : zoom2;

  const handlePointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = { startX: e.clientX, startY: e.clientY, origX: curX, origY: curY };
  };

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextX = Math.max(0, Math.min(100, Math.round(dragRef.current.origX - dx * 0.45)));
    const nextY = Math.max(0, Math.min(100, Math.round(dragRef.current.origY - dy * 0.45)));
    setCurX(nextX);
    setCurY(nextY);
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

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
        setCurCustomUrl(compressed);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tUi("recadrer_l_illustration_de_1s6vc5q", { p0: unitName })}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full max-w-lg overflow-y-auto space-y-3.5 rounded-3xl border border-amber-400/40 bg-zinc-950 p-4 sm:p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-300">
              {hasDualArt
                ? tUi("recadrage_tag_switch_2_art_3hzzgr0")
                : tUi("recadrage_illustration_en__2qzur72")}
            </p>
            <h3 className="truncate text-base font-extrabold text-white">{unitName}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-9 min-w-9 rounded-xl border border-white/15 text-xs font-bold text-zinc-300 hover:border-white/40 cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Tag Switch Controls: Select Artwork #1 / #2 + Swap Button */}
        {hasDualArt && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-400/30 bg-sky-950/20 p-2.5">
            <div className="inline-flex rounded-xl border border-white/15 bg-black/60 p-0.5 text-xs font-extrabold">
              <button
                type="button"
                onClick={() => setActiveArt(1)}
                className={`rounded-lg px-3 py-1.5 cursor-pointer transition-colors ${
                  activeArt === 1 ? "bg-amber-400 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {tUi("artwork_1_cn2lue5")}
                {swapped ? tUi("droite_288j2aj") : tUi("gauche_3arvjc0")})
              </button>
              <button
                type="button"
                onClick={() => setActiveArt(2)}
                className={`rounded-lg px-3 py-1.5 cursor-pointer transition-colors ${
                  activeArt === 2 ? "bg-sky-400 text-zinc-950" : "text-zinc-300 hover:text-white"
                }`}
              >
                {tUi("artwork_2_9tcyak6")}
                {swapped ? tUi("gauche_3arvjc0") : tUi("droite_288j2aj")})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setSwapped((s) => !s)}
              className={`min-h-9 rounded-xl border px-3 text-xs font-black transition-all cursor-pointer ${
                swapped
                  ? "border-amber-400 bg-amber-400/20 text-amber-200"
                  : "border-sky-400/45 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25"
              }`}
            >
              {tUi("intervertir_les_2_2ilkgph")}
            </button>
          </div>
        )}

        {/* Live Interactive Preview (drag to reposition active artwork!) */}
        <div className="flex flex-col items-center gap-1.5">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className={`relative overflow-hidden rounded-2xl border border-amber-400/40 bg-black/70 select-none touch-none cursor-grab active:cursor-grabbing ${
              hasDualArt ? "h-48 w-48" : "h-40 w-full"
            }`}
          >
            {hasDualArt && leftSrc && rightSrc ? (
              <div className="game-art-layer" aria-hidden="true">
                <img
                  src={leftSrc}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="tag-split-left"
                  style={{
                    objectPosition: `${leftX}% ${leftY}%`,
                    transform: `scale(${leftZoom / 100})`,
                    transformOrigin: `${leftX}% ${leftY}%`,
                  }}
                />
                <img
                  src={rightSrc}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="tag-split-right"
                  style={{
                    objectPosition: `${rightX}% ${rightY}%`,
                    transform: `scale(${rightZoom / 100})`,
                    transformOrigin: `${rightX}% ${rightY}%`,
                  }}
                />
                <div className="tag-split-slash" />
                <div className="game-art-fade" />
              </div>
            ) : url1 ? (
              <>
                <img
                  src={url1}
                  alt={unitName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                  style={{
                    objectPosition: `${x1}% ${y1}%`,
                    transform: `scale(${zoom1 / 100})`,
                    transformOrigin: `${x1}% ${y1}%`,
                  }}
                />
                <div className="game-art-fade" />
              </>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-zinc-500">
                {tUi("aucune_illustration_import_bveoxop")}
              </div>
            )}

            <div className="pointer-events-none absolute bottom-2 inset-x-2 z-10 flex items-center justify-between">
              <span className="rounded bg-black/75 px-1.5 py-0.5 text-[9px] font-black text-amber-300">
                {hasDualArt
                  ? `Édition : Artwork ${activeArt} (${(activeArt === 1) !== swapped ? "Gauche" : "Droite"})`
                  : "Glisse pour déplacer"}
              </span>
            </div>
          </div>
          <span className="text-[10px] text-zinc-400">
            {tUi("astuce_glisse_directement__ib2b9mp")}
          </span>
        </div>

        {/* Sliders Position X / Y / Zoom for active artwork */}
        <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/45 p-3.5 text-xs">
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>
                {tUi("position_horizontale_x_my2kyc2")}
                {hasDualArt ? ` — Artwork ${activeArt}` : ""}
              </span>
              <span className="font-mono font-bold text-amber-300">{curX}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={curX}
              onChange={(e) => setCurX(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>
                {tUi("position_verticale_y_1v5636a")}
                {hasDualArt ? ` — Artwork ${activeArt}` : ""}
              </span>
              <span className="font-mono font-bold text-amber-300">{curY}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={curY}
              onChange={(e) => setCurY(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
          <label className="block space-y-1">
            <div className="flex justify-between text-zinc-300">
              <span>
                {tUi("zoom_30ojqxx")}
                {hasDualArt ? ` — Artwork ${activeArt}` : ""}
              </span>
              <span className="font-mono font-bold text-amber-300">{curZoom}%</span>
            </div>
            <input
              type="range"
              min={100}
              max={240}
              value={curZoom}
              onChange={(e) => setCurZoom(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </label>
        </div>

        {/* Custom URL or image upload for active artwork */}
        <div className="space-y-2">
          <label className="block text-[11px] font-bold text-zinc-300">
            {tUi("remplacer_32juooj")} {hasDualArt ? `l'Artwork ${activeArt}` : "l'illustration"}{" "}
            {tUi("url_ou_fichier_image_36gvx24")}
          </label>
          <input
            aria-label={tUi("https_laisser_vide_pour_ga_2me5s0f")}
            type="url"
            value={curCustomUrl.startsWith("data:") ? "" : curCustomUrl}
            onChange={(e) => setCurCustomUrl(e.target.value)}
            placeholder={tUi("https_laisser_vide_pour_ga_2me5s0f")}
            className="min-h-10 w-full rounded-xl border border-white/15 bg-black/50 px-3 text-xs text-white"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex min-h-9 cursor-pointer items-center gap-2 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25">
              <span>{tUi("importer_une_image_1gxr6ll")}</span>
              <input type="file" accept="image/*" onChange={handleFileUpload} className="sr-only" />
            </label>
            {curCustomUrl && (
              <button
                type="button"
                onClick={() => setCurCustomUrl("")}
                className="min-h-9 rounded-xl border border-rose-400/35 bg-rose-500/10 px-3 text-xs font-bold text-rose-200 cursor-pointer"
              >
                {tUi("retirer_image_perso_12z1rvj")}
              </button>
            )}
          </div>
          {uploadErr && <p className="text-xs text-rose-300">{uploadErr}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              onReset();
              onClose();
            }}
            className="min-h-10 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-zinc-300 hover:border-rose-400 hover:text-rose-200 cursor-pointer"
          >
            {tUi("reinitialiser_3cmmgda")}
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-10 rounded-xl border border-white/15 px-3.5 text-xs font-semibold text-zinc-300 cursor-pointer"
            >
              {tUi("annuler_3e4yvwb")}
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({
                  x: x1,
                  y: y1,
                  zoom: zoom1,
                  customUrl: customUrl1.trim() || undefined,
                  ...(hasDualArt
                    ? {
                        x2,
                        y2,
                        zoom2,
                        customUrl2: customUrl2.trim() || undefined,
                        swapped,
                      }
                    : {}),
                });
                onClose();
              }}
              className="min-h-10 rounded-xl bg-amber-400 px-4 text-xs font-extrabold text-zinc-950 hover:bg-amber-300 cursor-pointer"
            >
              {tUi("appliquer_le_recadrage_124ux8z")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
