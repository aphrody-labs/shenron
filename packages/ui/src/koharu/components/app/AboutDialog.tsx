"use client";

import { useTranslations } from "use-intl";

import {
  Dialog,
  DialogPopup,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/dialog";

const author = "Mayo Takanashi";

export function AboutDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("koharu");

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogPopup className="max-w-xs gap-4 p-5">
        <div className="flex items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10">
            <img src="/icon.png" alt="" width={30} height={30} />
          </div>
          <DialogHeader className="min-w-0 gap-1">
            <DialogTitle className="text-[15px]">{t("app.name")}</DialogTitle>
            <DialogDescription className="text-[11px]">{t("about.description")}</DialogDescription>
          </DialogHeader>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 border-t border-border/70 pt-3 text-[11px]">
          <dt className="text-muted-foreground">{t("about.author")}</dt>
          <dd className="text-right font-medium">{author}</dd>
        </dl>
      </DialogPopup>
    </Dialog>
  );
}
