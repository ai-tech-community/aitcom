import { fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { beforeEach, describe, expect, it, vi } from "vitest";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const mutations = vi.hoisted(() => ({
  save: vi.fn(),
  skip: vi.fn(),
}));

vi.mock("@/trpc/react", () => ({
  api: {
    onboarding: {
      saveIntent: {
        useMutation: () => ({ mutate: mutations.save, isPending: false }),
      },
      skipIntent: {
        useMutation: () => ({ mutate: mutations.skip, isPending: false }),
      },
    },
  },
}));

import { OnboardingQuestions } from "./onboarding-questions";

describe("redesigned onboarding questions", () => {
  beforeEach(() => vi.clearAllMocks());

  it("keeps selected answers on back and submits the existing stored interest values", () => {
    render(
      <NextIntlClientProvider locale="fr" messages={fr}>
        <OnboardingQuestions redesign onComplete={vi.fn()} />
      </NextIntlClientProvider>,
    );
    const t = fr.onboarding;
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
    expect(screen.getByRole("button", { name: t.next })).toBeDisabled();

    fireEvent.click(screen.getByRole("radio", { name: t.intentLearning }));
    fireEvent.click(screen.getByRole("button", { name: t.next }));
    expect(screen.getByRole("heading", { name: t.q2Title })).toHaveFocus();
    fireEvent.click(
      screen.getByRole("checkbox", { name: "Développement web" }),
    );
    fireEvent.change(screen.getByLabelText(t.otherInterest), {
      target: { value: "Audio" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Retour" }));
    expect(screen.getByRole("radio", { name: t.intentLearning })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: t.next }));
    expect(
      screen.getByRole("checkbox", { name: "Développement web" }),
    ).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: t.next }));
    fireEvent.click(screen.getByRole("radio", { name: t.expSenior }));
    fireEvent.click(screen.getByRole("button", { name: t.finish }));

    expect(mutations.save).toHaveBeenCalledWith({
      intent: "learning",
      interests: ["Web Development", "Audio"],
      experienceLevel: "senior",
    });
  });

  it("keeps skipping available without filling any answer", () => {
    render(
      <NextIntlClientProvider locale="en" messages={en}>
        <OnboardingQuestions redesign onComplete={vi.fn()} />
      </NextIntlClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: en.onboarding.skip }));
    expect(mutations.skip).toHaveBeenCalledOnce();
    expect(mutations.save).not.toHaveBeenCalled();
  });
});
