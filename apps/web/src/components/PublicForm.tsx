import React, { useState } from "react";
import { ApiClientError } from "../lib/api.js";

/** The person's agreement to be contacted. Never ticked for them. */
export function Consent({ error, children }: { error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-5">
        <input type="checkbox" name="consent" aria-invalid={error ? true : undefined} aria-describedby={error ? "consent-error" : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" />
        <span>{children}</span>
      </label>
      {error && (
        <p id="consent-error" role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

type Read = (name: string) => string;

/** Checks the contact details every public form asks for, then sends, and keeps the messages for both. */
export function usePublicForm() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>, nameField: string, check: (text: Read) => Record<string, string>, send: (text: Read) => Promise<void>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const found = check(text);
    if (text(nameField).length < 2) found[nameField] = "Please enter your full name.";
    // A form with a separate country code counts its digits too
    if ((text("country") + text("phone")).replace(/\D/g, "").length < 10) found.phone ??= "Enter a valid 10-digit mobile number.";
    if (!data.get("consent")) found.consentGranted = "Please tick this so that we may contact you.";
    setFailure(null);
    showErrors(form, found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await send(text);
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "This was not sent. Please try again.");
      showErrors(form, (err instanceof ApiClientError && err.fields) || {});
    } finally {
      setBusy(false);
    }
  }

  function showErrors(form: HTMLFormElement, found: Record<string, string>) {
    setErrors(found);
    // On a long form the first problem can be far above the button
    if (Object.keys(found).length) requestAnimationFrame(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  }
  /** A corrected field stops complaining straight away. */
  function onChange(e: React.FormEvent<HTMLFormElement>) {
    const { name } = e.target as HTMLInputElement;
    const key = name === "consent" ? "consentGranted" : name;
    setErrors(({ [key]: _gone, ...rest }) => rest);
  }
  return { errors, failure, busy, submit, onChange };
}

export function Failure({ text }: { text: string | null }) {
  return text ? (
    <p role="alert" className="border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
      {text}
    </p>
  ) : null;
}

export function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="border-t border-line pt-8">
      <legend className="float-left mb-5 w-full font-display text-[28px] font-medium leading-8">{title}</legend>
      <div className="clear-both grid gap-x-6 gap-y-5 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}

/** Heading on the left, form on the right; stacked on phones. */
export function FormPage({ title, intro, aside, children }: { title: string; intro: string; aside?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-[1440px] gap-10 px-4 pt-10 sm:px-8 lg:grid-cols-12 lg:pt-14">
      <div className="lg:col-span-4">
        <h1 className="text-balance font-display text-[42px] font-medium leading-[46px] tracking-[-0.015em] sm:text-[56px] sm:leading-[60px]">{title}</h1>
        <p className="mt-5 max-w-md text-[17px] leading-7 text-muted">{intro}</p>
        {aside}
      </div>
      <div className="lg:col-span-7 lg:col-start-6">{children}</div>
    </div>
  );
}
