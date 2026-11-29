"use client";

import {
  HubExtrasFrame,
  HubExtrasHeading,
  useHubExtras,
} from "@/components/hub-extras/hub-extras-frame";
import { NewsSectionTabs } from "./news-section-tabs";

/** Shared frame for the news table and the ongoing-stories list. */
export function NewsSection({
  label,
  news,
  stories,
  children,
  actions,
  title,
  description,
}: {
  label: string;
  news: string;
  stories: string;
  children: React.ReactNode;
  actions?: React.ReactNode;
  title: string;
  description: string;
}) {
  const redesigned = useHubExtras();
  return (
    <HubExtrasFrame
      as="page"
      width="standard"
      className="mx-auto max-w-6xl px-6 py-6 sm:px-12 sm:py-12"
    >
      <HubExtrasHeading
        title={title}
        description={description}
        actions={actions}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-fit flex-1">
          <NewsSectionTabs label={label} news={news} stories={stories} />
        </div>
        {!redesigned && actions ? (
          <div className="shrink-0">{actions}</div>
        ) : null}
      </div>
      <div className="mt-4 sm:mt-6">
        {!redesigned && (
          <h1 data-hub-page-title="" className="sr-only">
            {title}
          </h1>
        )}
        {children}
      </div>
    </HubExtrasFrame>
  );
}
