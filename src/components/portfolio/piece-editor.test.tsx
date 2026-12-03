import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { expect, it, vi } from "vitest";
import en from "../../../messages/en.json";
import { PieceEditor } from "./piece-editor";

const { save, refresh, push, success, upload } = vi.hoisted(() => ({
  save: vi.fn().mockResolvedValue(undefined),
  refresh: vi.fn(),
  push: vi.fn(),
  success: vi.fn(),
  upload: vi.fn().mockResolvedValue("/api/media/file/portrait.jpg"),
}));
vi.mock("@/i18n/navigation", () => ({
  Link: "a",
  useRouter: () => ({ refresh, push }),
}));
vi.mock("sonner", () => ({ toast: { success, error: vi.fn() } }));
vi.mock("@/lib/upload-shared-image", () => ({ uploadSharedImage: upload }));
vi.mock("@/trpc/react", () => ({
  api: {
    portfolio: {
      save: { useMutation: () => ({ mutateAsync: save }) },
      remove: { useMutation: () => ({ mutateAsync: vi.fn() }) },
    },
  },
}));

it("publishes the authored project with its uploaded image and opt-in settings", async () => {
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <PieceEditor />
    </NextIntlClientProvider>,
  );
  fireEvent.click(screen.getByRole("button", { name: "Add a project" }));
  expect(screen.getByRole("dialog", { name: "Add a project" })).toBeVisible();
  fireEvent.change(screen.getByLabelText("Project title"), {
    target: { value: "Portrait study" },
  });
  fireEvent.change(screen.getByLabelText("What did you make or contribute?"), {
    target: { value: "I shot these portraits in daylight." },
  });
  fireEvent.change(screen.getByLabelText("Add images"), {
    target: {
      files: [new File(["image"], "portrait.jpg", { type: "image/jpeg" })],
    },
  });
  await screen.findByRole("button", { name: "Remove image 1" });
  fireEvent.change(screen.getByLabelText("Video links (optional)"), {
    target: { value: "https://vimeo.com/12345" },
  });
  fireEvent.click(screen.getByRole("switch", { name: "Available for work" }));
  fireEvent.click(
    screen.getByRole("switch", {
      name: "Feature this project first on my profile",
    }),
  );
  fireEvent.click(screen.getByRole("button", { name: "Publish project" }));
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(save).toHaveBeenCalledWith({
    title: "Portrait study",
    description: "I shot these portraits in daylight.",
    link: null,
    videos: ["https://vimeo.com/12345"],
    images: ["/api/media/file/portrait.jpg"],
    featured: true,
    available: true,
  });
  expect(screen.queryByRole("dialog")).toBeNull();
  const [, options] = success.mock.calls[0] as [
    string,
    { action: { label: string; onClick: () => void } },
  ];
  expect(options.action.label).toBe("View portfolio");
  options.action.onClick();
  expect(push).toHaveBeenCalledWith("/portfolio/me");
});

it("opens for a guest who came back to add a project, once", () => {
  window.history.replaceState(null, "", "/en/portfolio?page=1&add=1");
  render(
    <NextIntlClientProvider locale="en" messages={en}>
      <PieceEditor defaultOpen />
    </NextIntlClientProvider>,
  );
  expect(screen.getByRole("dialog", { name: "Add a project" })).toBeVisible();
  expect(window.location.search).toBe("?page=1");
});
