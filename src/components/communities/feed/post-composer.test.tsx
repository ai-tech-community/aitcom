import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";

import en from "../../../../messages/en.json";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { createMemoryStorage } from "@/test/memory-storage";
import { PostComposer, type PostComposerDisclosure } from "./post-composer";
import type { VideoPostState } from "./use-video-post";

vi.mock("@/components/site-chrome-gate", () => ({ useSiteShell: () => null }));

const m = vi.hoisted(() => ({
  mentionCandidates: vi.fn((_input: unknown, _opts: unknown) => ({
    data: [] as { userId: string; name: string; image: string | null }[],
    isFetched: true,
    isError: false,
  })),
  videoState: { step: "idle" } as VideoPostState,
  post: vi.fn(),
  reset: vi.fn(),
  check: vi.fn(),
  cancel: vi.fn(),
  createPost: vi.fn(),
  isPosting: false,
  postMutation: {} as {
    onError?: (error: { data?: { code: string } }) => void;
    onSuccess?: () => void;
  },
  communityRefreshed: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastInfo: vi.fn(),
}));

const pickedGif = vi.hoisted(() => ({
  giphyId: "abc123",
  title: "Party parrot",
  mp4Url: "https://media.giphy.com/media/abc123/giphy.mp4",
  stillUrl: "https://media.giphy.com/media/abc123/giphy_s.gif",
  width: 400,
  height: 300,
  preview: {
    mp4Url: "https://media.giphy.com/media/abc123/200w.mp4",
    stillUrl: "https://media.giphy.com/media/abc123/200w_s.gif",
    width: 200,
    height: 150,
  },
}));
vi.mock("@/components/composer/gif-picker-button", () => ({
  // Like the real button, it says "Add GIF" unless given a label.
  GifPickerButton: ({
    label,
    onPick,
  }: {
    label?: string;
    onPick: (gif: typeof pickedGif) => void;
  }) => (
    <button type="button" onClick={() => onPick(pickedGif)}>
      {label ?? "Add GIF"}
    </button>
  ),
}));

vi.mock("./use-video-post", () => ({
  useVideoPost: () => ({
    state: m.videoState,
    post: m.post,
    cancel: m.cancel,
    reset: m.reset,
    check: m.check,
  }),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} />
  ),
}));

vi.mock("sonner", () => ({
  toast: Object.assign(m.toastInfo, {
    success: m.toastSuccess,
    error: m.toastError,
  }),
}));

vi.mock("@/trpc/react", () => ({
  api: {
    useUtils: () => ({
      feed: {
        getFeed: { invalidate: vi.fn() },
        getActivity: { invalidate: vi.fn() },
      },
      communities: { getBySlug: { invalidate: m.communityRefreshed } },
    }),
    topics: { list: { useQuery: () => ({ data: undefined }) } },
    feed: {
      mentionCandidates: {
        useQuery: (input: { query: string }, opts: { enabled: boolean }) =>
          m.mentionCandidates(input, opts),
      },
      createPost: {
        useMutation: (options: typeof m.postMutation) => {
          m.postMutation = options;
          return { mutate: m.createPost, isPending: m.isPosting };
        },
      },
    },
  },
}));

const clip = new File(["clip"], "holiday.mov", { type: "video/quicktime" });

function renderComposer({
  comment,
  canAnnounce = false,
  neutralSubmit = false,
  home = false,
  renderDisclosure,
}: {
  comment?: React.ComponentProps<typeof PostComposer>["comment"];
  canAnnounce?: boolean;
  neutralSubmit?: boolean;
  home?: boolean;
  renderDisclosure?: (disclosure: PostComposerDisclosure) => React.ReactNode;
} = {}) {
  const composer = () => (
    <NextIntlClientProvider locale="en" messages={en}>
      <ConfirmProvider>
        <PostComposer
          slug="mlops"
          userId="u1"
          canPost
          comment={comment}
          canAnnounce={canAnnounce}
          neutralSubmit={neutralSubmit}
          renderDisclosure={renderDisclosure}
          home={
            home
              ? { communityName: "Workbench Notes", authorName: "Paper Kite" }
              : undefined
          }
        />
      </ConfirmProvider>
    </NextIntlClientProvider>
  );
  const view = render(composer());
  const inputs =
    view.container.querySelectorAll<HTMLInputElement>('input[type="file"]');
  const byAccept = (accept: string) =>
    [...inputs].find((input) => input.accept === accept)!;
  return {
    unmount: view.unmount,
    rerender: () => view.rerender(composer()),
    imageInput: () => byAccept("image/*"),
    videoInput: () => byAccept("video/*"),
  };
}

