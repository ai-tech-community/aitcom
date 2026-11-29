"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { SettingsLoading } from "./settings-loading";
import { useSettingsExitWarning } from "./use-settings-exit-warning";
import { useConfirm } from "@/components/confirm-dialog";
import { Badge } from "@/components/ui/badge";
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
import { Copy, Loader2, Plus, Trash2 } from "lucide-react";
import { ErrorState } from "@/components/ui/error-state";
import { toast } from "sonner";
import {
  communityInvitePath,
  isExpiredInvite,
  isMaxedOutInvite,
} from "./invite-links";

interface InvitesSettingsProps {
  slug: string;
  joinPolicy: "open" | "invite_only" | "approval_required";
}

const EXPIRY_OPTIONS = [
  { value: "never", days: undefined },
  { value: "1day", days: 1 },
  { value: "7days", days: 7 },
  { value: "30days", days: 30 },
] as const;

export function InvitesSettings({ slug, joinPolicy }: InvitesSettingsProps) {
  const redesigned = isOpenCommunitiesEnabled();
  const labels = useTranslations("redesign.adminSettings.labels");
  const actions = useTranslations("redesign.adminSettings.actions");
  const copy = useTranslations("redesign.adminSettings.invites");
  const common = useTranslations("common");
  const t = useTranslations("communities.settings.invites");
  const tRoles = useTranslations("communities.roles");
  const utils = api.useUtils();
  const confirm = useConfirm();

  const [showForm, setShowForm] = useState(false);
  const [maxUses, setMaxUses] = useState("");
  const [expiresIn, setExpiresIn] = useState("never");
  const [lastCreatedCode, setLastCreatedCode] = useState<string | null>(null);

  const {
    data: invites = [],
    isLoading,
    isError,
    refetch,
  } = api.communities.getInviteLinks.useQuery({ slug });

  useSettingsExitWarning(showForm && (!!maxUses || expiresIn !== "never"));

  const createMutation = api.communities.createInviteLink.useMutation({
    onSuccess: (data) => {
      setLastCreatedCode(data.code);
      setShowForm(false);
      setMaxUses("");
      setExpiresIn("never");
      void utils.communities.getInviteLinks.invalidate();
    },
  });

  const revokeMutation = api.communities.revokeInviteLink.useMutation({
    onSuccess: () => {
      toast.success(t("revoked"));
      void utils.communities.getInviteLinks.invalidate();
    },
  });

  const handleCreate = () => {
    const option = EXPIRY_OPTIONS.find((o) => o.value === expiresIn);
    createMutation.mutate({
      slug,
      maxUses: maxUses ? parseInt(maxUses, 10) : undefined,
      expiresInDays: option?.days,
    });
  };

  const copyLink = (code: string) => {
    const link = `${window.location.origin}${communityInvitePath(code)}`;
    void navigator.clipboard.writeText(link);
    toast.success(t("linkCopied"));
  };

  return (
    <div className="space-y-6">
      <div
        className={
          redesigned
            ? "flex flex-wrap items-center justify-between gap-2"
            : "flex items-center justify-between"
        }
      >
        <h2
          id={redesigned ? "invite-heading" : undefined}
          className="font-community-heading text-lg font-semibold tracking-tight"
        >
          {redesigned ? labels("invites") : t("title")}
        </h2>
        {!showForm && (
          <Button
            id={redesigned ? "invite-form-toggle" : undefined}
            size="sm"
            onClick={() => setShowForm(true)}
          >
            <Plus className="mr-1.5 size-3.5" />
            {redesigned ? actions("inviteCreate") : t("create")}
          </Button>
        )}
      </div>

      {joinPolicy !== "invite_only" && (
        <div className="space-y-2 rounded-lg border p-4">
          <Label>{t("generalLink")}</Label>
          <p className="text-muted-foreground text-xs">
            {t("generalLinkDescription")}
          </p>
          <div className="flex items-center gap-2">
            <Input
              readOnly
              id={redesigned ? "general-invite-link" : undefined}
              aria-label={redesigned ? t("generalLink") : undefined}
              value={`${typeof window !== "undefined" ? window.location.origin : ""}${communityInvitePath(slug)}`}
              className="flex-1 text-sm"
            />
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                void navigator.clipboard.writeText(
                  `${window.location.origin}${communityInvitePath(slug)}`,
                );
                toast.success(t("linkCopied"));
              }}
            >
              <Copy className="mr-1.5 size-3.5" />
              {t("copyLink")}
            </Button>
          </div>
        </div>
      )}

      {/* Last created link */}
      {lastCreatedCode && (
        <div className="border-success/30 bg-success/15 flex items-center gap-2 rounded-lg border p-3">
          <Input
            id={redesigned ? "invite-title" : undefined}
            aria-label={redesigned ? labels("invites") : undefined}
            readOnly
            value={`${typeof window !== "undefined" ? window.location.origin : ""}${communityInvitePath(lastCreatedCode)}`}
            className="flex-1 text-sm"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => copyLink(lastCreatedCode)}
          >
            <Copy className="mr-1.5 size-3.5" />
            {t("copyLink")}
          </Button>
        </div>
      )}

      {/* Create form */}
      {showForm && (
        <div className="space-y-4 rounded-lg border p-4">
          <div className="space-y-2">
            <Label>{t("maxUses")}</Label>
            <Input
              type="number"
              id={redesigned ? "invite-max-uses" : undefined}
              aria-label={redesigned ? t("maxUses") : undefined}
              min={1}
              placeholder={t("unlimited")}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label>{t("expiresIn")}</Label>
            <Select value={expiresIn} onValueChange={setExpiresIn}>
              <SelectTrigger
                id={redesigned ? "invite-expires" : undefined}
                aria-label={redesigned ? t("expiresIn") : undefined}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="never">{t("never")}</SelectItem>
                <SelectItem value="1day">{t("1day")}</SelectItem>
                <SelectItem value="7days">{t("7days")}</SelectItem>
                <SelectItem value="30days">{t("30days")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              onClick={handleCreate}
              disabled={createMutation.isPending}
            >
              {!redesigned && createMutation.isPending && (
                <Loader2 className="mr-1.5 size-3.5 animate-spin" />
              )}
              {t("create")}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowForm(false)}
            >
              {redesigned ? common("cancel") : "Cancel"}
            </Button>
          </div>
        </div>
      )}

      {/* Invite list */}
      {isLoading ? (
        redesigned ? (
          <SettingsLoading />
        ) : (
          <div className="flex justify-center py-8">
            <Loader2 className="text-muted-foreground size-5 animate-spin" />
          </div>
        )
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : invites.length === 0 ? (
        <p className="text-muted-foreground py-8 text-center text-sm">
          {t("noInvites")}
        </p>
      ) : (
        <div className="divide-y rounded-lg border">
          {invites.map((invite) => {
            const expired = isExpiredInvite(invite.expiresAt);
            const maxedOut = isMaxedOutInvite(invite.useCount, invite.maxUses);
            const inactive = expired || maxedOut;

            return (
              <div
                key={invite.id}
                className={`flex items-center justify-between gap-4 p-4 ${redesigned ? (inactive ? "bg-muted/30 flex-wrap" : "flex-wrap") : inactive ? "opacity-50" : ""}`}
              >
                <div className="min-w-0 flex-1">
                  <div
                    className={
                      redesigned
                        ? "flex flex-wrap items-center gap-2"
                        : "flex items-center gap-2"
                    }
                  >
                    <code
                      className={
                        redesigned && inactive
                          ? "text-muted-foreground font-mono text-sm"
                          : "font-mono text-sm"
                      }
                    >
                      {invite.code}
                    </code>
                    {expired && (
                      <span
                        className={
                          redesigned
                            ? "text-muted-foreground text-xs font-medium"
                            : "text-destructive text-xs font-medium"
                        }
                      >
                        {t("expired")}
                      </span>
                    )}
                    {redesigned && maxedOut && (
                      <span className="text-muted-foreground text-xs font-medium">
                        {copy("usedUp")}
                      </span>
                    )}
                    {invite.role && (
                      <Badge
                        variant={
                          redesigned && inactive ? "outline" : "secondary"
                        }
                        className={
                          redesigned && inactive
                            ? "text-muted-foreground text-xs"
                            : "text-xs"
                        }
                      >
                        {tRoles(invite.role)}
                      </Badge>
                    )}
                    {invite.targetEmail && (
                      <span className="text-muted-foreground text-xs">
                        → {invite.targetEmail}
                      </span>
                    )}
                  </div>
                  <p className="text-muted-foreground mt-0.5 text-xs">
                    {invite.useCount} / {invite.maxUses ?? "∞"} uses
                    {invite.expiresAt && !expired && (
                      <>
                        {" "}
                        · Expires{" "}
                        {new Date(invite.expiresAt).toLocaleDateString()}
                      </>
                    )}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  {!inactive && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={redesigned ? t("copyLink") : undefined}
                      onClick={() => copyLink(invite.code)}
                    >
                      <Copy className="size-3.5" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="text-destructive hover:text-destructive"
                    aria-label={redesigned ? t("revoke") : undefined}
                    disabled={revokeMutation.isPending}
                    onClick={async () => {
                      if (
                        await confirm({
                          description: t("revokeConfirm"),
                          destructive: true,
                        })
                      ) {
                        revokeMutation.mutate({ slug, inviteId: invite.id });
                      }
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
