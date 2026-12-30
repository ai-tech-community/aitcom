"use client";

import { useRef, useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { api, type RouterOutputs } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/avatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { COMMUNITY_DESCRIPTION_MAX } from "@/lib/communities/description";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import {
  SettingsSaveBar,
  useSettingsSaveFeedback,
} from "@/components/communities/settings/settings-save-bar";
import { useSettingsExitWarning } from "@/components/communities/settings/use-settings-exit-warning";
import { SectionLabel } from "@/components/ui/section-label";
import { NEWS_SECTORS, type NewsSector } from "@/lib/news/sectors";

interface SettingsFormProps {
  slug: string;
  initialData: {
    name: string;
    description: string | null;
    logoUrl: string | null;
    bannerUrl: string | null;
    joinPolicy: "open" | "invite_only" | "approval_required";
    isListedInDirectory: boolean;
    feedPostPolicy: "all_members" | "admins_only";
    newsSector: NewsSector;
  };
  /** Whether the directory shows it yet, for the listing switch. */
  discovery: RouterOutputs["communities"]["getBySlug"]["discovery"];
}

export function SettingsForm({
  slug,
  initialData,
  discovery,
}: SettingsFormProps) {
  const t = useTranslations("communities.manage");
  const format = useFormatter();
  const copy = useTranslations("redesign.adminSettings.general");
  const redesigned = isOpenCommunitiesEnabled();
  const sectors = useTranslations("newsSectors");
  const utils = api.useUtils();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(initialData.name);
  const [description, setDescription] = useState(initialData.description ?? "");
  const [logoUrl, setLogoUrl] = useState(initialData.logoUrl);
  const [bannerUrl, setBannerUrl] = useState(initialData.bannerUrl);
  const [isUploading, setIsUploading] = useState(false);
  const [isUploadingBanner, setIsUploadingBanner] = useState(false);
  const [joinPolicy, setJoinPolicy] = useState<
    "open" | "invite_only" | "approval_required"
  >(initialData.joinPolicy);
  const [isListedInDirectory, setIsListedInDirectory] = useState(
    initialData.isListedInDirectory,
  );
  const [feedPostPolicy, setFeedPostPolicy] = useState<
    "all_members" | "admins_only"
  >(initialData.feedPostPolicy);
  const [newsSector, setNewsSector] = useState<NewsSector>(
    initialData.newsSector,
  );

  const [saved, setSaved] = useState(() => ({
    ...initialData,
    description: initialData.description ?? "",
  }));
  const draft = {
    name,
    description,
    logoUrl,
    bannerUrl,
    joinPolicy,
    isListedInDirectory,
    feedPostPolicy,
    newsSector,
  };
  const dirty = (Object.keys(draft) as (keyof typeof draft)[]).some(
    (key) => draft[key] !== saved[key],
  );

  const descriptionCannotBeRemoved =
    redesigned && !!saved.description && !description;

  const { status, creatorEstablishedAt } = discovery;
  const listingDescription =
    status === "started"
      ? t("listedInDirectoryStarted")
      : status === "needs_established_member" && creatorEstablishedAt
        ? t("listedInDirectoryNewOwner", {
            date: format.dateTime(creatorEstablishedAt, { dateStyle: "long" }),
          })
        : t("listedInDirectoryDescription");

  useSettingsExitWarning(dirty || isUploading || isUploadingBanner);

  function discard() {
    setName(saved.name);
    setDescription(saved.description);
    setLogoUrl(saved.logoUrl);
    setBannerUrl(saved.bannerUrl);
    setJoinPolicy(saved.joinPolicy);
    setIsListedInDirectory(saved.isListedInDirectory);
    setFeedPostPolicy(saved.feedPostPolicy);
    setNewsSector(saved.newsSector);
    updateMutation.reset();
  }

  const submitted = useRef(draft);
  const feedback = useSettingsSaveFeedback();
  const updateMutation = api.communities.updateSettings.useMutation({
    onSuccess: () => {
      if (redesigned) {
        setSaved(submitted.current);
        feedback.markSaved();
      } else {
        toast.success(t("settingsSaved"));
      }
      void utils.communities.invalidate();
    },
    onError: () => {
      toast.error(t("settingsError"));
    },
  });

  const uploadImage = async (file: File, alt: string) => {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("alt", alt);
    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    if (!res.ok) throw new Error("Upload failed");
    const data = (await res.json()) as { url: string };
    return data.url;
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      setLogoUrl(await uploadImage(file, `${name} logo`));
    } catch {
      toast.error(t("logoUploadError"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingBanner(true);
    try {
      setBannerUrl(await uploadImage(file, `${name} banner`));
    } catch {
      toast.error(t("bannerUploadError"));
    } finally {
      setIsUploadingBanner(false);
      if (bannerInputRef.current) bannerInputRef.current.value = "";
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      redesigned &&
      (!dirty ||
        descriptionCannotBeRemoved ||
        isUploading ||
        isUploadingBanner ||
        updateMutation.isPending)
    )
      return;
    submitted.current = draft;
    updateMutation.mutate({
      slug,
      name,
      description: description || undefined,
      logoUrl: logoUrl ?? null,
      bannerUrl: bannerUrl ?? null,
      joinPolicy,
      isListedInDirectory,
      feedPostPolicy,
      newsSector,
    });
  };

  const initials = getInitials(name);

  const images = (
    <>
      <div className="space-y-2">
        <Label id={redesigned ? "community-banner" : undefined}>
          {t("banner")}
        </Label>
        <p className="text-muted-foreground text-sm">
          {t("bannerDescription")}
        </p>
        {bannerUrl ? (
          // Editors can link any uploaded host. next/image only serves listed hosts.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={bannerUrl}
            alt=""
            className="border-border aspect-[3/1] w-full max-w-xl rounded-lg border object-cover"
          />
        ) : null}
        <div
          className={
            redesigned
              ? "flex flex-wrap items-center gap-2"
              : "flex items-center gap-2"
          }
        >
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isUploadingBanner}
            onClick={() => bannerInputRef.current?.click()}
          >
            {isUploadingBanner ? (
              <>
                {redesigned ? null : (
                  <Loader2 className="mr-1.5 size-4 animate-spin" />
                )}
                {t("bannerUploading")}
              </>
            ) : (
              <>
                <Upload className="mr-1.5 size-4" />
                {t("bannerUpload")}
              </>
            )}
          </Button>
          {bannerUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setBannerUrl(null)}
            >
              <X className="mr-1.5 size-4" />
              {t("bannerRemove")}
            </Button>
          )}
        </div>
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleBannerUpload}
        />
      </div>

      {/* Logo Upload */}
      <div className="space-y-2">
        <Label id={redesigned ? "community-logo" : undefined}>
          {redesigned ? copy("logo") : t("logo")}
        </Label>
        <p className="text-muted-foreground text-sm">{t("logoDescription")}</p>
        <div className="flex items-center gap-4">
          <Avatar className="size-16 rounded-xl text-lg">
            {logoUrl ? <AvatarImage src={logoUrl} alt={name} /> : null}
            <AvatarFallback className="rounded-xl text-lg">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div
            className={
              redesigned
                ? "flex flex-wrap items-center gap-2"
                : "flex items-center gap-2"
            }
          >
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {isUploading ? (
                <>
                  {redesigned ? null : (
                    <Loader2 className="mr-1.5 size-4 animate-spin" />
                  )}
                  {t("logoUploading")}
                </>
              ) : (
                <>
                  <Upload className="mr-1.5 size-4" />
                  {redesigned ? copy("logoUpload") : t("logoUpload")}
                </>
              )}
            </Button>
            {logoUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setLogoUrl(null)}
              >
                <X className="mr-1.5 size-4" />
                {t("logoRemove")}
              </Button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleLogoUpload}
          />
        </div>
      </div>
    </>
  );
  const identity = (
    <>
      <div className="space-y-2">
        <Label htmlFor="name">
          {redesigned ? copy("communityName") : t("communityName")}
        </Label>
        <Input
          id="name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          minLength={2}
          maxLength={100}
          required
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor="description">{t("description")}</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={COMMUNITY_DESCRIPTION_MAX}
          rows={4}
          aria-invalid={descriptionCannotBeRemoved || undefined}
          aria-describedby={
            descriptionCannotBeRemoved
              ? "community-description-hint community-description-error"
              : "community-description-hint"
          }
        />
        <p
          id="community-description-hint"
          className="text-muted-foreground text-sm"
        >
          {t("descriptionHint", { max: COMMUNITY_DESCRIPTION_MAX })}
        </p>
        {descriptionCannotBeRemoved && (
          <p
            id="community-description-error"
            role="status"
            className="text-destructive text-sm"
          >
            {copy("descriptionCannotBeRemoved")}
          </p>
        )}
      </div>
    </>
  );
  const policies = (
    <>
      <div className="space-y-2">
        <Label htmlFor="joinPolicy">
          {redesigned ? copy("joinPolicy") : t("joinPolicy")}
        </Label>
        <Select
          value={joinPolicy}
          onValueChange={(v) =>
            setJoinPolicy(v as "open" | "invite_only" | "approval_required")
          }
        >
          <SelectTrigger id="joinPolicy">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="open">{t("joinPolicyOpen")}</SelectItem>
            <SelectItem value="invite_only">
              {redesigned
                ? copy("joinPolicyInviteOnly")
                : t("joinPolicyInviteOnly")}
            </SelectItem>
            <SelectItem value="approval_required">
              {redesigned
                ? copy("joinPolicyApprovalRequired")
                : t("joinPolicyApprovalRequired")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="feedPostPolicy">
          {redesigned ? copy("feedPostPolicy") : t("feedPostPolicy")}
        </Label>
        <Select
          value={feedPostPolicy}
          onValueChange={(v) =>
            setFeedPostPolicy(v as "all_members" | "admins_only")
          }
        >
          <SelectTrigger id="feedPostPolicy">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all_members">
              {redesigned
                ? copy("feedPolicyAllMembers")
                : t("feedPolicyAllMembers")}
            </SelectItem>
            <SelectItem value="admins_only">
              {redesigned
                ? copy("feedPolicyAdminsOnly")
                : t("feedPolicyAdminsOnly")}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-2">
        <Label htmlFor="news-sector">{t("newsSector")}</Label>
        <p className="text-muted-foreground text-sm">
          {t("newsSectorDescription")}
        </p>
        <Select
          value={newsSector}
          onValueChange={(value) => setNewsSector(value as NewsSector)}
        >
          <SelectTrigger id="news-sector">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {NEWS_SECTORS.map((sector) => (
              <SelectItem key={sector} value={sector}>
                {sectors(sector)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div
        className={
          redesigned
            ? "border-border flex items-center justify-between gap-4 border-b py-3"
            : "flex items-center justify-between rounded-lg border p-4"
        }
      >
        <div className="space-y-0.5">
          <Label htmlFor="listed">
            {redesigned ? copy("listedInDirectory") : t("listedInDirectory")}
          </Label>
          <p className="text-muted-foreground text-sm">{listingDescription}</p>
        </div>
        <Switch
          id="listed"
          checked={isListedInDirectory}
          onCheckedChange={setIsListedInDirectory}
        />
      </div>
    </>
  );

  return (
    <form
      onSubmit={handleSubmit}
      className={redesigned ? "@container space-y-6" : "space-y-6"}
    >
      {redesigned ? (
        <>
          <div className="grid gap-x-8 gap-y-8 [@container(min-width:44rem)]:grid-cols-2">
            <section className="min-w-0 space-y-4">
              <SectionLabel>{copy("identity")}</SectionLabel>
              {identity}
            </section>
            <section className="min-w-0 space-y-4">
              <SectionLabel>{copy("policies")}</SectionLabel>
              {policies}
            </section>
          </div>
          <section className="space-y-4">
            <SectionLabel>{copy("images")}</SectionLabel>
            {images}
          </section>
          <SettingsSaveBar
            className="sticky bottom-[var(--shell-bottom-offset)] z-10"
            dirty={dirty}
            saved={feedback.saved}
            pending={updateMutation.isPending}
            error={updateMutation.isError}
            disabled={isUploading || isUploadingBanner}
            saveDisabled={descriptionCannotBeRemoved}
            label={copy("saveSettings")}
            onDiscard={discard}
          />
        </>
      ) : (
        <>
          {images}
          {identity}
          {policies}
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? (
              <>
                <Loader2 className="mr-2 size-4 animate-spin" />
                {t("saving")}
              </>
            ) : (
              t("saveSettings")
            )}
          </Button>
        </>
      )}
    </form>
  );
}
