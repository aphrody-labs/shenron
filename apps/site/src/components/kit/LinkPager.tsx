import Link from "next/link";
import { T } from "@/components/T";
import { LinkPager as PortableLinkPager } from "@aphrody/shenron-ui/navigation/LinkPager";
import type { ComponentProps } from "react";

/** Default landmark name; module level so the default prop keeps one reference. */
const NAV_LABEL = <T k="pagination.nav" />;

/** Next.js links and site translations for the portable link pager. */
export function LinkPager({
  ariaLabel = NAV_LABEL,
  ...props
}: Omit<
  ComponentProps<typeof PortableLinkPager>,
  "linkComponent" | "previousLabel" | "nextLabel" | "positionLabel"
>) {
  return (
    <PortableLinkPager
      {...props}
      ariaLabel={ariaLabel}
      linkComponent={Link}
      previousLabel={<T k="common.previous" />}
      nextLabel={<T k="common.next" />}
      positionLabel={<T k="kit.pager.position" values={{ page: props.page, pages: props.pages }} />}
    />
  );
}
