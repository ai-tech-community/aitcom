/** Browser storage shared by the post and message draft formats. */
export function readDraftRecord(key: string): unknown {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as unknown) : null;
  } catch {
    return null;
  }
}

export function writeDraftRecord(key: string, draft: object | null) {
  try {
    if (draft) window.localStorage.setItem(key, JSON.stringify(draft));
    else window.localStorage.removeItem(key);
  } catch {
    // Storage blocked or full: drafts are a convenience, never required.
  }
}
