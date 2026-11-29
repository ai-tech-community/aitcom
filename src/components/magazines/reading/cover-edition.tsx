import { useTranslations } from "next-intl";

import { issueNumberText } from "./issue-dateline";

/** The folio shared by the printed-style cover on the shelf and in the issue. */
export function CoverEdition({ number }: { number: number }) {
  const t = useTranslations("magazines.issue");
  return <>{t("number", { number: issueNumberText(number) })}</>;
}
