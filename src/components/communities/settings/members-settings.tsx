"use client";

import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { authClient } from "@/server/better-auth/client";
import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { getInitials } from "@/lib/avatar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ChevronDown,
  Copy,
  Loader2,
  Search,
  UserRoundPlus,
} from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { MemberActionsMenu } from "./member-actions-menu";
import { SettingsLoading } from "./settings-loading";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/ui/error-state";
import { toast } from "sonner";

interface MembersSettingsProps {
  slug: string;
  joinPolicy: "open" | "invite_only" | "approval_required";
  myRole: "owner" | "admin" | "moderator" | "member";
}

export function MembersSettings({
  slug,
  joinPolicy,
  myRole,
}: MembersSettingsProps) {
  const t = useTranslations("communities.settings.members");
  const format = useFormatter();
  const copy = useTranslations("redesign.adminSettings.members");
  const redesigned = isOpenCommunitiesEnabled();
  const tRoles = useTranslations("communities.roles");
  const tManage = useTranslations("communities.manage");
  const utils = api.useUtils();
  const confirm = useConfirm();
  const { data: session } = authClient.useSession();

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const query = useDebouncedValue(search.trim(), 250);
  const legacyActive = api.communities.getMembers.useQuery(
    { slug, limit: 50, status: "active" },
    { enabled: !redesigned },
  );
  const roster = api.communities.getMembers.useInfiniteQuery(
    { slug, limit: 50, status: "active", q: query || undefined },
    { enabled: redesigned, getNextPageParam: (page) => page.nextCursor },
  );
  const activeQuery = redesigned ? roster : legacyActive;
  const activeLoading = activeQuery.isLoading;
  const activeError = activeQuery.isError && (!redesigned || !activeQuery.data);
  const refetchActive = activeQuery.refetch;

  const {
    data: pendingData,
    isLoading: pendingLoading,
    isError: pendingError,
    refetch: refetchPending,
  } = api.communities.getMembers.useQuery(
    { slug, limit: 50, status: "pending_approval" },
    { enabled: joinPolicy === "approval_required" },
  );

  const {
    data: bannedData,
    isLoading: bannedLoading,
    isError: bannedError,
    refetch: refetchBanned,
  } = api.communities.getMembers.useQuery({
    slug,
    limit: 50,
    status: "banned",
  });

  const setRoleMutation = api.communities.setMemberRole.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(t("roleChanged"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const approveMutation = api.communities.approveRequest.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(t("approved"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const rejectMutation = api.communities.rejectRequest.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(t("rejected"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const removeMutation = api.communities.removeMember.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(tManage("memberRemoved"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const banMutation = api.communities.banMember.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(tManage("memberBanned"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const unbanMutation = api.communities.unbanMember.useMutation({
    onError: redesigned
      ? () => toast.error(tManage("settingsError"))
      : undefined,
    onSuccess: () => {
      toast.success(t("unbanned"));
      void utils.communities.getMembers.invalidate();
    },
  });

  const [addEmail, setAddEmail] = useState("");
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addEmail.trim());
  const [addRole, setAddRole] = useState<"admin" | "moderator" | "member">(
    "member",
  );
  const [roleLinkCode, setRoleLinkCode] = useState<string | null>(null);

  const addMemberMutation = api.communities.addMemberByEmail.useMutation({
    onSuccess: () => {
      toast.success(t("memberAdded"));
      setAddEmail("");
      setRoleLinkCode(null);
      void utils.communities.getMembers.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  const roleInviteMutation = api.communities.createRoleInvite.useMutation({
    onSuccess: (data) => {
      setRoleLinkCode(data.code);
    },
    onError: (e) => toast.error(e.message),
  });

  const canAddMembers = myRole === "owner" || myRole === "admin";

  const loadedMembers = roster.data?.pages.flatMap((page) => page.items) ?? [];
  const activeMembers = redesigned
    ? loadedMembers
    : (legacyActive.data?.items ?? []);
  const filteredMembers =
    redesigned && roleFilter !== "all"
      ? activeMembers.filter((member) => member.role === roleFilter)
      : activeMembers;
  const listClass = redesigned
    ? "divide-border divide-y border-y"
    : "divide-y rounded-lg border";
  const memberRowClass = redesigned
    ? "flex flex-wrap items-center justify-between gap-3 py-3"
    : "flex items-center justify-between gap-4 p-4";
  const actionClass = redesigned
    ? "flex flex-wrap items-center gap-2"
    : "flex shrink-0 items-center gap-2";
  const pendingFeedback = <SettingsLoading />;
  const pendingIcon = <Loader2 className="size-3.5 animate-spin" />;
  const pendingMembers = pendingData?.items ?? [];
  const bannedMembers = bannedData?.items ?? [];
  const rosterCount = (loaded: number, hasMore: boolean) =>
    copy(hasMore ? "partialCount" : "count", { count: loaded });

  const canManage = (targetRole: string) => {
    if (myRole === "owner") return targetRole !== "owner";
    if (myRole === "admin")
      return targetRole === "moderator" || targetRole === "member";
    return false;
  };

  const availableRoles = () => {
    if (myRole === "owner") return ["admin", "moderator", "member"] as const;
    if (myRole === "admin") return ["moderator", "member"] as const;
    return [] as const;
  };

  const addControls = (
    <div
      className={
        redesigned ? "space-y-3 pt-2 pb-4" : "space-y-3 rounded-lg border p-4"
      }
    >
      {!redesigned && <Label>{t("addMemberTitle")}</Label>}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          type="email"
          id={redesigned ? "add-member-email" : undefined}
          aria-label={redesigned ? copy("email") : undefined}
          placeholder={t("emailPlaceholder")}
          value={addEmail}
          onChange={(e) => setAddEmail(e.target.value)}
          className="flex-1"
        />
        <Select
          value={addRole}
          onValueChange={(r) =>
            setAddRole(r as "admin" | "moderator" | "member")
          }
        >
          <SelectTrigger
            id={redesigned ? "add-member-role" : undefined}
            aria-label={redesigned ? copy("role") : undefined}
            className="w-full sm:w-36"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {availableRoles().map((r) => (
              <SelectItem key={r} value={r}>
                {tRoles(r)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className={cn("flex gap-2", redesigned && "flex-wrap")}>
        <Button
          size="sm"
          disabled={!emailValid || addMemberMutation.isPending}
          onClick={() =>
            addMemberMutation.mutate({
              slug,
              email: addEmail,
              role: addRole,
            })
          }
        >
          {t("addButton")}
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={!emailValid || roleInviteMutation.isPending}
          onClick={() =>
            roleInviteMutation.mutate({
              slug,
              email: addEmail,
              role: addRole,
            })
          }
        >
          {t("generateLink")}
        </Button>
      </div>
      {roleLinkCode && (
        <div className="border-success/30 bg-success/15 flex items-center gap-2 rounded-md border p-2">
          <Input
            readOnly
            aria-label={redesigned ? copy("roleLink") : undefined}
            value={`${typeof window !== "undefined" ? window.location.origin : ""}/invite/${roleLinkCode}`}
            className="flex-1 text-sm"
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              void navigator.clipboard.writeText(
                `${window.location.origin}/invite/${roleLinkCode}`,
              );
              toast.success(t("linkCopied"));
            }}
          >
            <Copy className="mr-1.5 size-3.5" />
            {t("copyLink")}
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-community-heading text-lg font-semibold tracking-tight">
          {tManage("members")}
        </h2>
      </div>

      {canAddMembers &&
        (redesigned ? (
          <Collapsible className="border-border border-y">
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                id="add-member-toggle"
                className="group min-h-11 w-full justify-start px-2"
              >
                <UserRoundPlus aria-hidden />
                {t("addMemberTitle")}
                <ChevronDown
                  aria-hidden
                  className="ms-auto group-aria-expanded:rotate-180"
                />
              </Button>
            </CollapsibleTrigger>
            <CollapsibleContent
              forceMount
              data-settings-disclosure="add-member-toggle"
              className="data-[state=closed]:hidden"
            >
              {addControls}
            </CollapsibleContent>
          </Collapsible>
        ) : (
          addControls
        ))}

      <Tabs defaultValue="active">
        <TabsList
          variant={redesigned ? "line" : "default"}
          className={
            redesigned
              ? "border-border !h-auto w-full flex-wrap justify-start border-b"
              : undefined
          }
        >
          <TabsTrigger value="active">
            {t("activeTab")}
            {redesigned
              ? !search.trim() &&
                !query &&
                roster.data &&
                rosterCount(activeMembers.length, roster.hasNextPage)
              : ` (${activeMembers.length})`}
          </TabsTrigger>
          {joinPolicy === "approval_required" && (
            <TabsTrigger
              value="pending"
              data-settings-anchor={
                redesigned ? "member-pending-tab" : undefined
              }
            >
              {t("pendingTab")}
              {redesigned
                ? pendingData &&
                  rosterCount(pendingMembers.length, !!pendingData.nextCursor)
                : ` (${pendingMembers.length})`}
            </TabsTrigger>
          )}
          <TabsTrigger
            value="banned"
            data-settings-anchor={redesigned ? "member-banned-tab" : undefined}
          >
            {t("bannedTab")}
            {redesigned
              ? bannedData &&
                rosterCount(bannedMembers.length, !!bannedData.nextCursor)
              : ` (${bannedMembers.length})`}
          </TabsTrigger>
        </TabsList>

        {/* Active members */}
        <TabsContent
          value="active"
          className={redesigned ? "space-y-3 pt-2" : undefined}
        >
          {redesigned && (
            <>
              <div className="group/member-search flex flex-wrap items-center gap-2">
                <div className="relative min-w-40 flex-1">
                  <Search
                    aria-hidden
                    className="text-muted-foreground pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2"
                  />
                  <Input
                    className="ps-9"
                    type="search"
                    id="member-search"
                    maxLength={100}
                    aria-describedby="member-action-hint"
                    aria-label={copy("search")}
                    placeholder={copy("search")}
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                  />
                </div>
                <Select value={roleFilter} onValueChange={setRoleFilter}>
                  <SelectTrigger
                    id="member-role-filter"
                    aria-label={copy("roleFilter")}
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <SelectItem value="all" className="max-lg:min-h-11">
                      {copy("allRoles")}
                    </SelectItem>
                    {(["owner", "admin", "moderator", "member"] as const).map(
                      (role) => (
                        <SelectItem
                          key={role}
                          value={role}
                          className="max-lg:min-h-11"
                        >
                          {tRoles(role)}
                        </SelectItem>
                      ),
                    )}
                  </SelectContent>
                </Select>
                <p
                  id="member-action-hint"
                  className="text-muted-foreground hidden w-full text-sm group-has-[[data-settings-focus]]/member-search:block"
                >
                  {copy("actionHint")}
                </p>
              </div>
              {roleFilter !== "all" && roster.hasNextPage && (
                <p className="text-muted-foreground text-sm" role="status">
                  {copy("loadedRoleFilter")}
                </p>
              )}
              {myRole === "admin" && (
                <p className="text-muted-foreground text-sm">
                  {copy("ownerRole")}
                </p>
              )}
            </>
          )}
          {activeLoading ? (
            redesigned ? (
              pendingFeedback
            ) : (
              <div className="flex justify-center py-8">
                <Loader2 className="text-muted-foreground size-5 animate-spin" />
              </div>
            )
          ) : activeError ? (
            <ErrorState onRetry={refetchActive} />
          ) : activeMembers.length === 0 && (!redesigned || !search) ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {tManage("noMembers")}
            </p>
          ) : filteredMembers.length === 0 ? (
            <EmptyState
              title={copy("emptyFilter")}
              action={
                <Button
                  variant="outline"
                  onClick={() => {
                    setSearch("");
                    setRoleFilter("all");
                  }}
                >
                  {copy("clearFilters")}
                </Button>
              }
            />
          ) : (
            <div className={listClass}>
              {filteredMembers.map((member) => {
                const isSelf = member.userId === session?.user?.id;
                const showActions = !isSelf && canManage(member.role);

                return (
                  <div
                    key={member.userId}
                    className={cn(memberRowClass, redesigned && "flex-nowrap")}
                  >
                    <div
                      className={cn(
                        "flex items-center gap-3",
                        redesigned && "min-w-0",
                      )}
                    >
                      <Avatar>
                        {member.image ? (
                          <AvatarImage
                            src={member.image}
                            alt={member.displayName ?? ""}
                          />
                        ) : null}
                        <AvatarFallback>
                          {getInitials(member.displayName ?? "?")}
                        </AvatarFallback>
                      </Avatar>
                      <div>
                        <p
                          dir={redesigned ? "auto" : undefined}
                          className={cn(
                            "text-sm font-medium",
                            redesigned && "wrap-anywhere",
                          )}
                        >
                          {member.displayName ??
                            (redesigned ? copy("person") : "Member")}
                        </p>
                        {(!redesigned || !showActions) && (
                          <Badge variant="secondary" className="mt-0.5 text-xs">
                            {tRoles(member.role)}
                          </Badge>
                        )}
                        {redesigned && member.joinedAt && (
                          <time
                            dateTime={member.joinedAt.toISOString()}
                            className="text-muted-foreground mt-0.5 block text-xs"
                          >
                            {copy("joined", {
                              date: format.dateTime(member.joinedAt, {
                                dateStyle: "medium",
                              }),
                            })}
                          </time>
                        )}
                      </div>
                    </div>

                    {showActions && (
                      <div
                        className={cn(actionClass, redesigned && "shrink-0")}
                      >
                        <Select
                          value={member.role}
                          disabled={redesigned && setRoleMutation.isPending}
                          onValueChange={(role) =>
                            setRoleMutation.mutate({
                              slug,
                              userId: member.userId,
                              role: role as "admin" | "moderator" | "member",
                            })
                          }
                        >
                          <SelectTrigger
                            aria-label={
                              redesigned
                                ? copy("roleFor", {
                                    name: member.displayName ?? copy("person"),
                                  })
                                : undefined
                            }
                            className={cn(
                              "h-8 w-32 text-xs",
                              redesigned && "max-sm:w-28",
                            )}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {availableRoles().map((r) => (
                              <SelectItem key={r} value={r}>
                                {tRoles(r)}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {redesigned ? (
                          <MemberActionsMenu
                            name={member.displayName ?? copy("person")}
                            disabled={
                              removeMutation.isPending || banMutation.isPending
                            }
                            onRemove={() =>
                              removeMutation.mutate({
                                slug,
                                userId: member.userId,
                              })
                            }
                            onBan={() =>
                              banMutation.mutate({
                                slug,
                                userId: member.userId,
                              })
                            }
                          />
                        ) : (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={removeMutation.isPending}
                              onClick={async () => {
                                if (
                                  await confirm({
                                    description: tManage("removeConfirm"),
                                    destructive: true,
                                  })
                                ) {
                                  removeMutation.mutate({
                                    slug,
                                    userId: member.userId,
                                  });
                                }
                              }}
                            >
                              {tManage("remove")}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={banMutation.isPending}
                              onClick={async () => {
                                if (
                                  await confirm({
                                    description: tManage("banConfirm"),
                                    destructive: true,
                                  })
                                ) {
                                  banMutation.mutate({
                                    slug,
                                    userId: member.userId,
                                  });
                                }
                              }}
                            >
                              {tManage("ban")}
                            </Button>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {redesigned && roster.isFetchNextPageError && (
            <p role="alert" className="text-destructive text-sm">
              {tManage("settingsError")}
            </p>
          )}
          {redesigned && roster.hasNextPage && (
            <Button
              variant="outline"
              disabled={roster.isFetchingNextPage}
              onClick={() => void roster.fetchNextPage()}
            >
              {copy("loadMore")}
            </Button>
          )}
        </TabsContent>

        {/* Pending members */}
        {joinPolicy === "approval_required" && (
          <TabsContent value="pending">
            {/* supplementary tab — hide on error (No-Silent-Failure) */}
            {pendingError ? (
              redesigned ? (
                <ErrorState onRetry={refetchPending} />
              ) : null
            ) : pendingLoading ? (
              redesigned ? (
                pendingFeedback
              ) : (
                <div className="flex justify-center py-8">
                  <Loader2 className="text-muted-foreground size-5 animate-spin" />
                </div>
              )
            ) : pendingMembers.length === 0 ? (
              <p className="text-muted-foreground py-8 text-center text-sm">
                {t("noPending")}
              </p>
            ) : (
              <div className={listClass}>
                {pendingMembers.map((member) => (
                  <div key={member.userId} className={memberRowClass}>
                    <div
                      className={cn(
                        "flex items-center gap-3",
                        redesigned && "min-w-0",
                      )}
                    >
                      <Avatar>
                        {member.image ? (
                          <AvatarImage
                            src={member.image}
                            alt={member.displayName ?? ""}
                          />
                        ) : null}
                        <AvatarFallback>
                          {getInitials(member.displayName ?? "?")}
                        </AvatarFallback>
                      </Avatar>
                      <p
                        dir={redesigned ? "auto" : undefined}
                        className={cn(
                          "text-sm font-medium",
                          redesigned && "wrap-anywhere",
                        )}
                      >
                        {member.displayName ??
                          (redesigned ? copy("person") : "Member")}
                      </p>
                    </div>
                    <div className={actionClass}>
                      <Button
                        size="sm"
                        disabled={approveMutation.isPending}
                        onClick={async () => {
                          if (
                            await confirm({ description: t("approveConfirm") })
                          ) {
                            approveMutation.mutate({
                              slug,
                              userId: member.userId,
                            });
                          }
                        }}
                      >
                        {approveMutation.isPending
                          ? redesigned
                            ? t("approve")
                            : pendingIcon
                          : t("approve")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        disabled={rejectMutation.isPending}
                        onClick={async () => {
                          if (
                            await confirm({
                              description: t("rejectConfirm"),
                              destructive: true,
                            })
                          ) {
                            rejectMutation.mutate({
                              slug,
                              userId: member.userId,
                            });
                          }
                        }}
                      >
                        {rejectMutation.isPending
                          ? redesigned
                            ? t("reject")
                            : pendingIcon
                          : t("reject")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        )}

        {/* Banned members */}
        <TabsContent value="banned">
          {/* supplementary tab — hide on error (No-Silent-Failure) */}
          {bannedError ? (
            redesigned ? (
              <ErrorState onRetry={refetchBanned} />
            ) : null
          ) : bannedLoading ? (
            redesigned ? (
              pendingFeedback
            ) : (
              <div className="flex justify-center py-8">
                <Loader2 className="text-muted-foreground size-5 animate-spin" />
              </div>
            )
          ) : bannedMembers.length === 0 ? (
            <p className="text-muted-foreground py-8 text-center text-sm">
              {t("noBanned")}
            </p>
          ) : (
            <div className={listClass}>
              {bannedMembers.map((member) => (
                <div key={member.userId} className={memberRowClass}>
                  <div
                    className={cn(
                      "flex items-center gap-3",
                      redesigned && "min-w-0",
                    )}
                  >
                    <Avatar>
                      {member.image ? (
                        <AvatarImage
                          src={member.image}
                          alt={member.displayName ?? ""}
                        />
                      ) : null}
                      <AvatarFallback>
                        {getInitials(member.displayName ?? "?")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <p
                        dir={redesigned ? "auto" : undefined}
                        className={cn(
                          "text-sm font-medium",
                          redesigned && "wrap-anywhere",
                        )}
                      >
                        {member.displayName ??
                          (redesigned ? copy("person") : "Member")}
                      </p>
                      <Badge variant="destructive" className="mt-0.5 text-xs">
                        {redesigned ? t("bannedTab") : "Banned"}
                      </Badge>
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={unbanMutation.isPending}
                    onClick={async () => {
                      if (await confirm({ description: t("unbanConfirm") })) {
                        unbanMutation.mutate({ slug, userId: member.userId });
                      }
                    }}
                  >
                    {unbanMutation.isPending
                      ? redesigned
                        ? t("unban")
                        : pendingIcon
                      : t("unban")}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}
