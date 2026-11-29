"use client";

import type { ComponentProps, FocusEvent } from "react";

export function HomeMagazineCarousel(props: ComponentProps<"ul">) {
  function alignFocusedCover(event: FocusEvent<HTMLUListElement>) {
    const { currentTarget, target } = event;
    if (currentTarget.scrollWidth <= currentTarget.clientWidth) return;
    const cover = target.closest("li");
    if (cover) {
      cover.scrollIntoView({ block: "nearest", inline: "start" });
    }
  }

  return <ul {...props} onFocus={alignFocusedCover} />;
}
