import type * as React from "react";

import { cn } from "../lib/utils";

function Card({
  className,
  variant = "toriyama",
  ...props
}: React.ComponentProps<"div"> & {
  variant?: "toriyama" | "capsule" | "scouter" | "saiyan";
}) {
  const variants = {
    toriyama: "border-2 border-black bg-dbz-surface text-gray-100",
    capsule: "border-2 border-dbz-blue-light/60 bg-dbz-surface-capsule text-white rounded-2xl",
    scouter: "border-2 border-green-500/80 bg-dbz-surface-scouter text-green-300 font-mono",
    saiyan: "border-2 border-amber-500/80 bg-dbz-surface-saiyan text-amber-100",
  };

  return (
    <div
      data-slot="card"
      className={cn(
        "relative flex flex-col gap-6 rounded-xl p-6 transition-all",
        variants[variant],
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-6 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-6",
        className,
      )}
      {...props}
    />
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("leading-none font-semibold", className)}
      {...props}
    />
  );
}

function CardDescription({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}

/** Action aligned to the right in the header (end column of the grid). */
function CardAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn("col-start-2 row-span-2 row-start-1 self-start justify-self-end", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-6", className)} {...props} />;
}

function CardFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-6 [.border-t]:pt-6", className)}
      {...props}
    />
  );
}

export { Card, CardAction, CardContent, CardDescription, CardFooter, CardHeader, CardTitle };
