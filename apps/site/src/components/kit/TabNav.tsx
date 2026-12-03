import Link from "next/link";
import { TabNav as PortableTabNav } from "@aphrody/shenron-ui/navigation/TabNav";
import type { ComponentProps } from "react";
import { TNumber } from "@/components/T";

const formatNumber = (value: number) => <TNumber value={value} />;

export function TabNav(
  props: Omit<ComponentProps<typeof PortableTabNav>, "linkComponent" | "formatNumber">,
) {
  return <PortableTabNav {...props} linkComponent={Link} formatNumber={formatNumber} />;
}
