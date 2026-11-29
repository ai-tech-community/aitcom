import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export const EDITORIAL_CONTROLS =
  "[&_[data-slot=button]]:min-h-11 [&_[data-slot=input]]:min-h-11 sm:[&_[data-slot=button]]:min-h-0 sm:[&_[data-slot=input]]:min-h-0";

export function EditorialHeader({
  backHref,
  backLabel,
  title,
  children,
}: {
  backHref: string;
  backLabel: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex min-w-0 flex-col items-start gap-3 border-b pb-6">
      <Button variant="ghost" size="sm" asChild>
        <Link href={backHref} className="-ml-2 max-w-full whitespace-normal">
          <ArrowLeft aria-hidden="true" />
          {backLabel}
        </Link>
      </Button>
      <h1 className="font-community-heading text-3xl leading-tight font-semibold tracking-tight text-balance [overflow-wrap:anywhere] sm:text-4xl">
        {title}
      </h1>
      {children}
    </header>
  );
}