function pickVideo(input: HTMLInputElement) {
  fireEvent.change(input, { target: { files: [clip] } });
}

const postButton = () => screen.getByRole("button", { name: "Post" });

it("keeps the first-week submit neutral, including when disabled", () => {
  renderComposer({ neutralSubmit: true });
  expect(postButton()).toBeDisabled();
  expect(postButton()).toHaveAttribute("data-variant", "ink");
  expect(postButton()).toHaveClass("disabled:bg-secondary");
});

beforeEach(() => {
  vi.stubGlobal("localStorage", createMemoryStorage());
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => "blob:preview");
  URL.revokeObjectURL = vi.fn();
  m.videoState = { step: "idle" };
  m.isPosting = false;
  m.post.mockResolvedValue(true);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("PostComposer on community home", () => {
  it("opens the redesigned first-week editor directly and returns focus to its row", async () => {
    const { rerender } = renderComposer({
      home: true,
      neutralSubmit: true,
      renderDisclosure: ({
        editor,
        editorId,
        expanded,
        onToggle,
        toggleDisabled,
        triggerRef,
      }) => (
        <div>
          <button
            ref={triggerRef}
            aria-controls={editorId}
            aria-expanded={expanded}
            disabled={toggleDisabled}
            onClick={onToggle}
          >
            {expanded ? "Hide editor" : "Write post"}
          </button>
          {editor}
        </div>
      ),
    });
    const row = screen.getByRole("button", { name: "Write post" });
    fireEvent.click(row);
    expect(screen.getByRole("textbox")).toHaveFocus();
    expect(screen.getByText("Workbench Notes · Feed")).toBeVisible();
    expect(postButton()).toHaveAccessibleDescription("Write something first");
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Welcome to the community" },
    });
    expect(postButton()).toHaveAttribute("data-variant", "ink");
    fireEvent.click(row);
    expect(row).toHaveFocus();
    fireEvent.click(row);
    expect(screen.getByRole("textbox")).toHaveValue("Welcome to the community");
    fireEvent.click(postButton());
    m.isPosting = true;
    rerender();
    expect(row).toBeDisabled();
    m.isPosting = false;
    act(() => m.postMutation.onError?.({}));
    expect(row).toBeEnabled();
    expect(screen.getByRole("alert")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Discard",
      }),
    );
    await waitFor(() => expect(row).toHaveFocus());
    expect(row).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("button", { name: "Start a post" }),
    ).not.toBeInTheDocument();
  });

  it("opens in place and restores focus and unsent text across close and reload", () => {
    const { unmount } = renderComposer({ home: true });
    const start = screen.getByRole("button", { name: "Start a post" });
    expect(start).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    fireEvent.click(start);
    expect(screen.getByText("Workbench Notes · Feed")).toBeVisible();
    const text = screen.getByRole("textbox");
    expect(text).toHaveFocus();
    expect(text).toHaveAccessibleDescription(
      "Posting in Workbench Notes · Feed",
    );
    expect(postButton()).toHaveAttribute("aria-disabled", "true");
    expect(postButton()).toHaveAccessibleDescription("Write something first");
    fireEvent.click(postButton());
    expect(m.createPost).not.toHaveBeenCalled();
    expect(postButton()).toHaveAttribute("data-variant", "secondary");
    fireEvent.change(text, { target: { value: "Has anyone repaired this?" } });
    expect(screen.getByText("Unsent draft", { selector: "p" })).toBeVisible();
    expect(
      screen.getAllByRole("status").filter((node) => node.textContent),
    ).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Close composer" }));
    expect(
      screen.getByRole("button", { name: "Continue draft" }),
    ).toHaveFocus();
    unmount();
    renderComposer({ home: true });
    const restoredStatus = screen.getByRole("status");
    expect(restoredStatus).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole("button", { name: "Continue draft" }));
    const restoredText = screen.getByRole("textbox");
    expect(restoredText).toHaveValue("Has anyone repaired this?");
    expect(
      screen.getAllByRole("status").filter((node) => node.textContent),
    ).toEqual([restoredStatus]);
    expect(restoredStatus).toHaveTextContent(
      en.communities.feed.editor.draftRestored,
    );
    fireEvent.change(restoredText, {
      target: { value: "Adding some details" },
    });
    expect(restoredStatus).toBeEmptyDOMElement();
  });

  it("keeps the post in place on failure, retries it, and clears it on success", () => {
    renderComposer({ home: true });
    fireEvent.click(screen.getByRole("button", { name: "Start a post" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "A draft" },
    });
    fireEvent.click(postButton());
    act(() => m.postMutation.onError?.({}));
    const error = screen.getByRole("alert");
    expect(error).toHaveTextContent("Couldn't post. Your text is safe.");
    expect(error).toHaveClass("text-destructive");
    expect(error.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByRole("textbox")).toHaveValue("A draft");
    const retry = screen.getByRole("button", { name: "Retry" });
    expect(retry).toHaveAttribute("data-variant", "ink");
    fireEvent.click(retry);
    expect(m.createPost).toHaveBeenCalledTimes(2);
    expect(m.createPost).toHaveBeenLastCalledWith(
      expect.objectContaining({ communitySlug: "mlops", content: "A draft" }),
    );
    act(() => m.postMutation.onSuccess?.());
    expect(screen.getByRole("button", { name: "Start a post" })).toHaveFocus();
    expect(window.localStorage.length).toBe(0);
  });

  it("reads the community again after a post, which can put it in Explore", () => {
    renderComposer({ home: true });
    act(() => m.postMutation.onSuccess?.());
    expect(m.communityRefreshed).toHaveBeenCalledExactlyOnceWith({
      slug: "mlops",
    });
  });

  it("keeps the failed draft and attachment until discard is confirmed", async () => {
    const original = renderComposer({ home: true });
    fireEvent.click(screen.getByRole("button", { name: "Start a post" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "A saved draft" },
    });
    original.unmount();

    const restored = renderComposer({ home: true });
    fireEvent.click(screen.getByRole("button", { name: "Continue draft" }));
    expect(
      screen.getByText(en.communities.feed.editor.draftRestored, {
        selector: "p",
      }),
    ).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: en.composer.gif }));
    fireEvent.click(postButton());
    act(() => m.postMutation.onError?.({}));

    expect(
      screen.queryByText(en.communities.feed.editor.draftRestored),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText(en.redesign.homeFeed.unsentDraft, { selector: "p" }),
    ).not.toBeInTheDocument();
    const alert = screen.getByRole("alert");
    expect(
      within(alert.parentElement!).getByRole("button", {
        name: "Retry",
      }),
    ).toHaveAttribute("data-variant", "ink");
    const discard = within(alert.parentElement!).getByRole("button", {
      name: "Discard",
    });
    fireEvent.click(discard);
    const dialog = screen.getByRole("alertdialog", { name: "Discard draft?" });
    expect(dialog).toHaveAccessibleDescription(
      "Your draft text, any attachments or poll, and your topic selection will be lost.",
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(discard).toHaveFocus());
    expect(screen.getByRole("textbox")).toHaveValue("A saved draft");
    expect(screen.getByRole("img", { name: "Party parrot" })).toBeVisible();
    expect(window.localStorage.length).toBe(1);

    fireEvent.click(discard);
    fireEvent.click(
      within(screen.getByRole("alertdialog")).getByRole("button", {
        name: "Discard",
      }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Start a post" }),
      ).toHaveFocus(),
    );
    expect(window.localStorage.length).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: "Start a post" }));
    expect(
      screen.queryByRole("img", { name: "Party parrot" }),
    ).not.toBeInTheDocument();
    restored.unmount();

    renderComposer({ home: true });
    fireEvent.click(screen.getByRole("button", { name: "Start a post" }));
    expect(screen.getByRole("textbox")).toHaveValue("");
  });
});

