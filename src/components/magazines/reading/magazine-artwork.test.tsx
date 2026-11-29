import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

import { MagazineArtwork } from "./magazine-artwork";

it("renders visible cover art on the server without waiting for hydration", () => {
  const html = renderToStaticMarkup(
    <MagazineArtwork
      src="/cover.jpg"
      alt="Pier at night"
      fallback={<span>Pier Light</span>}
    />,
  );
  expect(html).toContain('<img src="/cover.jpg" alt="Pier at night"');
  expect(html).not.toContain("opacity");
  expect(html).not.toContain("Pier Light");
});

it("falls back to typeset art without losing alternate text and tries a replaced image", () => {
  const { rerender } = render(
    <MagazineArtwork
      src="/cover.jpg"
      alt="Pier at night"
      fallback={<span>Pier Light</span>}
    />,
  );
  fireEvent.error(screen.getByRole("img", { name: "Pier at night" }));
  expect(screen.getByText("Pier Light")).toBeVisible();
  expect(screen.getByText("Pier at night")).toHaveClass("sr-only");
  rerender(<MagazineArtwork src="/new-cover.jpg" alt="Pier in daylight" />);
  expect(screen.getByRole("img", { name: "Pier in daylight" })).toHaveAttribute(
    "src",
    "/new-cover.jpg",
  );
});

function mockCompletedImage(decode: () => Promise<void>) {
  const complete = vi
    .spyOn(HTMLImageElement.prototype, "complete", "get")
    .mockReturnValue(true);
  const naturalWidth = vi
    .spyOn(HTMLImageElement.prototype, "naturalWidth", "get")
    .mockReturnValue(0);
  Object.defineProperty(HTMLImageElement.prototype, "decode", {
    configurable: true,
    value: decode,
  });
  return () => {
    complete.mockRestore();
    naturalWidth.mockRestore();
    Reflect.deleteProperty(HTMLImageElement.prototype, "decode");
  };
}

it.each(["/broken-cover.jpg", "/broken-cover.svg"])(
  "recognizes %s when it finished failing before hydration",
  async (src) => {
    const restore = mockCompletedImage(() =>
      Promise.reject(new DOMException()),
    );
    try {
      render(
        <MagazineArtwork src={src} alt="" fallback={<span>Pier Light</span>} />,
      );
      expect(await screen.findByText("Pier Light")).toBeVisible();
    } finally {
      restore();
    }
  },
);

it("keeps a completed SVG cover without intrinsic dimensions", async () => {
  const decode = vi.fn().mockResolvedValue(undefined);
  const restore = mockCompletedImage(decode);
  try {
    await act(async () => {
      render(
        <MagazineArtwork
          src="/cover.svg?rev=2"
          alt="Pier at night"
          fallback={<span>Pier Light</span>}
        />,
      );
    });
    expect(screen.getByRole("img", { name: "Pier at night" })).toHaveAttribute(
      "src",
      "/cover.svg?rev=2",
    );
    expect(screen.queryByText("Pier Light")).not.toBeInTheDocument();
    expect(decode).toHaveBeenCalledOnce();
  } finally {
    restore();
  }
});
