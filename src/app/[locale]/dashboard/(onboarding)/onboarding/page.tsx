"use client";

import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { HubPageHeader } from "@/components/shells/hub-page-header";
import { OnboardingQuestions } from "@/components/onboarding-questions";
import { api } from "@/trpc/react";

export default function OnboardingPage() {
  const redesign = isOpenCommunitiesEnabled();
  const entry = useTranslations("redesign.join.questions");
  const t = useTranslations("onboarding");
  const router = useRouter();
  const utils = api.useUtils();

  const handleComplete = () => {
    void utils.onboarding.getStatus.invalidate();
    void utils.members.getMyProfile.invalidate();
    router.push("/dashboard");
  };

  if (redesign) {
    return (
      <div>
        <HubPageHeader title={entry("title")} description={entry("body")} />
        <div className="max-w-lg">
          <OnboardingQuestions redesign onComplete={handleComplete} />
        </div>
      </div>
    );
  }

  return (
    <div className="py-8">
      <div className="mb-8 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("welcomeTitle")}
        </h1>
        <p className="text-muted-foreground mt-2 text-sm">
          {t("welcomeSubtitle")}
        </p>
      </div>
      <OnboardingQuestions onComplete={handleComplete} />
    </div>
  );
}
