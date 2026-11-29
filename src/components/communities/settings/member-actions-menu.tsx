"use client";

import { useRef } from "react";
import { useTranslations } from "next-intl";
import { Ellipsis, ShieldBan, UserMinus } from "lucide-react";
import { useConfirm } from "@/components/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function MemberActionsMenu({
  name,
  disabled,
  onRemove,
  onBan,
}: {
  name: string;
  disabled: boolean;
  onRemove: () => void;
  onBan: () => void;
}) {
  const copy = useTranslations("redesign.adminSettings.members");
  const manage = useTranslations("communities.manage");
  const confirm = useConfirm();
  const trigger = useRef<HTMLButtonElement>(null);
  const selection = useRef<"remove" | "ban" | null>(null);

  async function confirmAction(action: "remove" | "ban") {
    if (
      await confirm({
        title: copy(action, { name }),
        description: copy(action === "remove" ? "removeHint" : "banHint"),
        confirmLabel: manage(action),
        destructive: true,
        contentClassName: "settings-confirm",
        returnFocus: () => trigger.current,
      })
    ) {
      (action === "remove" ? onRemove : onBan)();
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={trigger}
          type="button"
          variant="outline"
          size="icon-sm"
          className="max-lg:size-11"
          aria-label={copy("actionsFor", { name })}
          disabled={disabled}
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        className="motion-reduce:animate-none"
        onCloseAutoFocus={(event) => {
          const action = selection.current;
          if (!action) return;
          event.preventDefault();
          selection.current = null;
          void confirmAction(action);
        }}
      >
        <DropdownMenuItem
          className="max-lg:min-h-11"
          onSelect={() => {
            selection.current = "remove";
          }}
        >
          <UserMinus aria-hidden />
          {manage("remove")}
        </DropdownMenuItem>
        <DropdownMenuItem
          variant="destructive"
          className="max-lg:min-h-11"
          onSelect={() => {
            selection.current = "ban";
          }}
        >
          <ShieldBan aria-hidden />
          {manage("ban")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
