"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { EmptyState } from "@/components/ui/empty-state";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AlertTriangle, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useRouter } from "@/i18n/navigation";
import { Skeleton } from "@/components/ui/skeleton";
import { ErrorState } from "@/components/ui/error-state";

interface OwnershipSettingsProps {
  slug: string;
}

export function OwnershipSettings({ slug }: OwnershipSettingsProps) {
  const t = useTranslations("communities.settings.ownership");
  const copy = useTranslations("redesign.adminSettings.ownership");
  const roleCopy = useTranslations("communities.roles");
  const redesigned = isOpenCommunitiesEnabled();
  const utils = api.useUtils();
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const transferButton = useRef<HTMLButtonElement>(null);
  const [typedName, setTypedName] = useState("");
  const { data: communityName } = api.communities.getMyCommunities.useQuery(
    undefined,
    {
      // The settings layout already loads this membership.
      enabled: false,
      select: (memberships) =>
        memberships.find((membership) => membership.slug === slug)?.name,
    },
  );
  const nameMatches = !!communityName && typedName === communityName;

  const {
    data: membersData,
    isLoading: membersLoading,
    isError: membersError,
    refetch: refetchMembers,
  } = api.communities.getMembers.useQuery({
    slug,
    limit: 50,
    status: "active",
  });

  const transferMutation = api.communities.transferOwnership.useMutation({
    onSuccess: () => {
      if (redesigned) setConfirmOpen(false);
      toast.success(t("transferred"));
      void utils.communities.getMyCommunities.invalidate();
      void utils.communities.getMembers.invalidate();
      router.push(`/communities/${slug}` as never);
    },
  });

  const members = (membersData?.items ?? []).filter(
    (m) => m.userId !== session?.user?.id,
  );

  const selectedMember = members.find((m) => m.userId === selectedUserId);

  const handleTransfer = () => {
    if (!selectedUserId || (redesigned && !nameMatches)) return;
    transferMutation.mutate({ slug, userId: selectedUserId });
    if (!redesigned) setConfirmOpen(false);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2
          id={redesigned ? "ownership-title" : undefined}
          className="font-community-heading text-lg font-semibold tracking-tight"
        >
          {redesigned ? copy("title") : t("title")}
        </h2>
        <p className="text-muted-foreground text-sm">{t("description")}</p>
      </div>

      <div
        className={cn(
          "flex items-start gap-3 rounded-lg border p-4",
          redesigned
            ? "border-destructive/40 bg-background"
            : "border-warning/30 bg-warning/15",
        )}
      >
        <AlertTriangle
          className={cn(
            "mt-0.5 size-5 shrink-0",
            redesigned ? "text-destructive" : "text-warning",
          )}
          aria-hidden
        />
        <p className={cn("text-sm", !redesigned && "text-warning")}>
          {t("warning")}
        </p>
      </div>

      {membersLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-9 w-full max-w-sm" />
          <Skeleton className="h-9 w-32" />
        </div>
      ) : membersError ? (
        <ErrorState onRetry={refetchMembers} />
      ) : redesigned && members.length === 0 ? (
        <EmptyState
          title={copy("empty")}
          description={copy("emptyHint")}
          className="items-start px-0 py-4 text-start"
        />
      ) : (
        // Empty (no transferable members) falls through to the Select's
        // placeholder; the transfer button stays disabled (No-Silent-Failure:
        // loading + error are distinct above).
        <div className="space-y-4">
          <Select value={selectedUserId} onValueChange={setSelectedUserId}>
            <SelectTrigger
              id={redesigned ? "ownership-recipient" : undefined}
              aria-label={redesigned ? copy("recipient") : undefined}
              className="w-full max-w-sm"
            >
              <SelectValue placeholder={t("selectMember")} />
            </SelectTrigger>
            <SelectContent>
              {members.map((member) => (
                <SelectItem key={member.userId} value={member.userId}>
                  {member.displayName ??
                    (redesigned ? roleCopy("member") : "Member")}{" "}
                  ({redesigned ? roleCopy(member.role) : member.role})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            ref={transferButton}
            variant="destructive"
            disabled={
              !selectedUserId ||
              transferMutation.isPending ||
              (redesigned && !communityName)
            }
            onClick={() => {
              if (redesigned) setTypedName("");
              setConfirmOpen(true);
            }}
          >
            {redesigned ? copy("title") : t("transfer")}
          </Button>
        </div>
      )}

      <Dialog
        open={confirmOpen}
        onOpenChange={(open) => {
          if (redesigned && transferMutation.isPending) return;
          if (redesigned && !open) transferMutation.reset();
          setConfirmOpen(open);
        }}
      >
        <DialogContent
          onCloseAutoFocus={
            redesigned
              ? (event) => {
                  event.preventDefault();
                  transferButton.current?.focus();
                }
              : undefined
          }
          className={
            redesigned
              ? "settings-controls settings-confirm motion-reduce:animate-none [&_button]:min-h-11"
              : undefined
          }
        >
          <DialogHeader className={redesigned ? "pe-8 text-start" : undefined}>
            <DialogTitle>
              {redesigned ? copy("title") : t("confirmTitle")}
            </DialogTitle>
            <DialogDescription>
              {redesigned
                ? copy("confirmDescription", {
                    name: selectedMember?.displayName ?? roleCopy("member"),
                  })
                : t("confirmDescription", {
                    name: selectedMember?.displayName ?? "this member",
                  })}
            </DialogDescription>
          </DialogHeader>
          {redesigned && (
            <div className="space-y-2">
              <Label htmlFor="ownership-confirm-name">{copy("typeName")}</Label>
              <p
                id="ownership-community-name"
                dir="auto"
                className="text-sm font-semibold"
              >
                {communityName}
              </p>
              <Input
                id="ownership-confirm-name"
                aria-describedby="ownership-community-name"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={typedName}
                onChange={(event) => setTypedName(event.target.value)}
                disabled={transferMutation.isPending}
                className="min-h-11"
              />
            </div>
          )}
          {redesigned && transferMutation.isError && (
            <p role="alert" className="text-destructive text-sm">
              {copy("error")}
            </p>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              disabled={redesigned && transferMutation.isPending}
              onClick={() => {
                if (redesigned) transferMutation.reset();
                setConfirmOpen(false);
              }}
            >
              {redesigned ? copy("cancel") : "Cancel"}
            </Button>
            <Button
              variant="destructive"
              onClick={handleTransfer}
              disabled={
                transferMutation.isPending || (redesigned && !nameMatches)
              }
            >
              {!redesigned && transferMutation.isPending && (
                <Loader2 className="mr-2 size-4 animate-spin" />
              )}
              {redesigned && transferMutation.isPending
                ? copy("pending")
                : redesigned
                  ? copy("confirmButton")
                  : t("confirmButton")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
