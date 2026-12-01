import { fireEvent, render, screen, within } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it } from "vitest";
import en from "../../../messages/en.json";
import { projectMedia } from "@/lib/portfolio-media";
import { ProjectMediaGallery } from "./project-media-gallery";

it("opens the project gallery, plays its videos and unmounts playback on close", () => {
  const items = projectMedia({
    images: ["/api/media/file/work.jpg"],
    videos: ["https://vimeo.com/12345", "https://example.com/demo.mp4"],
    link: "https://vimeo.com/12345",
  });
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <ProjectMediaGallery title="Workshop" items={items} />
    </NextIntlClientProvider>,
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Open Workshop gallery (3 items)" }),
  );
  const view = within(screen.getByRole("dialog", { name: "Workshop" }));
  expect(view.getByRole("img", { name: "Workshop, image 1" })).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Next gallery item" }));
  expect(view.getByTitle("Workshop, video 2")).toHaveAttribute(
    "src",
    "https://player.vimeo.com/video/12345",
  );
  fireEvent.click(view.getByRole("button", { name: "Next gallery item" }));
  expect(
    view.getByLabelText("Workshop, video 3", { selector: "video" }),
  ).toHaveAttribute("controls");
  expect(
    view.getByRole("button", { name: "Next gallery item" }),
  ).toBeDisabled();
  fireEvent.click(view.getByRole("button", { name: /^close$/i }));
  expect(document.querySelector("video")).toBeNull();
});
