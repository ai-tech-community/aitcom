import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { cn } from "@/lib/utils";
import { PROFILE_SETTINGS_HREF } from "@/lib/dashboard-routes";
import { memberHeadline } from "@/lib/member-directory";
import { profileTabHref } from "@/lib/member-profile-routes";
import { portfolioHref } from "@/lib/portfolio-routes";
import {
  getBadgeRarityReport,
  getMemberRecentWork,
  profileTabMetadata,
  requireMemberFrame,
} from "@/server/members/profile-page";
import { getMemberRecentPosts } from "@/server/members/profile-posts";
import { DashboardSection } from "@/components/dashboard/dashboard-section";
import { BadgeShowcase } from "@/components/members/profile/badge-showcase";
import { ProfileEmpty } from "@/components/members/profile/profile-empty";
import { recentWork } from "@/components/members/profile/work-entries";
import { RECENT_WORK_LIMIT } from "@/server/members/profile-work";
import { WorkEntryList } from "@/components/members/profile/work-entry-list";
import { RecentPostsList } from "@/components/members/profile/recent-posts-list";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";

type Params = Promise<{ id: string; locale: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id, locale } = await params;
  return profileTabMetadata({ userId: id, locale, tab: "overview" });
}

function TabLink({
  href,
  children,
  redesigned = false,
}: {
  href: string;
  children: string;
  redesigned?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "text-muted-foreground hover:text-foreground focus-visible:ring-ring/50 inline-flex min-h-8 items-center rounded-sm text-xs underline-offset-4 outline-none hover:underline focus-visible:ring-[3px]",
        redesigned && "min-h-11 text-sm",
      )}
    >
      {children}
    </Link>
  );
}

function SettingsAction({ children }: { children: string }) {
  return (
    <Button asChild size="sm" variant="outline">
      <Link href={PROFILE_SETTINGS_HREF}>{children}</Link>
    </Button>
  );
}

/**
 * Recent work: supplementary, so it streams in after the rest of the
 * Overview and a failed load hides the section instead of failing the page.
 */
async function RecentWorkSection({
  userId,
  locale,
  isOwner,
  redesigned,
}: {
  userId: string;
  locale: string;
  isOwner: boolean;
  redesigned: boolean;
}) {
  const [t, tPortfolio] = await Promise.all([
    getTranslations("memberProfile.overview"),
    getTranslations("portfolio"),
  ]);
  const work = await getMemberRecentWork(userId, locale).catch(
    (error: unknown) => {
      console.error("Profile recent work failed to load", error);
      return undefined;
    },
  );
  const recent = work ? recentWork(work, RECENT_WORK_LIMIT, new Date()) : [];
  const posts =
    redesigned && recent.length < 2
      ? await getMemberRecentPosts(userId).catch((error: unknown) => {
          console.error("Profile recent posts failed to load", error);
          return [];
        })
      : [];
  return (
    <DashboardSection
      title={t("recentWork")}
      headingStyle={redesigned ? "title" : "label"}
      optional
      action={
        recent.length > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4">
            {work && work.portfolio.items.length > 0 && (
              <TabLink href={portfolioHref(userId)} redesigned={redesigned}>
                {tPortfolio("viewPortfolio")}
              </TabLink>
            )}
            <TabLink
              href={profileTabHref(userId, "work")}
              redesigned={redesigned}
            >
              {t("recentWorkAll")}
            </TabLink>
          </div>
        ) : undefined
      }
      status={{
        kind:
          recent.length > 0 || posts.length > 0
            ? "ready"
            : work
              ? "empty"
              : "error",
      }}
      empty={
        <ProfileEmpty
          isOwner={isOwner}
          title={t("recentWorkEmptyOwnerTitle")}
          description={t("recentWorkEmptyOwnerDescription")}
          visitorText={t("recentWorkEmptyVisitor")}
        />
      }
    >
      {recent.length > 0 && (
        <WorkEntryList entries={recent} showKind redesigned={redesigned} />
      )}
      {posts.length > 0 && (
        <RecentPostsList posts={posts} followsWork={recent.length > 0} />
      )}
    </DashboardSection>
  );
}

