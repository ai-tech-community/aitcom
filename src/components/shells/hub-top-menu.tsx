"use client";

import { useId } from "react";
import { Check, ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import type { ShellDestination, ShellNavGroup } from "./navigation";

const topItem =
  "focus-visible:ring-ring hover:text-foreground text-muted-foreground [&[aria-current]]:text-foreground [&[aria-current]]:font-semibold [&[aria-current]]:after:bg-foreground relative inline-flex min-h-11 items-center gap-1 rounded-sm px-2 text-sm font-medium whitespace-nowrap outline-none after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 focus-visible:ring-2 xl:px-3";

export function HubTopMenu({
  links,
  menus,
  current,
}: {
  links: readonly ShellDestination[];
  menus: readonly ShellNavGroup[];
  current?: string;
}) {
  const t = useTranslations("redesign.shell");
  const menuId = useId();

  return (
    <nav
      aria-label={t("hubNavigation")}
      data-hub-top-menu=""
      className="hidden items-center gap-1 lg:flex"
    >
      {links.map(({ href, label }) => (
        <Link
          key={href}
          href={href}
          aria-current={current === href ? "page" : undefined}
          className={topItem}
        >
          {label}
        </Link>
      ))}
      {menus.map(({ label, items }) => (
        <DropdownMenu key={label} modal={false}>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-current={
                items.some(({ href }) => href === current) || undefined
              }
              className={topItem}
            >
              {label}
              <ChevronDown className="size-3.5 shrink-0" aria-hidden />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="center"
            sideOffset={10}
            className="max-h-(--radix-dropdown-menu-content-available-height) w-84 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-1.5 motion-reduce:animate-none!"
          >
            {items.map(({ href, label: name, description, icon: Icon }) => (
              <DropdownMenuItem
                key={href}
                textValue={name}
                asChild
                className={cn(
                  "focus:bg-secondary focus:text-foreground min-h-11 cursor-pointer gap-2.5 px-2.5",
                  current === href && "bg-secondary",
                )}
              >
                <Link
                  href={href}
                  aria-current={current === href ? "page" : undefined}
                  aria-label={name}
                  aria-describedby={
                    description ? `${menuId}${href}` : undefined
                  }
                >
                  {Icon ? <Icon aria-hidden /> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{name}</span>
                    <span
                      id={`${menuId}${href}`}
                      className="text-muted-foreground block text-xs wrap-break-word whitespace-normal"
                    >
                      {description}
                    </span>
                  </span>
                  {current === href && <Check aria-hidden />}
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ))}
    </nav>
  );
}
