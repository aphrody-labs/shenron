import type { ReactNode } from "react";

export function MobileNavFrame({ children, label }: { children: ReactNode; label: string }) {
  return (
    <nav
      aria-label={label}
      data-shell-mobile-nav
      className="barre-nav fixed inset-x-0 bottom-0 z-50 border-t border-[color-mix(in_srgb,var(--color-dbz-orange)_28%,var(--border))] bg-[var(--card)] text-[var(--card-foreground)] shadow-[0_-8px_28px_rgba(0,0,0,0.45)] lg:hidden"
    >
      {children}
      <div className="h-[env(safe-area-inset-bottom)]" />
    </nav>
  );
}
