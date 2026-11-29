"use client";

import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { useInitialAuthUser } from "@/components/auth/session-provider";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LIVE_INVESTIGATION_PATH } from "@/lib/investigations/datacenter-flag-method";
import { isReservedDatacenterSlug } from "@/lib/investigations/datacenter-investigation-routes";
import { slugify } from "@/lib/text-utils";
import { authClient } from "@/server/better-auth/client";
import { api } from "@/trpc/react";

type Operator = { id: string; canonicalName: string };

export function AddFacilityAction() {
  const t = useTranslations("redesign.hubExtras.facilities");
  const locale = useLocale();
  const pathname = usePathname();
  const initialUser = useInitialAuthUser();
  const { data: session } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const router = useRouter();
  const label = (
    <>
      <Plus aria-hidden />
      {t("add")}
    </>
  );

  if (pathname !== LIVE_INVESTIGATION_PATH) return null;

  if (!initialUser?.id && !session?.user?.id) {
    const redirect = encodeURIComponent(`/${locale}${LIVE_INVESTIGATION_PATH}`);
    return (
      <Button asChild>
        <Link href={`/auth/signin?redirect=${redirect}`}>{label}</Link>
      </Button>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button onClick={() => setSubmitted(false)}>{label}</Button>
      </DialogTrigger>
      <span role="status" className="text-muted-foreground text-sm">
        {submitted ? t("submitted") : null}
      </span>
      <DialogContent
        overlayClassName="motion-reduce:animate-none!"
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto motion-reduce:animate-none! sm:max-w-lg [&>[data-slot=dialog-close]]:grid [&>[data-slot=dialog-close]]:size-11 [&>[data-slot=dialog-close]]:place-items-center"
      >
        <DialogHeader className="pr-11">
          <DialogTitle>{t("add")}</DialogTitle>
          <DialogDescription>{t("purpose")}</DialogDescription>
        </DialogHeader>
        {open && (
          <FacilityForm
            onSaved={() => {
              setOpen(false);
              setSubmitted(true);
              router.refresh();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function FacilityForm({ onSaved }: { onSaved: () => void }) {
  const t = useTranslations("redesign.hubExtras.facilities");
  const [query, setQuery] = useState("");
  const [operator, setOperator] = useState<Operator | null>(null);
  const [error, setError] = useState<
    "invalidName" | "duplicate" | "failed" | null
  >(null);
  const search = api.datacenters.searchBrands.useQuery(
    { q: query.trim(), limit: 8 },
    { enabled: query.trim().length >= 2 && !operator },
  );
  const submit = api.datacenters.submit.useMutation({
    onSuccess: onSaved,
    onError: (failure) =>
      setError(failure.data?.code === "CONFLICT" ? "duplicate" : "failed"),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!operator || submit.isPending) return;
    const form = new FormData(event.currentTarget);
    const field = (key: string) => {
      const value = form.get(key);
      return typeof value === "string" ? value.trim() : "";
    };
    const name = field("name");
    const slug = slugify(name);
    if (name.length < 2 || slug.length < 2 || isReservedDatacenterSlug(slug)) {
      setError("invalidName");
      return;
    }
    setError(null);
    submit.mutate({
      name,
      slug,
      operatorBrandId: operator.id,
      country: field("country").toUpperCase(),
      lat: Number(form.get("latitude")),
      lng: Number(form.get("longitude")),
      sources: [{ url: field("source") }],
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      <label className="block space-y-1.5 text-sm font-medium">
        <span>{t("name")}</span>
        <Input
          name="name"
          className="min-h-11"
          required
          minLength={2}
          maxLength={200}
        />
      </label>
      <div className="space-y-1.5">
        <label className="block space-y-1.5 text-sm font-medium">
          <span>{t("operator")}</span>
          <Input
            className="min-h-11"
            value={operator?.canonicalName ?? query}
            maxLength={80}
            onChange={(event) => {
              setQuery(event.target.value);
              setOperator(null);
            }}
            required
          />
        </label>
        {operator ? (
          <p role="status" className="text-muted-foreground text-sm">
            {t("selected", { name: operator.canonicalName })}
          </p>
        ) : query.trim().length >= 2 ? (
          search.isPending ? (
            <Skeleton className="h-11 w-full" />
          ) : search.isError ? (
            <Button
              variant="outline"
              type="button"
              onClick={() => void search.refetch()}
            >
              {t("retrySearch")}
            </Button>
          ) : search.data?.length ? (
            <ul
              aria-label={t("matches")}
              className="border-border max-h-36 overflow-y-auto rounded-md border"
            >
              {search.data.map((result) => (
                <li key={result.id}>
                  <Button
                    type="button"
                    variant="ghost"
                    className="min-h-11 w-full justify-start"
                    onClick={() => setOperator(result)}
                  >
                    {result.canonicalName}
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <p role="status" className="text-muted-foreground text-sm">
              {t("noOperators")}
            </p>
          )
        ) : (
          <p className="text-muted-foreground text-sm">{t("operatorHint")}</p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1.5 text-sm font-medium">
          <span>{t("latitude")}</span>
          <Input
            name="latitude"
            className="min-h-11"
            type="number"
            min={-90}
            max={90}
            step="any"
            required
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium">
          <span>{t("longitude")}</span>
          <Input
            name="longitude"
            className="min-h-11"
            type="number"
            min={-180}
            max={180}
            step="any"
            required
          />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>{t("country")}</span>
        <Input
          name="country"
          className="min-h-11"
          pattern="[A-Za-z]{2}"
          maxLength={2}
          required
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium">
        <span>{t("source")}</span>
        <Input
          name="source"
          className="min-h-11"
          type="url"
          pattern="https?://.+"
          required
        />
      </label>
      {error && (
        <p role="alert" className="text-destructive text-sm">
          {t(error)}
        </p>
      )}
      <Button
        type="submit"
        className="min-h-11"
        disabled={!operator || submit.isPending}
      >
        {submit.isPending ? t("submitting") : t("submit")}
      </Button>
    </form>
  );
}