describe("PostComposer video", () => {
  it("posts the picked clip with the caption, visibility and topic", async () => {
    const { videoInput } = renderComposer();
    pickVideo(videoInput());

    expect(screen.getByText("holiday.mov")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: en.communities.feed.addImage }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add video" }),
    ).not.toBeInTheDocument();
    // A video needs a few words (it has no other text alternative yet).
    expect(postButton()).toBeDisabled();
    expect(
      screen.getByText("Add a few words about the video."),
    ).toBeInTheDocument();

    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "  Our trip  " },
      },
    );
    fireEvent.click(screen.getByRole("radio", { name: /Public/ }));
    fireEvent.click(postButton());

    await waitFor(() => expect(m.toastSuccess).toHaveBeenCalled());
    expect(m.post).toHaveBeenCalledWith({
      file: clip,
      caption: "Our trip",
      mentions: [],
      visibility: "public",
      topicSlug: "general",
    });
    expect(m.createPost).not.toHaveBeenCalled();
    expect(m.toastSuccess).toHaveBeenCalledWith(
      en.communities.feed.postCreated,
    );
    expect(screen.queryByText("holiday.mov")).not.toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
    ).toHaveValue("");
  });

  it("keeps the clip and caption when the video post fails", async () => {
    m.post.mockResolvedValue(false);
    const { videoInput } = renderComposer();
    pickVideo(videoInput());
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "Our trip" },
      },
    );
    fireEvent.click(postButton());

    await waitFor(() => expect(m.post).toHaveBeenCalled());
    expect(m.toastSuccess).not.toHaveBeenCalled();
    expect(screen.getByText("holiday.mov")).toBeInTheDocument();
    expect(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
    ).toHaveValue("Our trip");
  });

  it("tries the same post again from the error", async () => {
    m.post.mockResolvedValue(false);
    const { videoInput } = renderComposer();
    pickVideo(videoInput());
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "Our trip" },
      },
    );
    fireEvent.click(screen.getByRole("radio", { name: /Public/ }));
    fireEvent.click(postButton());
    await waitFor(() => expect(m.post).toHaveBeenCalledTimes(1));

    m.videoState = {
      step: "error",
      message: en.communities.video.failed,
      retryable: true,
    };
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "Our trip " },
      },
    );
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(m.post).toHaveBeenCalledTimes(2));
    expect(m.post).toHaveBeenLastCalledWith({
      file: clip,
      caption: "Our trip",
      mentions: [],
      visibility: "public",
      topicSlug: "general",
    });
  });

  it("checks a clip as soon as it is picked", () => {
    const { videoInput } = renderComposer();
    pickVideo(videoInput());
    expect(m.reset).toHaveBeenCalled();
    expect(m.check).toHaveBeenCalledWith(clip);
  });

  it("does not start a second post while one is on its way", () => {
    m.videoState = { step: "uploading", share: 0.3 };
    const { videoInput } = renderComposer();
    pickVideo(videoInput());
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "Our trip" },
      },
    );

    expect(postButton()).toBeDisabled();
    fireEvent.submit(postButton().closest("form")!);
    expect(m.post).not.toHaveBeenCalled();
  });

  it("brings Add image back after the clip is removed", () => {
    const { videoInput } = renderComposer();
    pickVideo(videoInput());
    fireEvent.click(screen.getByRole("button", { name: "Remove video" }));

    expect(
      screen.getByRole("button", { name: en.communities.feed.addImage }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Add video" })).toBeVisible();
  });

  it("hides Add video while an image is attached", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ url: "https://cdn.test/a.png" }),
      }),
    );
    const { imageInput } = renderComposer();
    expect(screen.getByRole("button", { name: "Add video" })).toBeVisible();
    fireEvent.change(imageInput(), {
      target: { files: [new File(["img"], "a.png", { type: "image/png" })] },
    });

    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Remove picture 1" }),
      ).toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "Add video" }),
    ).not.toBeInTheDocument();
  });
});

