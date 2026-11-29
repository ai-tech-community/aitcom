"use client";

import { use, useCallback, useState } from "react";
import {
  ChevronUp,
  Lightbulb,
  Plus,
  MoreHorizontal,
  Check,
  X,
  RotateCcw,
} from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { usePageDocumentAuthUser } from "@/components/auth/session-provider";
import { documentAuthUser } from "@/server/better-auth/hub-session";
import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
  extraTarget,
} from "@/components/communities/extras/extra-page";
import { IdeasEmptyPreview } from "@/components/communities/extras/extra-empty-previews";
import { useMovingActionFocus } from "@/components/communities/extras/use-moving-action-focus";
import { useExtraPrimaryVariant } from "@/components/communities/extras/extra-action-context";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { ErrorState } from "@/components/ui/error-state";

const statusStyles: Record<string, string> = {
  open: "text-muted-foreground border-border",
  implemented: "text-success border-success/30 bg-success/10",
  rejected: "text-muted-foreground border-border bg-muted",
};

export default function CommunityIdeasPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const t = useTranslations("community.ideas");
  const format = useFormatter();
  const extra = useTranslations("redesign.communityExtras");
  const redesign = isOpenCommunitiesEnabled();
  const primary = useExtraPrimaryVariant();
  const { actionRef, restore: restoreComposeFocus } = useMovingActionFocus();
  const focusIdeaTitle = useCallback(
    (input: HTMLInputElement | null) => input?.focus(),
    [],
  );
  const tRules = useTranslations("community.rules");
  const [sort, setSort] = useState<"votes" | "recent">("votes");
  const [showForm, setShowForm] = useState(false);
  const [ideaTitle, setIdeaTitle] = useState("");
  const [ideaDesc, setIdeaDesc] = useState("");

  const { data: session } = authClient.useSession();
  const pageUser = usePageDocumentAuthUser();
  const signedIn = redesign
    ? !!documentAuthUser(null, pageUser, session?.user)
    : !!session?.user;
  const { promptAuth, requireAuth } = useRequireAuth();
  const utils = api.useUtils();

  const { data: myCommunities } = api.communities.getMyCommunities.useQuery(
    undefined,
    { enabled: signedIn },
  );
  const membership = myCommunities?.find((c) => c.slug === slug);
  const isAdminOrOwner =
    membership?.role === "owner" || membership?.role === "admin";

  const {
    data: ideas = [],
    isLoading,
    isError,
    refetch,
  } = api.forum.getIdeas.useQuery({
    sort,
    communitySlug: slug,
  });

  const submitMutation = api.forum.submitIdea.useMutation({
    onSuccess: () => {
      setIdeaTitle("");
      setIdeaDesc("");
      if (redesign) restoreComposeFocus();
      setShowForm(false);
      void utils.forum.getIdeas.invalidate();
      toast.success(t("submitted"));
    },
    onError: (err) => {
      if (err.message === "RULES_NOT_ACCEPTED") {
        toast.error(tRules("mustAccept"));
        return;
      }
      toast.error(err.message);
    },
  });

  const voteMutation = api.forum.toggleVote.useMutation({
    onMutate: async ({ ideaId }) => {
      await utils.forum.getIdeas.cancel();
      const prev = utils.forum.getIdeas.getData({ sort, communitySlug: slug });
      utils.forum.getIdeas.setData({ sort, communitySlug: slug }, (old) =>
        old?.map((idea) =>
          idea.id === ideaId
            ? {
                ...idea,
                hasVoted: !idea.hasVoted,
                voteCount: idea.hasVoted
                  ? (idea.voteCount ?? 0) - 1
                  : (idea.voteCount ?? 0) + 1,
              }
            : idea,
        ),
      );
      return { prev };
    },
    onError: (err, _input, ctx) => {
      if (ctx?.prev)
        utils.forum.getIdeas.setData({ sort, communitySlug: slug }, ctx.prev);
      if (err.message === "RULES_NOT_ACCEPTED") {
        toast.error(tRules("mustAccept"));
      }
    },
    onSettled: () => void utils.forum.getIdeas.invalidate(),
  });

  const statusMutation = api.forum.updateIdeaStatus.useMutation({
    onSuccess: () => {
      void utils.forum.getIdeas.invalidate();
      toast.success(t("statusChanged"));
    },
  });

  const addIdea = () => {
    if (signedIn) setShowForm(true);
    else promptAuth(extra("ideas.signInToSubmit"));
  };
  const submitIdea = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitMutation.mutate({
      title: ideaTitle,
      description: ideaDesc || undefined,
      communitySlug: slug,
    });
  };
  const closeForm = () => {
    restoreComposeFocus();
    setShowForm(false);
  };

  const empty = !isLoading && !isError && ideas.length === 0;
  const composeAction = (
    <Button
      ref={actionRef}
      type="button"
      variant={primary}
      className={extraTarget}
      onClick={addIdea}
    >
      <Plus aria-hidden="true" />
      {signedIn ? t("submit") : t("loginToSubmit")}
    </Button>
  );

  return (
    <div
      className={
        redesign
          ? "max-w-community mx-auto w-full min-w-0 space-y-6 sm:space-y-8"
          : undefined
      }
    >
      {redesign && (
        <>
          <ExtraHeading
            title={extra("ideas.title")}
            description={extra("ideas.description")}
            action={!empty && !showForm ? composeAction : undefined}
          />
          {showForm && (
            <form
              onSubmit={submitIdea}
              className="border-border bg-card space-y-4 rounded-xl border p-4 sm:p-6"
            >
              <div className="space-y-2">
                <Label htmlFor="board-idea-title">{t("titleLabel")}</Label>
                <Input
                  ref={focusIdeaTitle}
                  id="board-idea-title"
                  value={ideaTitle}
                  onChange={(event) => setIdeaTitle(event.target.value)}
                  placeholder={t("titlePlaceholder")}
                  maxLength={100}
                  required
                  className={extraTarget}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="board-idea-description">
                  {t("descriptionLabel")}
                </Label>
                <Textarea
                  id="board-idea-description"
                  value={ideaDesc}
                  onChange={(event) => setIdeaDesc(event.target.value)}
                  placeholder={t("descriptionPlaceholder")}
                  maxLength={500}
                  rows={3}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  variant={primary}
                  disabled={submitMutation.isPending}
                  className={extraTarget}
                >
                  {submitMutation.isPending ? t("submitting") : t("submit")}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={closeForm}
                  className={extraTarget}
                >
                  {extra("cancel")}
                </Button>
              </div>
            </form>
          )}
          <div>
            <SegmentedControl
              options={[
                { value: "votes", label: t("mostVoted") },
                { value: "recent", label: t("recent") },
              ]}
              value={sort}
              onValueChange={setSort}
              aria-label={extra("sort")}
              className="max-sm:h-12 motion-reduce:[&_label]:transition-none"
            />
          </div>
        </>
      )}
      {!redesign && (
        <>
          {/* Sort tabs */}
          <div className="mb-4 flex gap-1 border-b pb-3">
            {(["votes", "recent"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setSort(s)}
                className={`rounded px-3 py-1 font-mono text-xs font-semibold tracking-widest uppercase transition-colors ${
                  sort === s
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {s === "votes" ? t("mostVoted") : t("recent")}
              </button>
            ))}
          </div>
        </>
      )}

      {/* Ideas list */}
      {isLoading ? (
        redesign ? (
          <ExtraLoading label={extra("loading")} />
        ) : (
          <div className="space-y-2">
            {[1, 2, 3].map((n) => (
              <div key={n} className="bg-muted h-14 animate-pulse rounded-lg" />
            ))}
          </div>
        )
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : ideas.length === 0 ? (
        redesign ? (
          <ExtraEmpty
            title={t("noIdeas")}
            description={extra("ideas.empty")}
            icon={<Lightbulb />}
            action={showForm ? undefined : composeAction}
            preview={<IdeasEmptyPreview zeroVotes={format.number(0)} />}
          />
        ) : (
          <p className="text-muted-foreground py-6 text-center font-mono text-xs">
            {t("noIdeas")}
          </p>
        )
      ) : (
        <div
          className={redesign ? "border-border divide-y border-y" : "space-y-2"}
        >
          {ideas.map((idea) => (
            <div
              key={idea.id}
              className={
                redesign
                  ? "flex items-start gap-4 py-4 sm:gap-5"
                  : "border-border bg-secondary/30 flex items-start gap-3 rounded-lg border p-3"
              }
            >
              <button
                aria-label={
                  redesign
                    ? extra("ideas.vote", {
                        title: idea.title,
                        count: idea.voteCount ?? 0,
                      })
                    : undefined
                }
                aria-pressed={redesign ? idea.hasVoted : undefined}
                onClick={() =>
                  requireAuth(
                    () => voteMutation.mutate({ ideaId: idea.id }),
                    redesign
                      ? extra("ideas.signInToVote")
                      : "Sign in to vote on ideas",
                  )
                }
                className={
                  redesign
                    ? `border-border hover:bg-secondary focus-visible:ring-ring/50 flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-md border px-2 font-mono text-xs tabular-nums outline-none focus-visible:ring-[3px] ${idea.hasVoted ? "bg-secondary text-foreground" : "text-muted-foreground"}`
                    : `flex shrink-0 flex-col items-center gap-0.5 rounded px-2 py-1.5 font-mono text-xs font-semibold transition-colors ${
                        idea.hasVoted
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:text-foreground"
                      }`
                }
              >
                <ChevronUp className="h-3 w-3" />
                {idea.voteCount ?? 0}
              </button>

              <div className="min-w-0 flex-1">
                <p
                  className={
                    redesign
                      ? "text-base leading-snug font-semibold wrap-break-word"
                      : "text-sm leading-snug font-medium"
                  }
                >
                  {idea.title}
                </p>
                {idea.description && (
                  <p
                    className={
                      redesign
                        ? "text-muted-foreground mt-1 max-w-prose text-sm leading-relaxed wrap-break-word"
                        : "text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed"
                    }
                  >
                    {idea.description}
                  </p>
                )}
                <div className="mt-1 flex items-center gap-2">
                  <span
                    className={`rounded border px-1.5 py-0.5 text-xs ${redesign ? "font-medium" : "font-mono font-semibold tracking-wider uppercase"} ${statusStyles[idea.status]}`}
                  >
                    {idea.status === "open"
                      ? t("statusOpen")
                      : idea.status === "implemented"
                        ? t("statusImplemented")
                        : t("statusRejected")}
                  </span>
                  {isAdminOrOwner && (
                    <DropdownMenu>
                      <DropdownMenuTrigger
                        aria-label={
                          redesign
                            ? extra("ideas.manage", { title: idea.title })
                            : undefined
                        }
                        className={
                          redesign
                            ? "hover:bg-muted focus-visible:ring-ring/50 inline-grid size-11 place-items-center rounded-md outline-none focus-visible:ring-[3px] sm:size-8"
                            : "hover:bg-muted rounded p-0.5"
                        }
                      >
                        <MoreHorizontal className="text-muted-foreground h-3.5 w-3.5" />
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="start">
                        {idea.status !== "implemented" && (
                          <DropdownMenuItem
                            onClick={() =>
                              statusMutation.mutate({
                                ideaId: idea.id,
                                status: "implemented",
                              })
                            }
                          >
                            <Check className="mr-2 h-3.5 w-3.5" />
                            {t("markImplemented")}
                          </DropdownMenuItem>
                        )}
                        {idea.status !== "rejected" && (
                          <DropdownMenuItem
                            onClick={() =>
                              statusMutation.mutate({
                                ideaId: idea.id,
                                status: "rejected",
                              })
                            }
                          >
                            <X className="mr-2 h-3.5 w-3.5" />
                            {t("markRejected")}
                          </DropdownMenuItem>
                        )}
                        {idea.status !== "open" && (
                          <DropdownMenuItem
                            onClick={() =>
                              statusMutation.mutate({
                                ideaId: idea.id,
                                status: "open",
                              })
                            }
                          >
                            <RotateCcw className="mr-2 h-3.5 w-3.5" />
                            {t("reopen")}
                          </DropdownMenuItem>
                        )}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Submit idea section */}
      {!redesign && (
        <div className="mt-4 border-t pt-4">
          {!session?.user ? (
            <button
              type="button"
              onClick={() => promptAuth("Sign in to submit an idea")}
              className="text-muted-foreground hover:text-foreground font-mono text-xs underline underline-offset-4"
            >
              {t("loginToSubmit")}
            </button>
          ) : !showForm ? (
            <button
              onClick={() => setShowForm(true)}
              className="text-primary hover:text-primary/80 flex items-center gap-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
            >
              <Lightbulb className="h-3 w-3" />
              {t("submit")}
            </button>
          ) : (
            <form onSubmit={submitIdea} className="space-y-3">
              <div>
                <label className="text-muted-foreground mb-1 block font-mono text-xs font-semibold tracking-wider uppercase">
                  {t("titleLabel")}
                </label>
                <input
                  value={ideaTitle}
                  onChange={(e) => setIdeaTitle(e.target.value)}
                  placeholder={t("titlePlaceholder")}
                  maxLength={100}
                  required
                  className="border-border focus:ring-primary/30 focus:border-primary w-full rounded-md border bg-transparent px-3 py-2 text-sm placeholder:opacity-50 focus:ring-1 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-muted-foreground mb-1 block font-mono text-xs font-semibold tracking-wider uppercase">
                  {t("descriptionLabel")}
                </label>
                <textarea
                  value={ideaDesc}
                  onChange={(e) => setIdeaDesc(e.target.value)}
                  placeholder={t("descriptionPlaceholder")}
                  maxLength={500}
                  rows={3}
                  className="border-border focus:ring-primary/30 focus:border-primary w-full resize-none rounded-md border bg-transparent px-3 py-2 text-sm placeholder:opacity-50 focus:ring-1 focus:outline-none"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={submitMutation.isPending}
                  className="bg-primary text-primary-foreground rounded-md px-4 py-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors disabled:opacity-50"
                >
                  {submitMutation.isPending ? t("submitting") : t("submit")}
                </button>
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="border-border text-muted-foreground hover:bg-secondary rounded-md border px-4 py-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
