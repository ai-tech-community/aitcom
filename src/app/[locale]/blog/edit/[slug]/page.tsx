import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { getTranslations } from "next-intl/server";
import {
  HubExtrasFrame,
  HubExtrasHeading,
} from "@/components/hub-extras/hub-extras-frame";
import { redirect, notFound } from "next/navigation";
import { getSession } from "@/server/better-auth/server";
import { db } from "@/server/db";
import { memberProfiles, memberBadges } from "@/server/db/schema";
import { eq } from "drizzle-orm";
import { isTrustedAuthor } from "@/lib/gamification";
import { getPayloadClient } from "@/server/payload";
import { channelFor } from "@/server/articles/channels";
import { ArticleEditor } from "@/components/article-editor";
import { articleEditorInitialData } from "@/components/article-editor/initial-data";

export default async function EditArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const session = await getSession();
  if (!session?.user) redirect("/auth/signin");

  const payload = await getPayloadClient();
  const { docs } = await payload.find({
    collection: "articles",
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    draft: true,
  });

  const article = docs[0];
  if (!article) return notFound();
  if (article.authorId !== session.user.id) return notFound();
  // The blog editor edits blog articles only; a magazine article is written
  // from its magazine.
  if (channelFor(article).id !== "blog") return notFound();

  const profile = await db.query.memberProfiles.findFirst({
    where: eq(memberProfiles.userId, session.user.id),
  });
  if (!profile) redirect("/");

  const badges = await db
    .select()
    .from(memberBadges)
    .where(eq(memberBadges.userId, session.user.id));

  const trusted = isTrustedAuthor(profile.xp, badges);

  const copy = await getTranslations("redesign.hubExtras.blog");

  return (
    <HubExtrasFrame
      width="standard"
      data-hub-editor={isOpenCommunitiesEnabled() ? "" : undefined}
      className="mx-auto max-w-6xl px-6 py-10 sm:px-12"
    >
      <HubExtrasHeading
        title={copy("editTitle")}
        description={copy("editPurpose")}
      />
      <ArticleEditor
        previewHeadingLevel={isOpenCommunitiesEnabled() ? 2 : 1}
        initialData={articleEditorInitialData(article)}
        isTrustedAuthor={trusted}
      />
    </HubExtrasFrame>
  );
}
