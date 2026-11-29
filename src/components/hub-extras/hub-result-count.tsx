import { useTranslations } from "next-intl";

export const hubListMeta = "text-muted-foreground font-sans text-sm";

type Results = { count: number } | { roles: number; companies: number };

export function HubResultCount(props: Results) {
  const t = useTranslations("redesign.hubExtras.list");
  return (
    <p className={hubListMeta} role="status" data-hub-result-count="">
      {"count" in props
        ? t("results", { count: props.count })
        : t("jobsResults", props)}
    </p>
  );
}
