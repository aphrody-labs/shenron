"use client";

import type { ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { ShellTrail } from "@aphrody/shenron-ui/navigation/AppShell";

/** The visible breadcrumb trail, with its landmark label in the reader's language. */
export function BreadcrumbTrail(props: Omit<ComponentProps<typeof ShellTrail>, "label">) {
  const t = useTranslations("shell");
  return <ShellTrail {...props} label={t("breadcrumb")} />;
}
