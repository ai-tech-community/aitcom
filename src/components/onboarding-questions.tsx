"use client";

import { useEffect, useRef, useState } from "react";
import { api } from "@/trpc/react";
import { useTranslations } from "next-intl";
import { SectionLabel } from "@/components/ui/section-label";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ChevronRight, SkipForward } from "lucide-react";

type Intent = "learning" | "networking" | "expertise" | "hiring" | "all";
type Experience = "junior" | "mid" | "senior" | "lead";

const INTEREST_OPTIONS = [
  ["ai", "AI / Machine Learning"],
  ["automation", "Automation / DevOps"],
  ["web", "Web Development"],
  ["data", "Data Engineering"],
  ["cloud", "Cloud Infrastructure"],
] as const;

export function OnboardingQuestions({
  onComplete,
  redesign = false,
}: {
  onComplete: () => void;
  redesign?: boolean;
}) {
  const t = useTranslations("onboarding");
  const entry = useTranslations("redesign.join.questions");
  const questionRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  const [error, setError] = useState(false);
  const [step, setStep] = useState(0);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [interests, setInterests] = useState<string[]>([]);
  const [customInterest, setCustomInterest] = useState("");
  const [experience, setExperience] = useState<Experience | null>(null);

  useEffect(() => {
    if (redesign && moved.current) questionRef.current?.focus();
  }, [redesign, step]);

  const saveIntent = api.onboarding.saveIntent.useMutation({
    onSuccess: () => onComplete(),
    onError: () => {
      if (redesign) setError(true);
    },
  });
  const skipIntent = api.onboarding.skipIntent.useMutation({
    onSuccess: () => onComplete(),
    onError: () => {
      if (redesign) setError(true);
    },
  });

  const handleSkip = () => {
    if (redesign) setError(false);
    skipIntent.mutate();
  };

  const handleNext = () => {
    if (redesign) setError(false);
    if (step < 2) {
      moved.current = true;
      setStep((prev) => prev + 1);
    } else if (intent && experience) {
      const allInterests = customInterest.trim()
        ? [...interests, customInterest.trim()]
        : interests;
      saveIntent.mutate({
        intent,
        interests: allInterests,
        experienceLevel: experience,
      });
    }
  };

  const canProceed =
    (step === 0 && intent !== null) ||
    (step === 1 && interests.length > 0) ||
    (step === 2 && experience !== null);

  const toggleInterest = (interest: string) => {
    setInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : [...prev, interest],
    );
  };

  const intentOptions = [
    ["learning", t("intentLearning")],
    ["networking", t("intentNetworking")],
    ["expertise", t("intentExpertise")],
    ["hiring", t("intentHiring")],
    ["all", t("intentAll")],
  ] as const;
  const experienceOptions = [
    ["junior", t("expJunior")],
    ["mid", t("expMid")],
    ["senior", t("expSenior")],
    ["lead", t("expLead")],
  ] as const;

  if (redesign) {
    const progress = entry("progress", { step: step + 1, total: 3 });
    const busy = saveIntent.isPending || skipIntent.isPending;
    const title = [t("q1Title"), t("q2Title"), t("q3Title")][step];
    const description = [t("q1Subtitle"), t("q2Subtitle"), t("q3Subtitle")][
      step
    ];
    return (
      <div className="mx-auto max-w-lg space-y-5">
        <div className="space-y-2">
          <SectionLabel as="p" bordered={false}>
            {progress}
          </SectionLabel>
          <progress
            aria-label={progress}
            max={3}
            value={step + 1}
            className="accent-foreground block h-1.5 w-full"
          />
        </div>
        <div className="space-y-2">
          <h2
            ref={questionRef}
            id="onboarding-question"
            tabIndex={-1}
            className="focus-visible:ring-ring rounded-sm text-xl font-semibold tracking-tight focus-visible:ring-2 focus-visible:outline-none sm:text-2xl"
          >
            {title}
          </h2>
          <p
            id="onboarding-question-help"
            className="text-muted-foreground text-sm leading-relaxed"
          >
            {description}
          </p>
        </div>
        <fieldset
          aria-labelledby="onboarding-question"
          aria-describedby="onboarding-question-help"
          disabled={busy}
          className="min-w-0 space-y-2"
        >
          {step === 0 &&
            intentOptions.map(([value, label]) => (
              <QuestionChoice
                key={value}
                type="radio"
                name="intent"
                checked={intent === value}
                label={label}
                onChange={() => setIntent(value)}
              />
            ))}
          {step === 1 && (
            <>
              {INTEREST_OPTIONS.map(([key, option]) => (
                <QuestionChoice
                  key={option}
                  type="checkbox"
                  name="interests"
                  checked={interests.includes(option)}
                  label={entry(`interest.${key}`)}
                  onChange={() => toggleInterest(option)}
                />
              ))}
              <div className="space-y-2 pt-2">
                <Label htmlFor="onboarding-custom-interest">
                  {t("otherInterest")}
                </Label>
                <Input
                  id="onboarding-custom-interest"
                  className="h-11"
                  value={customInterest}
                  onChange={(event) => setCustomInterest(event.target.value)}
                />
              </div>
            </>
          )}
          {step === 2 &&
            experienceOptions.map(([value, label]) => (
              <QuestionChoice
                key={value}
                type="radio"
                name="experience"
                checked={experience === value}
                label={label}
                onChange={() => setExperience(value)}
              />
            ))}
        </fieldset>
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {entry("saveError")}
          </p>
        )}
        <div className="border-border flex flex-wrap items-center justify-between gap-2 border-t pt-4">
          <div className="flex flex-wrap gap-x-2">
            {step > 0 && (
              <Button
                type="button"
                variant="outline"
                className="min-h-11 shadow-none"
                disabled={busy}
                onClick={() => {
                  setError(false);
                  moved.current = true;
                  setStep((value) => value - 1);
                }}
              >
                {entry("back")}
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              className="text-muted-foreground min-h-11"
              disabled={busy}
              onClick={handleSkip}
            >
              {t("skip")}
            </Button>
          </div>
          <Button
            type="button"
            className="min-h-11 whitespace-normal"
            aria-busy={busy}
            disabled={!canProceed || busy}
            onClick={handleNext}
          >
            {busy ? entry("saving") : step === 2 ? t("finish") : t("next")}
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg">
      {/* Progress indicator */}
      <div className="mb-8 flex items-center justify-center gap-2">
        {[0, 1, 2].map((n) => (
          <div
            key={n}
            className={`h-1.5 w-12 rounded-full transition-colors ${
              n <= step ? "bg-primary" : "bg-secondary"
            }`}
          />
        ))}
      </div>

      {/* Step 0: Intent */}
      {step === 0 && (
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {t("q1Title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("q1Subtitle")}
          </p>
          <div className="mt-6 space-y-2">
            {intentOptions.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setIntent(value)}
                className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                  intent === value
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Interests */}
      {step === 1 && (
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {t("q2Title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("q2Subtitle")}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map(([, option]) => (
              <button
                key={option}
                onClick={() => toggleInterest(option)}
                className={`rounded-full border px-4 py-2 font-mono text-xs tracking-wider transition-colors ${
                  interests.includes(option)
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder={t("otherInterest")}
            value={customInterest}
            onChange={(e) => setCustomInterest(e.target.value)}
            className="border-border placeholder:text-muted-foreground focus:border-primary mt-4 w-full rounded-lg border bg-transparent px-4 py-2 text-sm focus:outline-none"
          />
        </div>
      )}

      {/* Step 2: Experience */}
      {step === 2 && (
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            {t("q3Title")}
          </h2>
          <p className="text-muted-foreground mt-1 text-sm">
            {t("q3Subtitle")}
          </p>
          <div className="mt-6 space-y-2">
            {experienceOptions.map(([value, label]) => (
              <button
                key={value}
                onClick={() => setExperience(value)}
                className={`w-full rounded-lg border px-4 py-3 text-left text-sm transition-colors ${
                  experience === value
                    ? "border-primary bg-primary/5 text-foreground"
                    : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="mt-8 flex items-center justify-between">
        <button
          onClick={handleSkip}
          disabled={skipIntent.isPending}
          className="text-muted-foreground hover:text-foreground flex items-center gap-1 text-sm transition-colors"
        >
          <SkipForward className="h-3.5 w-3.5" />
          {t("skip")}
        </button>
        <Button
          onClick={handleNext}
          disabled={!canProceed || saveIntent.isPending}
          className="gap-1 font-mono text-xs tracking-wider"
        >
          {step === 2 ? t("finish") : t("next")}
          <ChevronRight className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

function QuestionChoice({
  type,
  name,
  checked,
  label,
  onChange,
}: {
  type: "radio" | "checkbox";
  name: string;
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <label
      className={cn(
        "border-border hover:bg-muted/50 focus-within:ring-ring flex min-h-11 cursor-pointer items-center gap-3 rounded-md border px-3 py-2 text-sm focus-within:ring-2",
        checked && "border-foreground bg-muted font-medium",
      )}
    >
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="accent-foreground size-4 shrink-0"
      />
      <span>{label}</span>
    </label>
  );
}
