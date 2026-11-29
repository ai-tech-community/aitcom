import type { HomeNewsItem } from "@/server/news/home";

const developmentHost = /(?:^|\.)(?:localhost|test|local)$|^127\.0\.0\.1$/;

function normalizeHost(hostname: string) {
  return hostname
    .toLowerCase()
    .replace(/^www\./, "")
    .replace(/\.$/, "");
}

/** Home news carries a named outlet when known and the raw host otherwise. */
export function publicNewsSource({
  href,
  source,
}: Pick<HomeNewsItem, "href" | "source">) {
  const url = URL.canParse(href) ? new URL(href) : null;
  const host = normalizeHost(url?.hostname ?? "");
  const label = source?.trim();
  if (label) {
    const candidate = normalizeHost(label);
    if (
      candidate !== host &&
      candidate !== normalizeHost(url?.host ?? "") &&
      !developmentHost.test(candidate)
    ) {
      return label;
    }
  }
  return host && !developmentHost.test(host) ? host : null;
}
