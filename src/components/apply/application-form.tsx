"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch, type Resolver } from "react-hook-form";

import { ApplicationField } from "@/components/apply/application-field";
import { Button } from "@/components/ui/button";
import {
  FieldDescription,
  FieldGroup,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field";
import {
  applicationFormSections,
  type ApplicationField as ApplicationFieldConfig,
  type ApplicationFormSection,
} from "@/content/application-form";
import {
  applicationSchema,
  defaultApplicationValues,
  type ApplicationFormValues,
} from "@/lib/applications/application-schema";
type DraftSaveState = "idle" | "saving" | "saved" | "error";

type ApplyFormProps = {
  onSubmit?: (values: ApplicationFormValues) => void | Promise<void>;
  /** Partial draft persist - no full validation. */
  onSaveDraft?: (values: ApplicationFormValues) => void | Promise<unknown>;
  disabled?: boolean;
  /** Shown when submissions are closed (deadline / mailing-list copy). */
  closedMessage?: string;
  /** Privacy one-liner under the required-fields note. */
  privacyNote?: string;
  /** Shown on the first part while the form is editable. */
  sessionWarning?: string;
  statusHref?: string;
  defaultValues?: ApplicationFormValues;
};

const DRAFT_SAVE_DEBOUNCE_MS = 1500;

type FormStep = {
  id: string;
  title: string;
  description: string;
  sectionIds: string[];
  /** No required fields - Continue and Skip are equivalent. */
  optional?: boolean;
};

/** Wizard chunks so applicants never face the full form as one scroll. */
const FORM_STEPS: FormStep[] = [
  {
    id: "you",
    title: "About you",
    description: "Name, school, and a few basics.",
    sectionIds: ["basics", "school"],
  },
  {
    id: "event",
    title: "Event details",
    description: "Logistics, your hack plans, resume, and links.",
    sectionIds: ["event", "participation", "links"],
  },
  {
    id: "demographics",
    title: "Demographics",
    description: "Required for aggregate reporting - prefer-not-to-say is always an option.",
    sectionIds: ["demographics"],
  },
  {
    id: "optional",
    title: "Optional extras",
    description: "Totally optional - skip the whole part if you want.",
    sectionIds: ["extras"],
    optional: true,
  },
  {
    id: "agreements",
    title: "Review & submit",
    description: "Required agreements, then you're done.",
    sectionIds: ["agreements"],
  },
];

const sectionsById = new Map(
  applicationFormSections.map((section) => [section.id, section]),
);

const FULL_WIDTH_TYPES = new Set([
  "textarea",
  "multiselect",
  "toggle",
  "checkbox",
]);

const FULL_WIDTH_FIELD_IDS = new Set([
  "schoolOther",
  "majorOther",
  "resumeUrl",
  "projectType",
  "softwareType",
  "hardwareType",
  "hasTeam",
  "howHeard",
  "workshopInterest",
  "playlistSong",
]);

function fieldSpan(field: { id: string; type: string }) {
  if (FULL_WIDTH_FIELD_IDS.has(field.id)) {
    return "sm:col-span-2";
  }
  return FULL_WIDTH_TYPES.has(field.type) ? "sm:col-span-2" : "";
}

function isNextRedirectError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_REDIRECT")
  );
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return "Something went wrong submitting your application. Please try again.";
}

function isFieldVisible(
  field: ApplicationFieldConfig,
  values: ApplicationFormValues,
) {
  if (!field.showWhen) return true;
  return values[field.showWhen.fieldId] === field.showWhen.equals;
}

function stepSections(step: FormStep): ApplicationFormSection[] {
  return step.sectionIds
    .map((id) => sectionsById.get(id))
    .filter((section): section is ApplicationFormSection => Boolean(section));
}

function stepFieldIds(step: FormStep, values: ApplicationFormValues): string[] {
  return stepSections(step).flatMap((section) =>
    section.fields
      .filter((field) => isFieldVisible(field, values))
      .map((field) => field.id),
  );
}

function stepIndexForField(fieldId: string): number {
  return FORM_STEPS.findIndex((step) =>
    stepSections(step).some((section) =>
      section.fields.some((field) => field.id === fieldId),
    ),
  );
}

function draftSaveLabel(state: DraftSaveState) {
  switch (state) {
    case "saving":
      return "Saving…";
    case "saved":
      return "Saved";
    case "error":
      return "Couldn't save";
    default:
      return null;
  }
}

