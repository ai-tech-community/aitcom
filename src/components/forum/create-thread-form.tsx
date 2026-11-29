"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useRouter, Link } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import {
  useInitialAuthUser,
  usePageDocumentAuthUser,
} from "@/components/auth/session-provider";
import { documentAuthUser } from "@/server/better-auth/hub-session";
import { useRequireAuth } from "@/components/auth/auth-required-dialog";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft } from "lucide-react";
import { useSiteShell } from "@/components/site-chrome-gate";
import { useRulesModal } from "@/components/community/rules-provider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DiscussionEditor } from "./discussion-editor";
import { ForumBackLink } from "./discussion-ui";
import { MarkdownToolbar } from "./markdown-toolbar";

const categories = ["general", "question", "showcase", "job"] as const;
type Category = (typeof categories)[number];

export function CreateThreadForm() {
  const t = useTranslations("forum");
  const td = useTranslations("redesign.discussions");
  const redesigned = useSiteShell() === "hub";
  const { openRulesModal } = useRulesModal();
  const tRules = useTranslations("community.rules");
  const router = useRouter();
  const searchParams = useSearchParams();
  const communitySlug = searchParams.get("community") ?? undefined;
  const { data: session } = authClient.useSession();
  const user = documentAuthUser(
    useInitialAuthUser(),
    usePageDocumentAuthUser(),
    session?.user,
  );
  const { promptAuth } = useRequireAuth();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [form, setForm] = useState({
    title: "",
    content: "",
    category: "general" as Category,
  });

  const backHref = (
    communitySlug ? `/communities/${communitySlug}/forum` : "/forum"
  ) as never;

  const createMutation = api.forum.createThread.useMutation({
    onSuccess: (thread) => {
      toast.success(t("threadCreated"));
      router.push(
        communitySlug
          ? (`/communities/${communitySlug}/forum/${thread.slug}` as never)
          : `/forum/${thread.slug}`,
      );
    },
    onError: (err) => {
      if (redesigned) return;
      if (err.message === "RULES_NOT_ACCEPTED") {
        toast.error(tRules("mustAccept"));
        return;
      }
      toast.error(err.message);
    },
  });

  if (redesigned) {
    const pending = createMutation.isPending;
    const errorMessage = createMutation.error?.message;
    const needsRules = errorMessage === "RULES_NOT_ACCEPTED";
    const failureMessage = errorMessage?.trim()
      ? errorMessage
      : td("publishFailed");
    const canSubmit =
      !pending &&
      form.title.trim().length >= 3 &&
      form.content.trim().length > 0;
    return (
      <div
        data-discussion-create=""
        className="hub:mx-0 mx-auto w-full max-w-2xl"
      >
        <ForumBackLink href={backHref} />
        <h1
          id="discussion-create-title"
          className="text-foreground mt-3 mb-5 text-3xl leading-tight font-semibold tracking-tight sm:mt-5 sm:mb-7 sm:text-4xl"
        >
          {td("newThread")}
        </h1>
        {!user ? (
          <Button
            variant="outline"
            className="min-h-11 shadow-none"
            onClick={() => promptAuth(t("loginToPost"))}
          >
            {t("loginToPost")}
          </Button>
        ) : (
          <form
            aria-labelledby="discussion-create-title"
            aria-busy={pending}
            onSubmit={(event) => {
              event.preventDefault();
              if (canSubmit) createMutation.mutate({ ...form, communitySlug });
            }}
            className="space-y-5"
          >
            <div className="space-y-2">
              <Label htmlFor="discussion-title">{t("titleLabel")}</Label>
              <Input
                id="discussion-title"
                value={form.title}
                onChange={(event) =>
                  setForm({ ...form, title: event.target.value })
                }
                placeholder={td("titlePlaceholder")}
                minLength={3}
                maxLength={255}
                readOnly={pending}
                dir="auto"
                required
                className="min-h-11 shadow-none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="discussion-category">{t("categoryLabel")}</Label>
              <Select
                value={form.category}
                onValueChange={(category) =>
                  setForm({ ...form, category: category as Category })
                }
                disabled={pending}
              >
                <SelectTrigger
                  id="discussion-category"
                  className="min-h-11 w-full shadow-none sm:w-48"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent
                  position="popper"
                  className="motion-reduce:animate-none"
                >
                  {categories.map((category) => (
                    <SelectItem
                      key={category}
                      value={category}
                      className="min-h-11 sm:min-h-8"
                    >
                      {t(category)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="discussion-content">{t("contentLabel")}</Label>
              <DiscussionEditor
                id="discussion-content"
                textareaRef={textareaRef}
                onUpdate={(content) => setForm({ ...form, content })}
                value={form.content}
                placeholder={td("contentPlaceholder")}
                maxLength={10000}
                rows={6}
                readOnly={pending}
                required
              />
            </div>
            {createMutation.isError && (
              <div>
                <p
                  role="alert"
                  className="text-destructive flex items-center gap-2 text-sm wrap-anywhere"
                >
                  <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                  {needsRules ? tRules("mustAccept") : failureMessage}
                </p>
                {needsRules && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="-ms-3 min-h-11"
                    onClick={() => openRulesModal(communitySlug)}
                  >
                    {td("rules")}
                  </Button>
                )}
              </div>
            )}
            <div className="border-border flex flex-wrap gap-2 border-t pt-4">
              <Button
                type="submit"
                className="min-h-11 motion-reduce:transition-none"
                disabled={!canSubmit}
              >
                {pending ? t("creating") : t("post")}
              </Button>
              <Button asChild variant="ghost" className="min-h-11">
                <Link href={backHref}>{t("cancel")}</Link>
              </Button>
            </div>
          </form>
        )}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-12 text-center">
        <p className="text-muted-foreground font-mono text-sm">
          <button
            type="button"
            onClick={() => promptAuth("Sign in to post")}
            className="hover:text-foreground underline transition-colors"
          >
            {t("loginToPost")}
          </button>
        </p>
      </div>
    );
  }

  return (
    <div>
      {/* Back to forum link */}
      <Link
        href={backHref}
        className="text-muted-foreground hover:text-foreground mb-6 inline-flex items-center gap-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
      >
        <ArrowLeft className="h-3 w-3" />
        {t("backToForum")}
      </Link>

      <h1 className="text-foreground mb-6 text-lg font-semibold">
        {t("createThread")}
      </h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          createMutation.mutate({ ...form, communitySlug });
        }}
        className="space-y-4"
      >
        {/* Title */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs font-semibold tracking-wider uppercase">
            {t("titleLabel")}
          </label>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={t("titlePlaceholder")}
            maxLength={255}
            required
            className="border-border bg-background text-foreground placeholder:text-muted-foreground w-full rounded-md border px-3 py-2 text-sm focus:border-orange-300 focus:ring-1 focus:ring-orange-300 focus:outline-none"
          />
        </div>

        {/* Category */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs font-semibold tracking-wider uppercase">
            {t("categoryLabel")}
          </label>
          <select
            value={form.category}
            onChange={(e) =>
              setForm({ ...form, category: e.target.value as Category })
            }
            className="border-border bg-background text-foreground w-full rounded-md border px-3 py-2 text-sm focus:border-orange-300 focus:ring-1 focus:ring-orange-300 focus:outline-none"
          >
            <option value="general">{t("general")}</option>
            <option value="question">{t("question")}</option>
            <option value="showcase">{t("showcase")}</option>
            <option value="job">{t("job")}</option>
          </select>
        </div>

        {/* Content */}
        <div>
          <label className="text-muted-foreground mb-1 block font-mono text-xs font-semibold tracking-wider uppercase">
            {t("contentLabel")}
          </label>
          <MarkdownToolbar
            textareaRef={textareaRef}
            onUpdate={(v) => setForm({ ...form, content: v })}
          />
          <textarea
            ref={textareaRef}
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            placeholder={t("contentPlaceholder")}
            maxLength={10000}
            rows={8}
            required
            className="border-border bg-background text-foreground placeholder:text-muted-foreground w-full resize-none rounded-b-md border px-3 py-2 text-sm focus:border-orange-300 focus:ring-1 focus:ring-orange-300 focus:outline-none"
          />
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="bg-foreground text-background hover:bg-foreground/90 rounded-md px-4 py-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors disabled:opacity-50"
          >
            {createMutation.isPending ? t("creating") : t("post")}
          </button>
          <Link
            href={backHref}
            className="border-border text-muted-foreground hover:bg-accent rounded-md border px-4 py-1.5 font-mono text-xs font-semibold tracking-widest uppercase transition-colors"
          >
            {t("cancel")}
          </Link>
        </div>
      </form>
    </div>
  );
}
