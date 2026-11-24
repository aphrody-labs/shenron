import type { ReactNode } from "react";

export function FooterFrame({ children }: { children: ReactNode }) {
  return (
    <footer
      data-shell-footer
      className="relative mt-auto border-t border-[var(--border)] bg-[var(--card)] pb-[calc(4.75rem+env(safe-area-inset-bottom))] text-[var(--card-foreground)] lg:pb-0"
    >
      {children}
    </footer>
  );
}
