import { Button } from "@/components/ui/button";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { getSession } from "@/server/better-auth/server";
import { isNewsStaff } from "@/server/news/staff";
import { StorylineDraftQueue } from "@/components/news/storyline-draft-queue";
import { StorylineEditor } from "@/components/news/storyline-editor";
import { StorySuggestionInbox } from "@/components/news/story-suggestion-inbox";
import { Link } from "@/i18n/navigation";
import { STORYLINE_DRAFT_QUEUE_PATH } from "@/lib/news/storyline-draft-review";

export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function ManageStoriesPage() {
  const session = await getSession();
  if (!(await isNewsStaff(session?.user?.email))) notFound();
  const t = await getTranslations("newsStories");
  return (
    <HubExtrasFrame
      as="page"
      width="standard"
      className="mx-auto max-w-6xl px-6 py-12 sm:px-12"
    >
      <Link
        href="/news/stories"
        className="text-muted-foreground text-sm underline underline-offset-4"
      >
        {t("back")}
      </Link>
      <HubExtrasHeading
        title={t("editorTitle")}
        description={t("editorHelp")}
        actions={
          <Button asChild>
            <Link href={STORYLINE_DRAFT_QUEUE_PATH}>
              {t("draftReview.queueLink")}
            </Link>
          </Button>
        }
        legacy={
          <>
            <h1 data-hub-page-title="" className="mt-8 text-3xl font-semibold">
              {t("editorTitle")}
            </h1>
            <p className="text-muted-foreground mt-3 max-w-prose">
              {t("editorHelp")}
            </p>
            <p className="mt-4">
              <Link
                href={STORYLINE_DRAFT_QUEUE_PATH}
                className="text-sm font-medium underline underline-offset-4"
              >
                {t("draftReview.queueLink")}
              </Link>
            </p>
          </>
        }
      />
      <div className="mt-10">
        <StorylineDraftQueue />
      </div>
      <StorySuggestionInbox />
      <StorylineEditor />
    </HubExtrasFrame>
  );
}
