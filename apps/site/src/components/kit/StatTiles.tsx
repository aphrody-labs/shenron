import Link from "next/link";
import { StatTiles as PortableStatTiles } from "@aphrody/shenron-ui/public/StatTiles";
import type { ComponentProps } from "react";
import { TNumber } from "@/components/T";

const formatNumber = (value: number) => <TNumber value={value} />;

export function StatTiles(
  props: Omit<ComponentProps<typeof PortableStatTiles>, "linkComponent" | "formatNumber">,
) {
  return <PortableStatTiles {...props} linkComponent={Link} formatNumber={formatNumber} />;
}
