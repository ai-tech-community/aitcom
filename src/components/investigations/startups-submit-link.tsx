"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export function StartupsSubmitLink() {
  const t = useTranslations("redesign.hubExtras.startups");
  return (
    <Button asChild>
      <Link href="/startups/submit">{t("submit")}</Link>
    </Button>
  );
}
