import type { ReactNode } from "react";

export function FooterFrame({ children }: { children: ReactNode }) {
  return (
    <footer
      data-shell-footer
      className="relative mt-auto border-t border-[var(--border)] bg-[var(--card)] text-[var(--card-foreground)]"
    >
      {children}
    </footer>
  );
}