describe("PostComposer pictures", () => {
  it("shows upload progress at the attachment and button progress during submission", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: () => Promise.resolve({ id: 1, url: "https://cdn.test/a.png" }),
      }),
    );
    const { imageInput, rerender } = renderComposer({ home: true });
    fireEvent.click(screen.getByRole("button", { name: "Start a post" }));
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Look at this" },
    });
    fireEvent.change(imageInput(), {
      target: { files: [new File(["img"], "a.png", { type: "image/png" })] },
    });

    const pictures = screen.getByRole("list", {
      name: en.communities.feed.editor.pictures,
    });
    expect(
      within(pictures).getByRole("listitem").querySelector(".animate-spin"),
    ).toBeVisible();
    expect(screen.getByText("Uploading 1 picture")).toHaveAttribute(
      "role",
      "status",
    );
    expect(postButton()).not.toHaveAttribute("aria-busy", "true");
    expect(postButton()).toHaveAttribute("aria-disabled", "true");
    expect(postButton()).toHaveAccessibleDescription(
      en.communities.feed.editor.waitForUpload,
    );
    fireEvent.click(postButton());
    expect(m.createPost).not.toHaveBeenCalled();

    await waitFor(() =>
      expect(postButton()).not.toHaveAttribute("aria-disabled"),
    );
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ images: [{ id: 1, alt: "" }] }),
    );
    m.isPosting = true;
    rerender();
    expect(screen.getByRole("button", { name: "Posting…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
  });

  it("does not post while a picture is still uploading, even with Ctrl+Enter", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => undefined)),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: { files: [new File(["x"], "pic.png", { type: "image/png" })] },
    });
    const field = screen.getByRole("textbox", {
      name: en.communities.feed.composePlaceholder,
    });
    fireEvent.change(field, { target: { value: "Look at this" } });
    fireEvent.keyDown(field, { key: "Enter", ctrlKey: true });
    expect(m.createPost).not.toHaveBeenCalled();
    expect(postButton()).toBeDisabled();
  });

  it("posts a picked GIF by its GIPHY id, and a GIF hides Add video", () => {
    renderComposer();
    fireEvent.click(screen.getByRole("button", { name: en.composer.gif }));
    expect(
      screen.getByRole("img", { name: "Party parrot" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: en.communities.video.add }),
    ).not.toBeInTheDocument();
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      {
        target: { value: "Weekend!" },
      },
    );
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ gifId: "abc123", images: undefined }),
    );
  });

  it("posts several pictures in order, with their descriptions", async () => {
    let next = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        next += 1;
        const id = next;
        return {
          ok: true,
          json: () =>
            Promise.resolve({ id, url: `https://cdn.test/${id}.png` }),
        };
      }),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: {
        files: [
          new File(["a"], "a.png", { type: "image/png" }),
          new File(["b"], "b.png", { type: "image/png" }),
        ],
      },
    });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Post" })).toBeDisabled(),
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Description of picture 1" }),
      { target: { value: "Our new office" } },
    );
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      { target: { value: "Moved in!" } },
    );
    await waitFor(() => expect(postButton()).toBeEnabled());
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [
          { id: 1, alt: "Our new office" },
          { id: 2, alt: "" },
        ],
      }),
    );
  });

  it("keeps at most four pictures and says so", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => undefined)),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: {
        files: [1, 2, 3, 4, 5].map(
          (n) => new File([String(n)], `${n}.png`, { type: "image/png" }),
        ),
      },
    });
    expect(
      screen.getAllByRole("button", { name: /Remove picture/ }),
    ).toHaveLength(4);
    expect(m.toastError).toHaveBeenCalledWith(
      en.communities.feed.editor.tooManyPictures,
    );
  });

  it("keeps a picture that did not upload, blocks posting, and retries it", async () => {
    let attempt = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        attempt += 1;
        return attempt === 1
          ? { ok: false, json: async () => ({}) }
          : {
              ok: true,
              json: async () => ({ id: 9, url: "https://cdn.test/9.png" }),
            };
      }),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: { files: [new File(["a"], "a.png", { type: "image/png" })] },
    });
    fireEvent.change(
      screen.getByRole("textbox", {
        name: en.communities.feed.composePlaceholder,
      }),
      { target: { value: "Look" } },
    );
    await waitFor(() =>
      expect(
        screen.getByText(en.communities.feed.editor.pictureFailed),
      ).toBeVisible(),
    );
    expect(postButton()).toBeDisabled();
    expect(
      screen.getByText(en.communities.feed.editor.fixPictures),
    ).toBeVisible();
    fireEvent.click(
      screen.getByRole("button", { name: "Try picture 1 again" }),
    );
    await waitFor(() => expect(postButton()).toBeEnabled());
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ images: [{ id: 9, alt: "" }] }),
    );
  });

  it("offers to undo when a GIF replaces the pictures", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => undefined)),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: { files: [new File(["a"], "a.png", { type: "image/png" })] },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: en.communities.feed.editor.replacePicturesWithGif,
      }),
    );
    expect(
      screen.queryByRole("button", { name: "Remove picture 1" }),
    ).toBeNull();
    const [message, options] = m.toastInfo.mock.calls[0] as unknown as [
      string,
      { action: { onClick: () => void } },
    ];
    expect(message).toBe(en.communities.feed.editor.picturesReplacedByGif);
    act(() => options.action.onClick());
    expect(
      screen.getByRole("button", { name: "Remove picture 1" }),
    ).toBeVisible();
  });
});

