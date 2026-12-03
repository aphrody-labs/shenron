import Image from "next/image";
import { PageHero as PortablePageHero } from "@aphrody/shenron-ui/layout/PageHero";
import type { ComponentProps } from "react";
import { HeroImage } from "@/components/HeroImage";
import { canonicalFrameUrl } from "@/lib/episode-frame-banner";

export function PageHero({
  imageAltKey,
  ...props
}: Omit<ComponentProps<typeof PortablePageHero>, "renderImage"> & {
  /** Catalogue key of the image alt text: the translatable form of `imageAlt` for cached pages. */
  imageAltKey?: string;
}) {
  return (
    <PortablePageHero
      {...props}
      image={canonicalFrameUrl(props.image ?? null) ?? undefined}
      renderImage={({ src, alt, className }) =>
        imageAltKey ? (
          <HeroImage src={src} altKey={imageAltKey} className={className} />
        ) : (
          <Image src={src} alt={alt} fill priority sizes="100vw" className={className} />
        )
      }
    />
  );
}
