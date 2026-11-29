"use client";

import { useTranslations } from "next-intl";
import { CircleAlert } from "lucide-react";
import {
  SiteRecovery,
  useCommunityShellRoute,
  useSiteShell,
} from "@/components/site-chrome-gate";
import { usePathname } from "@/i18n/navigation";
import { ShellMain } from "@/components/page-main";
import { Footer } from "@/components/footer";
import { Button } from "@/components/ui/button";
import { PageNotice } from "@/components/ui/page-notice";

export default function LocaleError({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  const communityRoute = useCommunityShellRoute();
  const t = useTranslations("common");
  const shell = useSiteShell();
  const pathname = usePathname();
  if (!communityRoute && !(shell === "hub" && pathname === "/")) throw error;

  const notice = (
    <div data-site-error="">
      <PageNotice
        symbol={<CircleAlert className="size-12" />}
        title={t("errorTitle")}
        description={t("errorDescription")}
      >
        <Button onClick={reset}>{t("retry")}</Button>
      </PageNotice>
    </div>
  );
  if (communityRoute) return <SiteRecovery>{notice}</SiteRecovery>;
  return (
    <>
      <ShellMain
        data-site-shell="hub"
        id="shell-content"
        tabIndex={-1}
        className="grow"
      >
        {notice}
      </ShellMain>
      <Footer hub />
    </>
  );
}
