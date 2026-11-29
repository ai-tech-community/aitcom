import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import Link from "next/link";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import { NextIntlClientProvider } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import en from "../../../../messages/en.json";
import { SettingsHistory, settingsHistoryIndex } from "./settings-history";
import { expect, it, vi } from "vitest";
import { ConfirmProvider } from "@/components/confirm-dialog";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { useSettingsExitWarning } from "./use-settings-exit-warning";

const state = vi.hoisted(() => ({ enabled: true }));
vi.mock("@/lib/communities/redesign-flag", () => ({
  isOpenCommunitiesEnabled: () => state.enabled,
}));

// next-intl's router snapshots Next's methods when the caller renders.
vi.mock("next-intl/navigation", async () => {
  const { useRouter } = await import("next/navigation");
  const getPathname = ({ href, locale }: { href: string; locale: string }) =>
    `/${locale}${href}`;
  return {
    createNavigation: () => ({
      getPathname,
      useRouter: () => {
        const router = useRouter();
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const { push } = router;
        return {
          ...router,
          push: (href: string, options?: { scroll?: boolean }) =>
            push(getPathname({ href, locale: "en" }), options),
        };
      },
    }),
  };
});

function Editor({
  dirty,
  onNavigate,
}: {
  dirty: boolean;
  onNavigate: () => void;
}) {
  useSettingsExitWarning(dirty);
  return (
    <Link
      href="/other-settings"
      onClick={(event) => {
        event.preventDefault();
        onNavigate();
      }}
    >
      Other settings
    </Link>
  );
}

it("keeps the link on cancel and follows it once after shared confirmation", async () => {
  const onNavigate = vi.fn();
  renderWithIntl(
    <ConfirmProvider>
      <Editor dirty onNavigate={onNavigate} />
    </ConfirmProvider>,
  );
  const link = screen.getByRole("link", { name: "Other settings" });
  fireEvent.click(link);
  const dialog = await screen.findByRole("alertdialog", {
    name: "Unsaved changes",
  });
  expect(dialog).toHaveClass("settings-confirm");
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
  await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
  expect(onNavigate).not.toHaveBeenCalled();
  fireEvent.click(link);
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() => expect(onNavigate).toHaveBeenCalledOnce());
  expect(
    fireEvent(window, new Event("beforeunload", { cancelable: true })),
  ).toBe(false);
});

it.each([
  { enabled: true, dirty: false },
  { enabled: false, dirty: true },
])(
  "leaves navigation alone when disabled or clean (%o)",
  ({ enabled, dirty }) => {
    state.enabled = enabled;
    try {
      const onNavigate = vi.fn();
      renderWithIntl(
        <ConfirmProvider>
          <Editor dirty={dirty} onNavigate={onNavigate} />
        </ConfirmProvider>,
      );
      fireEvent.click(screen.getByRole("link", { name: "Other settings" }));
      expect(onNavigate).toHaveBeenCalledOnce();
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(
        fireEvent(window, new Event("beforeunload", { cancelable: true })),
      ).toBe(true);
    } finally {
      state.enabled = true;
    }
  },
);

it("protects router push and replace, including localized callbacks captured before editing", async () => {
  const push = vi.fn();
  const replace = vi.fn();
  const router = {
    push,
    replace,
    back: vi.fn(),
    forward: vi.fn(),
    prefetch: vi.fn(),
    refresh: vi.fn(),
  };
  let intlPush: () => void = vi.fn();
  function CaptureRouter() {
    const localized = useRouter();
    intlPush = () => localized.push("/other-settings", { scroll: false });
    return null;
  }
  function renderEditor(dirty: boolean) {
    return (
      <NextIntlClientProvider locale="en" messages={en}>
        <AppRouterContext.Provider value={router}>
          <ConfirmProvider>
            <CaptureRouter />
            <Editor dirty={dirty} onNavigate={vi.fn()} />
          </ConfirmProvider>
        </AppRouterContext.Provider>
      </NextIntlClientProvider>
    );
  }
  const view = render(renderEditor(false));
  const navigate = intlPush;
  view.rerender(renderEditor(true));

  act(() => {
    navigate();
  });
  expect(push).not.toHaveBeenCalled();
  const cancel = await screen.findByRole("button", { name: "Cancel" });
  await act(async () => {
    fireEvent.click(cancel);
  });
  act(() => {
    navigate();
  });
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() =>
    expect(push).toHaveBeenCalledExactlyOnceWith("/en/other-settings", {
      scroll: false,
    }),
  );

  act(() => {
    router.replace("/different", { scroll: false });
  });
  expect(replace).not.toHaveBeenCalled();
  fireEvent.click(
    await screen.findByRole("button", { name: "Leave without saving" }),
  );
  await waitFor(() =>
    expect(replace).toHaveBeenCalledExactlyOnceWith("/different", {
      scroll: false,
    }),
  );
});

it("preserves the dirty page and both traversal directions when the user cancels", async () => {
  const pop = vi.fn();
  const originalUrl = location.href;
  const originalState = history.state;
  const view = render(<SettingsHistory />);
  try {
    await waitFor(() =>
      expect(settingsHistoryIndex()).toEqual(expect.any(Number)),
    );
    history.replaceState({}, "", "/before");
    history.pushState({}, "", "/settings/general");
    history.pushState({}, "", "/after");
    const arrived = new Promise<PopStateEvent>((resolve) => {
      window.addEventListener("popstate", resolve, { once: true });
    });
    history.back();
    await arrived;
    window.addEventListener("popstate", pop);
    const editor = renderWithIntl(
      <ConfirmProvider>
        <Editor dirty onNavigate={vi.fn()} />
      </ConfirmProvider>,
    );
    for (const traverse of [() => history.back(), () => history.forward()]) {
      act(traverse);
      fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
      expect(location.pathname).toBe("/settings/general");
      expect(pop).not.toHaveBeenCalled();
    }
    act(() => history.forward());
    fireEvent.click(
      await screen.findByRole("button", { name: "Leave without saving" }),
    );
    await waitFor(() => expect(location.pathname).toBe("/after"));
    expect(pop).toHaveBeenCalledOnce();
    editor.unmount();
  } finally {
    window.removeEventListener("popstate", pop);
    view.unmount();
    history.replaceState(originalState, "", originalUrl);
  }
});
