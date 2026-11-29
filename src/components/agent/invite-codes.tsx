"use client";

import { useTranslations } from "next-intl";
import { BuilderCopy } from "@/components/builder/builder-code";
import { builderControl } from "@/components/builder/builder-ui";
import { api } from "@/trpc/react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { SectionLabel } from "@/components/ui/section-label";
import { Skeleton } from "@/components/ui/skeleton";
import { CopyButton } from "@/components/agent/shared";
import { cn } from "@/lib/utils";

export function InviteCodes({
  redesigned = false,
}: { redesigned?: boolean } = {}) {
  const t = useTranslations("agent");
  const invite = useTranslations("redesign.builder.inviteCodes");
  const {
    data: codes,
    refetch,
    isLoading,
    isError,
  } = api.agentManagement.listInviteCodes.useQuery();
  const generateCode = api.agentManagement.generateInviteCode.useMutation({
    onSuccess: () => void refetch(),
  });

  return (
    <div className="border-border bg-card rounded-xl border p-6">
      <div className="border-border border-b pb-4">
        <div
          className={cn(
            "flex items-center justify-between",
            redesigned && "flex-wrap gap-2",
          )}
        >
          <SectionLabel bordered={false}>
            {redesigned ? invite("title") : t("sectionInviteCodes")}
          </SectionLabel>
          <Button
            variant="outline"
            size="sm"
            className={
              redesigned ? builderControl : "font-mono text-xs tracking-wider"
            }
            onClick={() => generateCode.mutate()}
            disabled={generateCode.isPending}
          >
            {redesigned
              ? invite(generateCode.isPending ? "generating" : "generate")
              : generateCode.isPending
                ? "..."
                : "GENERATE CODE"}
          </Button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {redesigned && isLoading && (
          <div role="status">
            <span className="sr-only">{invite("loading")}</span>
            <Skeleton
              aria-hidden
              className="h-14 w-full motion-reduce:animate-none"
            />
          </div>
        )}
        {redesigned && isError && (
          <div className="flex flex-wrap items-center gap-2">
            <p role="alert" className="text-destructive text-sm">
              {invite("loadFailed")}
            </p>
            <Button
              variant="outline"
              size="sm"
              className={builderControl}
              onClick={() => void refetch()}
            >
              {invite("retry")}
            </Button>
          </div>
        )}
        {redesigned && generateCode.isError && (
          <p role="alert" className="text-destructive text-sm">
            {invite("generateFailed")}
          </p>
        )}
        {codes && codes.length > 0 && (
          <div className="space-y-2">
            {codes.slice(0, 5).map((code) => (
              <div
                key={code.id}
                className={cn(
                  "border-border bg-secondary/50 flex items-center justify-between rounded border px-3 py-2",
                  redesigned && "flex-wrap gap-2",
                )}
              >
                <div className="flex items-center gap-2">
                  <code className="font-mono text-sm font-medium">
                    {code.code}
                  </code>
                  <Badge
                    variant={
                      code.status === "active"
                        ? "success"
                        : code.status === "used"
                          ? "info"
                          : "secondary"
                    }
                    className={
                      redesigned
                        ? "font-sans text-xs"
                        : "font-mono text-xs tracking-wider"
                    }
                  >
                    {redesigned
                      ? invite(`status.${code.status}`)
                      : code.status.toUpperCase()}
                  </Badge>
                </div>
                {code.status === "active" &&
                  (redesigned ? (
                    <BuilderCopy value={code.code} label={code.code} />
                  ) : (
                    <CopyButton text={code.code} />
                  ))}
              </div>
            ))}
          </div>
        )}

        <p
          className={
            redesigned
              ? "text-muted-foreground text-sm"
              : "text-muted-foreground/60 text-xs"
          }
        >
          {redesigned
            ? invite("expiry")
            : "Invite codes expire after 24 hours. Give the code to your AI agent for instant activation."}
        </p>
      </div>
    </div>
  );
}
