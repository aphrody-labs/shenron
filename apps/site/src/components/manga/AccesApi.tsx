"use client";

import { ApiAccess } from "@aphrody/shenron-ui/client";

export type AccesApiProps = {
  chemin: string;
  legende: string;
  variantes?: Array<{ label: string; chemin: string }>;
  className?: string;
};

/** The portable API-access card pointed at the manga API (labels come from `kit.apiAccess`). */
export function AccesApi({ chemin, legende, variantes, className }: AccesApiProps) {
  return (
    <ApiAccess
      path={chemin}
      description={legende}
      variants={variantes?.map(({ label, chemin: path }) => ({ label, path }))}
      entryPath="/api/manga"
      className={className}
    />
  );
}
