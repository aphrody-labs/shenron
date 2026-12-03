"use client";

import { Switch as SwitchPrimitive } from "@base-ui/react/switch";

import { cn } from "../lib/utils";
import { usePlanche, type SurfaceVariant } from "./surface";

/**
 * base-ui expose `data-checked` / `data-unchecked` sur la Root ET le Thumb
 * (cf. `switch/stateAttributesMapping.js`) — pas de `data-state="checked"`
 * façon radix. Le Thumb est rendu par `Switch` (il est aussi exporté seul pour
 * les compositions sur mesure via `SwitchPrimitive.Root`).
 *
 * `planche` (own prop or enclosing `SurfaceScope`) paints the track and the thumb on the
 * semantic tokens: `muted` / `input` off, `primary` / `primary-foreground` on.
 */
function Switch({
  className,
  thumbClassName,
  variant,
  ...props
}: Omit<SwitchPrimitive.Root.Props, "key"> & {
  thumbClassName?: string;
  variant?: SurfaceVariant;
}) {
  const planche = usePlanche(variant);
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        // `cible-44`: the visual stays 36 x 20 px (the switch remains compact
        // in a settings row) while the touch target expands to 44 px via an
        // out-of-flow pseudo-element to satisfy WCAG 2.5.8 (minimum 24 px).
        "cible-44 peer inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-all outline-hidden cursor-pointer",
        planche
          ? [
              "border border-input bg-muted",
              "data-[checked]:border-primary data-[checked]:bg-primary",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
            ]
          : [
              "border-2 border-black/80 bg-black/60",
              "data-[unchecked]:bg-black/80",
              "data-[checked]:bg-gradient-to-r data-[checked]:from-dbz-orange data-[checked]:to-amber-500",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dbz-orange",
            ],
        "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        "aria-invalid:border-destructive",
        className,
      )}
      {...props}
    >
      <SwitchThumb planche={planche} className={thumbClassName} />
    </SwitchPrimitive.Root>
  );
}

function SwitchThumb({
  className,
  planche = false,
  ...props
}: Omit<SwitchPrimitive.Thumb.Props, "key"> & { planche?: boolean }) {
  return (
    <SwitchPrimitive.Thumb
      data-slot="switch-thumb"
      className={cn(
        "pointer-events-none block rounded-full transition-transform",
        planche
          ? "size-4.5 bg-input data-[unchecked]:translate-x-0 data-[checked]:translate-x-5 data-[checked]:bg-primary-foreground"
          : "size-4.5 border border-black/80 bg-white data-[unchecked]:translate-x-0 data-[checked]:translate-x-5 data-[checked]:bg-yellow-100",
        className,
      )}
      {...props}
    />
  );
}

export { Switch, SwitchThumb };