describe("PostComposer mentions", () => {
  const members = [
    { userId: "u-jane", name: "Jane Doe", image: null },
    { userId: "u-joe", name: "Joe", image: null },
  ];
  beforeEach(() => {
    m.mentionCandidates.mockImplementation(() => ({
      data: members,
      isFetched: true,
      isError: false,
    }));
  });

  it("offers members after @, writes the picked one and posts whom it mentions", () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    expect(screen.queryByRole("listbox")).toBeNull();

    fireEvent.change(box, { target: { value: "Thanks @J" } });
    const list = screen.getByRole("listbox", { name: "Members to mention" });
    const options = within(list).getAllByRole("option");
    // The text area keeps the focus and points at the active member.
    expect(box).toHaveAttribute("aria-controls", list.id);
    expect(box).toHaveAttribute("aria-activedescendant", options[0]!.id);
    expect(m.mentionCandidates).toHaveBeenLastCalledWith(
      expect.objectContaining({ communitySlug: "mlops" }),
      expect.objectContaining({ enabled: true }),
    );

    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(options[1]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(box, { key: "Enter" });

    expect(box).toHaveValue("Thanks @Jane Doe ");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(box).not.toHaveAttribute("aria-activedescendant");

    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Thanks @Jane Doe",
        mentions: ["u-jane"],
      }),
    );
  });

  it("picks with a click, and leaves out a mention whose name was deleted", () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "@" } });
    fireEvent.click(screen.getByRole("option", { name: "Joe" }));
    expect(box).toHaveValue("@Joe ");

    fireEvent.change(box, { target: { value: "Never mind" } });
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ content: "Never mind", mentions: [] }),
    );
  });

  it("closes the list with Escape until a new @, and says when no one matches", async () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Hi @Jo" } });
    expect(screen.getByRole("listbox")).toBeVisible();
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.change(box, { target: { value: "Hi @Joe" } });
    expect(screen.queryByRole("listbox")).toBeNull();

    m.mentionCandidates.mockImplementation(() => ({
      data: [],
      isFetched: true,
      isError: false,
    }));
    fireEvent.change(box, { target: { value: "Hi @Joe and @Zed" } });
    expect(
      (await screen.findAllByText("No members named “Zed”."))[0],
    ).toBeVisible();
    expect(screen.queryByRole("listbox")).toBeNull();
    // Words after an "@" that match no one: no list, no message.
    fireEvent.change(box, { target: { value: "Hi @Joe and @Zed is here" } });
    await waitFor(() =>
      expect(screen.queryAllByText(/No members named/)).toHaveLength(0),
    );
  });

  it("never offers a member the typed name no longer matches", () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    // The results for "J" are still on screen while "Jane can" loads.
    fireEvent.change(box, { target: { value: "@Jane can" } });
    expect(screen.queryByRole("option")).toBeNull();
    const enter = fireEvent.keyDown(box, { key: "Enter" });
    // Not taken by the list: Enter stays a new line.
    expect(enter).toBe(true);
    expect(box).toHaveValue("@Jane can");
  });

  it("names the highlighted member for screen readers", () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "@" } });
    expect(
      screen.getByText(
        "2 members found. Arrow keys to choose, Enter or Tab to pick, Escape to close.",
      ),
    ).toBeInTheDocument();
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(screen.getByText("Joe, 2 of 2")).toBeInTheDocument();
  });

  it("offers @everyone for @all, and writes it without a member behind it", () => {
    m.mentionCandidates.mockImplementation(() => ({
      data: [
        ...members,
        { userId: "everyone", name: "everyone", image: null, everyone: true },
      ],
      isFetched: true,
      isError: false,
    }));
    renderComposer();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "News @al" } });
    const option = screen.getByRole("option", { name: /@everyone/ });
    expect(option).toHaveTextContent("Notify the whole community");
    // Members whose name doesn't hold "al" are not offered.
    expect(screen.getAllByRole("option")).toHaveLength(1);
    // A quick Enter never reaches the whole community: it stays a key.
    expect(fireEvent.keyDown(box, { key: "Enter" })).toBe(true);
    expect(box).toHaveValue("News @al");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(
      screen.getByText("@everyone, Notify the whole community, 1 of 1"),
    ).toBeInTheDocument();
    fireEvent.keyDown(box, { key: "Enter" });
    expect(box).toHaveValue("News @everyone ");
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ content: "News @everyone", mentions: [] }),
    );
  });

  it("warns an owner that @everyone notifies the whole community", () => {
    renderComposer({ canAnnounce: true });
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Big news @everyone" },
    });
    expect(
      screen.getByText(/This post will notify everyone in the community/),
    ).toBeInTheDocument();
  });

  it("types an @ from the toolbar button", () => {
    renderComposer();
    const box = screen.getByRole("textbox");
    fireEvent.change(box, { target: { value: "Hello" } });
    fireEvent.click(screen.getByRole("button", { name: "Mention a member" }));
    expect(box).toHaveValue("Hello @");
  });
});