function ApplyStepProgress({
  stepIndex,
  step,
  draftSaveState,
}: {
  stepIndex: number;
  step: FormStep;
  draftSaveState: DraftSaveState;
}) {
  const total = FORM_STEPS.length;
  const percent = Math.round(((stepIndex + 1) / total) * 100);
  const saveLabel = draftSaveLabel(draftSaveState);

  return (
    <div
      className="sticky top-16 z-40 -mx-1 border-b border-border bg-background/95 px-1 py-3 backdrop-blur supports-[backdrop-filter]:bg-background/80"
      role="status"
      aria-live="polite"
      aria-label={`Part ${stepIndex + 1} of ${total}: ${step.title}`}
    >
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <p className="font-medium text-foreground">{step.title}</p>
        <div className="flex shrink-0 items-baseline gap-3 tabular-nums text-muted-foreground">
          {saveLabel ? (
            <span
              className={
                draftSaveState === "error" ? "text-destructive" : undefined
              }
            >
              {saveLabel}
            </span>
          ) : null}
          <span>
            Part {stepIndex + 1} of {total}
          </span>
        </div>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-honey transition-[width] duration-300 ease-out"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function StepSections({
  step,
  disabled,
  control,
  register,
  errors,
}: {
  step: FormStep;
  disabled: boolean;
  control: ReturnType<typeof useForm<ApplicationFormValues>>["control"];
  register: ReturnType<typeof useForm<ApplicationFormValues>>["register"];
  errors: ReturnType<typeof useForm<ApplicationFormValues>>["formState"]["errors"];
}) {
  return (
    <>
      {stepSections(step).map((section) => (
        <FieldSet key={section.id} disabled={disabled}>
          <div>
            <FieldLegend className="text-xl font-semibold tracking-tight">
              {section.title}
            </FieldLegend>
            {section.description ? (
              <FieldDescription>{section.description}</FieldDescription>
            ) : null}
          </div>
          <FieldGroup className="grid gap-x-6 gap-y-6 sm:grid-cols-2">
            {section.fields.map((field) => (
              <div key={field.id} className={fieldSpan(field)}>
                <ApplicationField
                  field={field}
                  control={control}
                  register={register}
                  errors={errors}
                />
              </div>
            ))}
          </FieldGroup>
        </FieldSet>
      ))}
    </>
  );
}

