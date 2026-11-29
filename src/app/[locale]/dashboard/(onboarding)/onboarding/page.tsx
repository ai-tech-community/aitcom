"use client";

import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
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
      <div className="mx-auto max-w-lg space-y-6 sm:py-4">
        <header className="border-border space-y-2 border-b pb-4">
          <h1 className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
            {entry("title")}
          </h1>
          <p className="text-muted-foreground text-sm leading-relaxed sm:text-base">
            {entry("body")}
          </p>
        </header>
        <OnboardingQuestions redesign onComplete={handleComplete} />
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