describe("PostComposer polls", () => {
  it("adds a poll, posts it only once the question and answers are in", async () => {
    renderComposer();
    fireEvent.click(screen.getByRole("button", { name: "Add poll" }));
    const first = screen.getByRole("textbox", { name: "Answer 1" });
    await waitFor(() => expect(first).toHaveFocus());
    // One kind of media at a time.
    expect(screen.queryByRole("button", { name: "Add video" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Add GIF" })).toBeNull();

    const question = screen.getByRole("textbox", { name: "Ask a question…" });
    fireEvent.change(question, { target: { value: "Pizza or tacos?" } });
    fireEvent.change(first, { target: { value: "Pizza" } });
    expect(postButton()).toBeDisabled();
    expect(
      screen.getByText("Fill in every answer, or remove the empty one."),
    ).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Answer 2" }), {
      target: { value: "pizza " },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Two answers are the same.",
    );
    expect(postButton()).toBeDisabled();

    fireEvent.change(screen.getByRole("textbox", { name: "Answer 2" }), {
      target: { value: "Tacos" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add answer" }));
    const third = screen.getByRole("textbox", { name: "Answer 3" });
    await waitFor(() => expect(third).toHaveFocus());
    fireEvent.change(third, { target: { value: "Both " } });
    fireEvent.change(screen.getByRole("combobox", { name: "Closes in" }), {
      target: { value: "7" },
    });
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({
        content: "Pizza or tacos?",
        poll: { options: ["Pizza", "Tacos", "Both"], days: 7 },
        images: undefined,
        gifId: undefined,
      }),
    );
  });

  it("takes the poll off and puts focus back on Add poll", async () => {
    renderComposer();
    fireEvent.click(screen.getByRole("button", { name: "Add poll" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove poll" }));
    expect(screen.queryByRole("textbox", { name: "Answer 1" })).toBeNull();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Add poll" })).toHaveFocus(),
    );
  });
});

describe("PostComposer posts without words", () => {
  it("posts pictures without words only once each has a description", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: () => Promise.resolve({ id: 1, url: "https://cdn.test/1.png" }),
      })),
    );
    const { imageInput } = renderComposer();
    fireEvent.change(imageInput(), {
      target: { files: [new File(["x"], "a.png", { type: "image/png" })] },
    });
    expect(postButton()).toBeDisabled();
    // The hint appears once the picture has uploaded, which is async.
    expect(
      await screen.findByText(/No words\? Describe each picture/),
    ).toBeInTheDocument();
    const alt = screen.getByRole("textbox", {
      name: "Description of picture 1",
    });
    expect(alt).toHaveAttribute("aria-required", "true");
    fireEvent.change(alt, { target: { value: "Our team at the meetup" } });
    await waitFor(() => expect(postButton()).toBeEnabled());
  });

  it("posts a GIF on its own, but not an empty post or a poll without a question", () => {
    renderComposer();
    // Nothing yet: nothing to post.
    expect(postButton()).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Add poll" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Answer 1" }), {
      target: { value: "Yes" },
    });
    fireEvent.change(screen.getByRole("textbox", { name: "Answer 2" }), {
      target: { value: "No" },
    });
    // A poll's words are its question.
    expect(postButton()).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Remove poll" }));

    fireEvent.click(screen.getByRole("button", { name: "Add GIF" }));
    expect(postButton()).toBeEnabled();
    fireEvent.click(postButton());
    expect(m.createPost).toHaveBeenCalledWith(
      expect.objectContaining({ content: "", gifId: "abc123" }),
    );
  });
});

