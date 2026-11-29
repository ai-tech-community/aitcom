import { act, fireEvent, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { renderWithIntl } from "@/components/magazines/test-intl";
import { SettingsSaveBar, useSettingsSaveFeedback } from "./settings-save-bar";

function Editor({ save }: { save: (value: string) => void }) {
  const [committed, setCommitted] = useState("initial");
  const [draft, setDraft] = useState(committed);
  const feedback = useSettingsSaveFeedback();
  return (
    <>
      <input
        aria-label="Value"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
      />
      <SettingsSaveBar
        dirty={draft !== committed}
        saved={feedback.saved}
        onDiscard={() => setDraft(committed)}
        onSave={() => {
          save(draft);
          setCommitted(draft);
          feedback.markSaved();
        }}
      />
    </>
  );
}

it("shows a short success message only after saving and lets users discard edits", async () => {
  vi.useFakeTimers();
  try {
    const commit = vi.fn();
    renderWithIntl(<Editor save={commit} />);
    const input = screen.getByRole("textbox");
    const save = screen.getByRole("button", { name: "Save" });
    const status = screen.getByRole("status");
    expect(save).toBeDisabled();
    expect(status).toBeEmptyDOMElement();
    fireEvent.change(input, { target: { value: "new" } });
    expect(status).toHaveTextContent("Unsaved changes");
    expect(commit).not.toHaveBeenCalled();
    fireEvent.click(save);
    expect(commit).toHaveBeenCalledWith("new");
    expect(save).toBeDisabled();
    expect(status).toHaveTextContent("Saved");

    fireEvent.change(input, { target: { value: "other" } });
    expect(save).toBeEnabled();
    expect(status).toHaveTextContent("Unsaved changes");
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(input).toHaveValue("new");
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    expect(status).toBeEmptyDOMElement();
  } finally {
    vi.useRealTimers();
  }
});
