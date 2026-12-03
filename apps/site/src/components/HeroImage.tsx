"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";

/**
 * Hero cover whose alt text is a catalogue key. A cached page cannot translate a
 * string prop on the server, so the image is the client leaf that reads the key.
 */
export function HeroImage({
  src,
  altKey,
  className,
}: {
  src: string;
  /** Dotted catalogue key of the alt text, e.g. `wiki.staff.heroAlt`. */
  altKey: string;
  className: string;
}) {
  const t = useTranslations();
  return <Image src={src} alt={t(altKey)} fill priority sizes="100vw" className={className} />;
}