describe("feed comment composer", () => {
  it("sends a GIF-only reply to its parent, with the same toolbar as posts", async () => {
    const submit = vi.fn().mockResolvedValue(undefined);
    renderComposer({
      comment: { postId: 7, pending: false, failed: false, submit },
    });
    expect(screen.getByRole("button", { name: "Add poll" })).toBeEnabled();
    expect(
      screen.getByRole("button", { name: en.communities.video.add }),
    ).toBeEnabled();
    fireEvent.click(screen.getByRole("button", { name: "Add GIF" }));
    fireEvent.click(postButton());
    await waitFor(() => expect(postButton()).toBeDisabled());
    expect(submit).toHaveBeenCalledWith(
      expect.objectContaining({ postId: 7, content: "", gifId: "abc123" }),
    );
    expect(m.createPost).not.toHaveBeenCalled();
  });

  it("keeps a failed reply and enforces the comment length limit", async () => {
    const submit = vi.fn().mockRejectedValue(new Error("offline"));
    renderComposer({
      comment: { postId: 7, pending: false, failed: false, submit },
    });
    const field = screen.getByLabelText("Write a comment", {
      selector: "textarea",
    });
    fireEvent.change(field, { target: { value: "a".repeat(1001) } });
    expect(postButton()).toBeDisabled();
    fireEvent.change(field, { target: { value: "**reply**" } });
    fireEvent.click(postButton());
    await waitFor(() => expect(submit).toHaveBeenCalledTimes(1));
    expect(field).toHaveValue("**reply**");
  });
});
