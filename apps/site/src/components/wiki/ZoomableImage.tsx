"use client";
/* oxlint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/no-noninteractive-element-to-interactive-role, jsx-a11y/prefer-tag-over-role -- img trigger exposes accessible button semantics for markdown images */

import { useState, type ImgHTMLAttributes } from "react";
import { Lightbox } from "@astryxdesign/core/Lightbox";
import { useTranslations } from "next-intl";

/**
 * Clickable wiki markdown image opening an Astryx Lightbox with zoom/pan/focus restoration.
 * Rendered in place of <img> by WikiMarkdown (src is already resolved).
 */
export function ZoomableImage({
  src,
  alt,
  className,
  ...rest
}: ImgHTMLAttributes<HTMLImageElement>) {
  const t = useTranslations("wikiUi.zoomableImage");
  const [open, setOpen] = useState(false);

  const label = typeof alt === "string" && alt ? alt : t("enlarged");
  const resolvedSrc = typeof src === "string" ? src : "";

  return (
    <>
      <img
        {...rest}
        src={src}
        decoding="async"
        alt={alt ?? ""}
        loading="lazy"
        role="button"
        tabIndex={0}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpen(true);
          }
        }}
        className={`wiki-zoomable${className ? ` ${className}` : ""}`}
      />
      <Lightbox
        isOpen={open}
        onOpenChange={setOpen}
        media={{
          type: "image",
          src: resolvedSrc,
          alt: label,
          caption: typeof alt === "string" && alt ? alt : undefined,
        }}
        hasZoom
      />
    </>
  );
}