export function ApplyForm({
  onSubmit,
  onSaveDraft,
  disabled = false,
  closedMessage,
  privacyNote,
  sessionWarning,
  statusHref = "/apply/status",
  defaultValues,
}: ApplyFormProps) {
  const [stepIndex, setStepIndex] = React.useState(0);
  const [stepError, setStepError] = React.useState<string | null>(null);
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [draftSaveState, setDraftSaveState] =
    React.useState<DraftSaveState>("idle");
  const formTopRef = React.useRef<HTMLDivElement>(null);
  const lastSavedJsonRef = React.useRef(
    JSON.stringify(defaultValues ?? defaultApplicationValues),
  );
  const saveInFlightRef = React.useRef(false);

  const form = useForm<ApplicationFormValues>({
    resolver: zodResolver(applicationSchema) as Resolver<ApplicationFormValues>,
    defaultValues: defaultValues ?? defaultApplicationValues,
    mode: "onBlur",
    shouldFocusError: true,
  });

  const { control, register, trigger, handleSubmit, getValues } = form;
  const { errors, isSubmitting } = form.formState;
  const watchedValues = useWatch({ control }) as ApplicationFormValues;

  const step = FORM_STEPS[stepIndex] ?? FORM_STEPS[0];
  const isFirstStep = stepIndex === 0;
  const isLastStep = stepIndex === FORM_STEPS.length - 1;

  const persistDraft = React.useCallback(
    async (values: ApplicationFormValues) => {
      if (disabled || !onSaveDraft) return false;

      const json = JSON.stringify(values);
      if (json === lastSavedJsonRef.current) {
        setDraftSaveState((prev) => (prev === "error" ? prev : "saved"));
        return true;
      }
      if (saveInFlightRef.current) return false;

      saveInFlightRef.current = true;
      setDraftSaveState("saving");
      try {
        await onSaveDraft(values);
        lastSavedJsonRef.current = json;
        setDraftSaveState("saved");
        return true;
      } catch {
        setDraftSaveState("error");
        return false;
      } finally {
        saveInFlightRef.current = false;
      }
    },
    [disabled, onSaveDraft],
  );

  React.useEffect(() => {
    if (disabled || !onSaveDraft) return;

    const timer = window.setTimeout(() => {
      void persistDraft(watchedValues);
    }, DRAFT_SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [disabled, onSaveDraft, persistDraft, watchedValues]);

  const scrollToFormTop = React.useCallback(() => {
    formTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const goToStep = React.useCallback(
    (nextIndex: number) => {
      setStepError(null);
      setSubmitError(null);
      setStepIndex(nextIndex);
      // Wait a tick so the new step mounts before scrolling.
      requestAnimationFrame(() => scrollToFormTop());
    },
    [scrollToFormTop],
  );

  const goNext = React.useCallback(async () => {
    if (disabled) {
      goToStep(Math.min(stepIndex + 1, FORM_STEPS.length - 1));
      return;
    }

    const fields = stepFieldIds(step, watchedValues);
    const valid = fields.length === 0 ? true : await trigger(fields);

    if (!valid) {
      setStepError("Fix the highlighted fields before continuing.");
      return;
    }

    await persistDraft(getValues());
    goToStep(Math.min(stepIndex + 1, FORM_STEPS.length - 1));
  }, [
    disabled,
    getValues,
    goToStep,
    persistDraft,
    step,
    stepIndex,
    trigger,
    watchedValues,
  ]);

  const goBack = React.useCallback(() => {
    goToStep(Math.max(stepIndex - 1, 0));
  }, [goToStep, stepIndex]);

  const submit = (event: React.FormEvent<HTMLFormElement>) =>
    handleSubmit(
      async (values) => {
        setSubmitError(null);
        try {
          await onSubmit?.(values);
        } catch (error) {
          if (isNextRedirectError(error)) {
            throw error;
          }
          setSubmitError(getErrorMessage(error));
        }
      },
      (validationErrors) => {
        const firstErrorId = Object.keys(validationErrors)[0];
        if (!firstErrorId) return;
        const errorStep = stepIndexForField(firstErrorId);
        if (errorStep >= 0 && errorStep !== stepIndex) {
          goToStep(errorStep);
        }
        setSubmitError("Fix the highlighted fields, then submit again.");
      },
    )(event);

  return (
    <form
      onSubmit={submit}
      noValidate
      className="flex max-w-3xl flex-col gap-8"
    >
      <div ref={formTopRef} className="scroll-mt-28" />

      {!disabled ? (
        <ApplyStepProgress
          stepIndex={stepIndex}
          step={step}
          draftSaveState={onSaveDraft ? draftSaveState : "idle"}
        />
      ) : null}

      {disabled && closedMessage ? (
        <p
          role="status"
          className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-sm text-muted-foreground text-pretty"
        >
          {closedMessage}
        </p>
      ) : null}

      {!disabled && sessionWarning && isFirstStep ? (
        <p
          role="note"
          className="rounded-lg border border-honey/40 bg-honey-soft/60 px-4 py-3 text-sm text-brand text-pretty"
        >
          {sessionWarning}
        </p>
      ) : null}

      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground text-pretty">
          {step.description}
        </p>
      </div>

      <div className="flex flex-col gap-10">
        <StepSections
          step={step}
          disabled={disabled}
          control={control}
          register={register}
          errors={errors}
        />
      </div>

      <div className="flex flex-col gap-4 border-t border-border pt-6">
        {stepError || submitError ? (
          <p
            role="alert"
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive text-pretty"
          >
            {submitError ?? stepError}
          </p>
        ) : null}

        {isLastStep ? (
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex max-w-md flex-col gap-1.5">
              <p className="text-sm text-muted-foreground">
                Fields marked <span className="text-destructive">*</span> are
                required.
              </p>
              {privacyNote ? (
                <p className="text-sm text-muted-foreground text-pretty">
                  {privacyNote}
                </p>
              ) : null}
              <p className="text-sm text-muted-foreground">
                Already submitted?{" "}
                <Link
                  href={statusHref}
                  className="font-medium text-foreground underline-offset-4 hover:underline"
                >
                  Check status
                </Link>
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              <Button
                type="button"
                variant="outline"
                size="xl"
                className="w-full sm:w-auto"
                onClick={goBack}
                disabled={isSubmitting}
              >
                Back
              </Button>
              <Button
                type="submit"
                variant="honey"
                size="xl"
                className="w-full sm:w-auto"
                disabled={disabled || isSubmitting}
              >
                {disabled
                  ? "Submissions closed"
                  : isSubmitting
                    ? "Submitting…"
                    : "Submit application"}
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              {step.optional
                ? "Everything in this part is optional."
                : (
                    <>
                      Fields marked <span className="text-destructive">*</span>{" "}
                      are required.
                    </>
                  )}
            </p>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center">
              {!isFirstStep ? (
                <Button
                  type="button"
                  variant="outline"
                  size="xl"
                  className="w-full sm:w-auto"
                  onClick={goBack}
                >
                  Back
                </Button>
              ) : (
                <p className="text-sm text-muted-foreground sm:mr-auto">
                  Already submitted?{" "}
                  <Link
                    href={statusHref}
                    className="font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Check status
                  </Link>
                </p>
              )}
              {step.optional ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="xl"
                  className="w-full sm:w-auto"
                  onClick={() => {
                    void persistDraft(getValues()).finally(() => {
                      goToStep(stepIndex + 1);
                    });
                  }}
                >
                  Skip for now
                </Button>
              ) : null}
              <Button
                type="button"
                variant="honey"
                size="xl"
                className="w-full sm:w-auto"
                onClick={goNext}
              >
                Continue
              </Button>
            </div>
          </div>
        )}
      </div>
    </form>
  );
}
