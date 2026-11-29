"use client";
import { ArrowLeft, ShoppingBag } from "lucide-react";
import { useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { api } from "@/trpc/react";
import { useViewerSignedIn } from "@/components/communities/use-community-join";
import {
  ExtraEmpty,
  ExtraHeading,
  ExtraLoading,
  extraControls,
} from "@/components/communities/extras/extra-page";
import { isOpenCommunitiesEnabled } from "@/lib/communities/redesign-flag";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";
import { authClient } from "@/server/better-auth/client";
import { OfferPurchaseView } from "./offer-purchase-view";

type CommunityOffersProps = {
  slug: string;
  offerId?: string;
  orderId?: string;
};

export function CommunityOffers(props: CommunityOffersProps) {
  return isOpenCommunitiesEnabled() ? (
    <OffersWithSession {...props} />
  ) : (
    <OfferCatalog {...props} />
  );
}

function OffersWithSession(props: CommunityOffersProps) {
  const { data: session } = authClient.useSession();
  return (
    <OfferCatalog {...props} redesign receiptEmail={session?.user.email} />
  );
}

function OfferCatalog({
  slug,
  offerId,
  orderId,
  redesign = false,
  receiptEmail,
}: CommunityOffersProps & {
  redesign?: boolean;
  receiptEmail?: string;
}) {
  const t = useTranslations("payments"),
    locale = useLocale();
  const extra = useTranslations("redesign.communityExtras");
  const entry = useTranslations("redesign.join.checkout");
  const signedIn = useViewerSignedIn();
  const query = api.communityPayments.publicOffers.useQuery({ slug });
  const status = api.communityPayments.orderStatus.useQuery(
    { orderId: orderId ?? "", offerId: offerId ?? "" },
    {
      enabled: !!orderId && !!offerId,
      refetchInterval: (query) =>
        query.state.data?.status === "pending" ? 5000 : false,
    },
  );
  const checkout = api.communityPayments.checkout.useMutation();
  const requestKeys = useRef(new Map<string, string>());

  const data = query.isError ? undefined : query.data;
  const offers =
    data?.offers.filter((offer) => !offerId || offer.id === offerId) ?? [];
  if (!redesign && query.isPending) return <Spinner className="size-6" />;
  if (!redesign && query.isError)
    return <ErrorState onRetry={() => void query.refetch()} />;

  const paymentStatus = status.data?.status;
  const refundRequired = status.data?.fulfillment === "refund_required";
  const purchaseFulfilled =
    paymentStatus === "paid" && status.data?.fulfillment === "fulfilled";
  const paymentMessage = status.isError
    ? t("loadFailed")
    : paymentStatus
      ? t(paymentStatus)
      : redesign && !status.isPending
        ? entry("statusUnavailable")
        : t("pending");
  const paymentHelp = refundRequired
    ? t("refundRequired")
    : redesign && (status.isError || (!status.isPending && !paymentStatus))
      ? entry("statusHelp")
      : redesign && (paymentStatus === "failed" || paymentStatus === "expired")
        ? entry("paymentFailed")
        : redesign && paymentStatus === "refund_pending"
          ? entry("refundPending")
          : paymentStatus === "paid"
            ? t("thankYou")
            : paymentStatus === "refunded"
              ? t("refundComplete")
              : t("fulfillmentPending");
  const openCommunity =
    redesign &&
    purchaseFulfilled &&
    offers.some((offer) => offer.kind === "membership");
  const communityHref = `/${locale}/communities/${encodeURIComponent(slug)}`;
  const browse = (
    <Button asChild variant="outline">
      <a href={`${communityHref}/offers`}>
        <ArrowLeft aria-hidden="true" />
        {extra("offers.browse")}
      </a>
    </Button>
  );
  return (
    <div
      className={
        redesign
          ? `max-w-community mx-auto w-full min-w-0 space-y-6 sm:space-y-8 ${extraControls}`
          : "mx-auto max-w-2xl space-y-8"
      }
    >
      {redesign ? (
        <ExtraHeading
          title={t("offersTitle")}
          description={
            data
              ? extra("offers.fromCommunity", { name: data.name })
              : extra("offers.description")
          }
          action={
            offerId && !query.isPending && offers.length > 0
              ? browse
              : undefined
          }
        />
      ) : (
        <header className="space-y-2">
          <h1 className="font-community-heading text-2xl font-semibold">
            {t("offersTitle")}
          </h1>
          <p className="text-muted-foreground text-sm">
            {t("seller", { name: data?.name ?? "" })}
          </p>
        </header>
      )}
      {redesign && query.isPending && <ExtraLoading label={extra("loading")} />}
      {redesign && query.isError && (
        <ErrorState onRetry={() => void query.refetch()} />
      )}
      {data && orderId && (
        <section
          role="status"
          aria-live="polite"
          className="bg-muted space-y-2 rounded-xl p-5"
        >
          <h2 className="font-semibold">{t("purchaseComplete")}</h2>
          <p className="text-sm">{paymentMessage}</p>
          <p
            className={
              refundRequired
                ? "text-destructive text-sm"
                : "text-muted-foreground text-sm"
            }
          >
            {paymentHelp}
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => void status.refetch()}
          >
            {t("refresh")}
          </Button>
          {openCommunity && (
            <Button asChild variant="ink" size="sm" className="ms-2">
              <a href={communityHref}>{entry("openCommunity")}</a>
            </Button>
          )}
        </section>
      )}
      {data &&
        !offers.length &&
        (redesign ? (
          <ExtraEmpty
            icon={<ShoppingBag />}
            title={offerId ? t("offerUnavailable") : extra("offers.emptyTitle")}
            description={extra(offerId ? "offers.detailEmpty" : "offers.empty")}
            action={offerId ? browse : undefined}
          />
        ) : (
          <p className="text-muted-foreground">{t("offerUnavailable")}</p>
        ))}
      {offers.map((offer) => (
        <OfferPurchaseView
          key={offer.id}
          offer={{ ...offer, currency: "EUR" }}
          slug={slug}
          signedIn={signedIn}
          admitted={data?.admitted ?? false}
          membershipExists={data?.hasMembershipSubscription}
          purchased={purchaseFulfilled}
          eventSlug={offer.eventSlug}
          courseSlug={offer.courseSlug}
          busy={checkout.isPending}
          appearance={
            redesign ? (offers.length === 1 ? "primary" : "list") : "legacy"
          }
          receiptEmail={receiptEmail}
          onCheckout={async (input) => {
            const quote = `${offer.id}:${input.amount ?? offer.amount}`;
            let requestKey = requestKeys.current.get(quote);
            if (!requestKey) {
              requestKey = crypto.randomUUID();
              requestKeys.current.set(quote, requestKey);
            }
            const result = await checkout.mutateAsync({
              ...input,
              offerId: offer.id,
              requestKey,
              locale: locale as "en",
            });
            window.location.assign(result.url);
          }}
        />
      ))}
      {redesign && !query.isPending ? (
        <nav
          aria-label={extra("offers.navigation")}
          className={cn(
            "flex flex-wrap gap-2",
            (!data || offers.length > 0) && "border-border border-t pt-3",
          )}
        >
          <Button variant="ghost" asChild>
            <a href={communityHref}>
              <ArrowLeft aria-hidden="true" />
              {t("back")}
            </a>
          </Button>
          {signedIn && (
            <Button variant="ghost" asChild>
              <a href={`/${locale}/dashboard/payments`}>{t("myPayments")}</a>
            </Button>
          )}
        </nav>
      ) : !redesign ? (
        <div className="flex flex-wrap gap-5 text-sm underline underline-offset-4">
          <a href={communityHref}>{t("back")}</a>
          {signedIn && (
            <a href={`/${locale}/dashboard/payments`}>{t("myPayments")}</a>
          )}
        </div>
      ) : null}
    </div>
  );
}
