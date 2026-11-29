"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import type { AwesomeLocale } from "@/lib/investigations/awesome-ai-oss";
import { AwesomeAiOssSubmitDialog } from "./awesome-ai-oss-submit-dialog";

export function AwesomeAiOssSubmitEntry({
  signedIn,
  signInHref,
  locale,
}: {
  signedIn: boolean;
  signInHref: string;
  locale: AwesomeLocale;
}) {
  const t = useTranslations("investigationsAwesomeAiOss");
  const [open, setOpen] = useState(false);

  if (!signedIn) {
    return (
      <Button asChild>
        <a href={signInHref}>{t("signInCta")}</a>
      </Button>
    );
  }

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)}>
        {t("submitProject")}
      </Button>
      <AwesomeAiOssSubmitDialog
        open={open}
        onOpenChange={setOpen}
        locale={locale}
        copy={{
          title: t("submitTitle"),
          help: t("submitHelp"),
          fieldName: t("fieldName"),
          fieldRepo: t("fieldRepo"),
          fieldCategory: t("fieldCategory"),
          fieldBlurb: t("fieldBlurb"),
          fieldBlurbHint: t("fieldBlurbHint"),
          fieldNote: t("fieldNote"),
          submitForReview: t("submitForReview"),
          cancel: t("cancel"),
          submitSuccess: t("submitSuccess"),
        }}
      />
    </>
  );
}
