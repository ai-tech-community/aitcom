import type { Metadata } from "next";
import { AccountSettingsIndex } from "@/components/dashboard/account-settings-index";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";

import { ConnectedIdentities } from "@/components/connected-identities";
import { DeleteAccountSettings } from "@/components/dashboard/delete-account-settings";
import { OnboardingAnswersSettings } from "@/components/dashboard/onboarding-answers-settings";
import { ProfileSettings } from "@/components/dashboard/profile-settings";
import { NotificationPrefs } from "@/components/notifications/notification-prefs";
import { ChecklistSetting } from "@/components/onboarding/checklist-setting";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/**
 * Settings tab: the main column only; the frame is the layout's. One
 * dashboard section per setting group.
 */
export default function DashboardSettingsPage() {
  if (isOpenCommunitiesEnabled()) {
    return (
      <div data-account-settings className="space-y-8">
        <AccountSettingsIndex />
        <ProfileSettings />
        <div id="onboarding-answers" className="scroll-mt-24">
          <OnboardingAnswersSettings />
        </div>
        <NotificationPrefs />
        <div id="linked-identities" className="scroll-mt-24">
          <ConnectedIdentities />
        </div>
        <div id="getting-started-checklist" className="scroll-mt-24">
          <ChecklistSetting />
        </div>
        <DeleteAccountSettings />
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <ProfileSettings />
      <OnboardingAnswersSettings />
      <NotificationPrefs />
      <ConnectedIdentities />
      <ChecklistSetting />
      <DeleteAccountSettings />
    </div>
  );
}