export default async function MemberOverviewPage({
  params,
}: {
  params: Params;
}) {
  const { id, locale } = await params;
  const [frame, t, tSetup, rarity] = await Promise.all([
    requireMemberFrame(id),
    getTranslations("memberProfile.overview"),
    getTranslations("memberProfile.setup"),
    // Rarity is a caption: without it the showcase still shows the badges.
    getBadgeRarityReport().catch((error: unknown) => {
      console.error("Profile showcase rarity failed to load", error);
      return null;
    }),
  ]);

  if (frame.kind === "setup") {
    return (
      <EmptyState
        className="items-start px-0 py-4 text-left [&_p]:mx-0"
        title={tSetup("title")}
        description={tSetup("description")}
        action={
          <Button asChild size="sm" variant="outline">
            <Link href={PROFILE_SETTINGS_HREF}>{tSetup("cta")}</Link>
          </Button>
        }
      />
    );
  }

  const { data } = frame;
  const { profile, showcase } = data;
  const isOwner = data.audience === "owner";
  const earnedAt = new Map(data.badges.map((b) => [b.slug, b.earnedAt]));

  const redesigned = isOpenCommunitiesEnabled();
  const headingStyle = redesigned ? "title" : "label";
  const bioText = profile.bio?.trim();
  const headline = memberHeadline(profile.company, profile.bio);
  const showBio = !redesigned || (bioText ? bioText !== headline : !isOwner);
  const showSkills = !redesigned || profile.skills.length > 0 || !isOwner;
  const showCompletion =
    redesigned && isOwner && (!bioText || profile.skills.length === 0);
  const bio = (
    <DashboardSection
      headingStyle={headingStyle}
      title={t("bio")}
      status={{ kind: profile.bio ? "ready" : "empty" }}
      empty={
        <ProfileEmpty
          isOwner={isOwner}
          title={t("bioEmptyOwnerTitle")}
          description={t("bioEmptyOwnerDescription")}
          action={<SettingsAction>{t("bioEmptyOwnerCta")}</SettingsAction>}
          visitorText={t("bioEmptyVisitor")}
        />
      }
    >
      <p
        dir="auto"
        className={cn(
          "max-w-prose text-sm leading-relaxed whitespace-pre-line",
          redesigned && "text-base leading-7 wrap-break-word",
        )}
      >
        {profile.bio}
      </p>
    </DashboardSection>
  );
  const showcaseSection = (
    <DashboardSection
      headingStyle={headingStyle}
      title={t("showcase")}
      action={
        showcase.slugs.length > 0 ? (
          <TabLink href={profileTabHref(id, "badges")} redesigned={redesigned}>
            {t("showcaseAll")}
          </TabLink>
        ) : undefined
      }
      status={{ kind: showcase.slugs.length > 0 ? "ready" : "empty" }}
      empty={
        <ProfileEmpty
          isOwner={isOwner}
          title={t("showcaseEmptyOwnerTitle")}
          description={t("showcaseEmptyOwnerDescription")}
          action={
            <Button asChild size="sm" variant="outline">
              <Link href={profileTabHref(id, "badges")}>
                {t("showcaseEmptyOwnerCta")}
              </Link>
            </Button>
          }
          visitorText={t("showcaseEmptyVisitor")}
        />
      }
    >
      <div className="space-y-4">
        <BadgeShowcase
          slugs={showcase.slugs}
          profileId={redesigned ? id : undefined}
          earnedAt={earnedAt}
          rarity={rarity}
        />
        {isOwner && showcase.source !== "pinned" && (
          <p className="text-muted-foreground text-xs">
            {showcase.source === "rarest"
              ? t("showcaseRarestHint")
              : t("showcaseRecentHint")}{" "}
            <Link
              href={profileTabHref(id, "badges")}
              className="text-foreground underline underline-offset-4"
            >
              {t("showcasePinCta")}
            </Link>
          </p>
        )}
      </div>
    </DashboardSection>
  );
  const skills = (
    <DashboardSection
      headingStyle={headingStyle}
      title={t("skills")}
      status={{ kind: profile.skills.length > 0 ? "ready" : "empty" }}
      empty={
        <ProfileEmpty
          isOwner={isOwner}
          title={t("skillsEmptyOwnerTitle")}
          description={t("skillsEmptyOwnerDescription")}
          action={<SettingsAction>{t("skillsEmptyOwnerCta")}</SettingsAction>}
          visitorText={t("skillsEmptyVisitor")}
        />
      }
    >
      <ul className="flex flex-wrap gap-2">
        {profile.skills.map((skill) => (
          <li
            key={skill}
            className="border-border rounded-full border px-2.5 py-0.5 text-xs"
          >
            {skill}
          </li>
        ))}
      </ul>
    </DashboardSection>
  );
  const work = (
    <Suspense
      fallback={
        <DashboardSection
          title={t("recentWork")}
          headingStyle={headingStyle}
          status={{ kind: "loading" }}
        />
      }
    >
      <RecentWorkSection
        userId={id}
        locale={locale}
        isOwner={isOwner}
        redesigned={redesigned}
      />
    </Suspense>
  );

  return (
    <div className="space-y-10">
      {showBio && bio}
      {redesigned ? (
        <>
          {work}
          {showSkills && skills}
          {showCompletion && (
            <ProfileCompletion
              needsBio={!bioText}
              needsSkills={profile.skills.length === 0}
            />
          )}
          {showcaseSection}
        </>
      ) : (
        <>
          {showcaseSection}
          {skills}
          {work}
        </>
      )}
    </div>
  );
}

async function ProfileCompletion({
  needsBio,
  needsSkills,
}: {
  needsBio: boolean;
  needsSkills: boolean;
}) {
  const [t, overview] = await Promise.all([
    getTranslations("redesign.members"),
    getTranslations("memberProfile.overview"),
  ]);
  return (
    <section
      aria-labelledby="profile-completion"
      className="border-border flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"
    >
      <div className="space-y-1">
        <h2 id="profile-completion" className="font-semibold">
          {t("completeProfile")}
        </h2>
        {needsBio && (
          <p className="text-muted-foreground text-sm">
            {overview("bioEmptyOwnerDescription")}
          </p>
        )}
        {needsSkills && (
          <p className="text-muted-foreground text-sm">
            {overview("skillsEmptyOwnerDescription")}
          </p>
        )}
      </div>
      <SettingsAction>{t("completeProfileAction")}</SettingsAction>
    </section>
  );
}
