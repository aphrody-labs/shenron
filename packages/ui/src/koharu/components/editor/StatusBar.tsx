"use client";

import { useTranslations } from "use-intl";

import { usePage } from "../../lib/queries";
import { useKoharuStore } from "../../lib/store";
import { Slider } from "../../../components/slider";

interface StatusBarProps {
  onZoomChange: (zoom: number) => void;
}

export function StatusBar({ onZoomChange }: StatusBarProps) {
  const t = useTranslations("koharu");
  const page = usePage().data;
  const camera = useKoharuStore((state) => state.camera);
  const zoom = Math.round(camera.zoom * 100);

  return (
    <footer className="flex min-h-11 min-w-0 shrink-0 items-center gap-3 border-t border-border/80 bg-[var(--surface-toolbar)] px-2.5 text-[10px] text-muted-foreground lg:h-7 lg:min-h-7">
      <div className="flex w-36 shrink-0 items-center gap-2">
        <Slider
          aria-label={t("status.zoom")}
          min={10}
          max={800}
          step={5}
          value={Math.min(800, Math.max(10, zoom))}
          className="min-h-11 w-24 shrink-0 lg:min-h-0 [&_[data-slot=slider-thumb]]:size-5 lg:[&_[data-slot=slider-thumb]]:size-2"
          onValueChange={(value) => onZoomChange(value / 100)}
        />
        <span className="w-9 shrink-0 text-right text-foreground tabular-nums">{zoom}%</span>
      </div>
      <div className="flex-1" />
      {page && (
        <span className="min-w-0 truncate tabular-nums">
          {t("status.pageSize", { width: page.size.width, height: page.size.height })}
        </span>
      )}
    </footer>
  );
}
