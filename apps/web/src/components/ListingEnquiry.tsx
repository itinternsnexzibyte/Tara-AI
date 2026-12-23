import React, { useState } from "react";
import { Button, Input, Textarea } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { apiFetch, ApiClientError } from "../lib/api.js";
import { getAttribution, sourceFromUtm } from "../lib/attribution.js";
import type { Listing } from "../lib/listings.js";

/** A date in India, `days` from now. */
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Asks about one property. It becomes a lead in the CRM, with the property's reference in the notes. */
export function ListingEnquiry({ listing }: { listing: Listing }) {
  const { user } = useAuth();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const text = (name: string) => String(data.get(name) ?? "").trim();
    const found: Record<string, string> = {};
    if (text("name").length < 2) found.name = "Please enter your full name.";
    if (text("phone").replace(/\D/g, "").length < 10) found.phone = "Enter a valid 10-digit mobile number.";
    if (!data.get("consent")) found.consentGranted = "Please tick this so that we may contact you.";
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const { utmSource, ...rest } = getAttribution();
      await apiFetch("/api/public/enquiries", {
        method: "POST",
        body: JSON.stringify({
          listingId: listing.id,
          name: text("name"),
          phone: text("phone"),
          email: text("email"),
          message: text("message") || undefined,
          preferredVisitDate: text("visit") || undefined,
          source: sourceFromUtm(utmSource) ?? "WEBSITE",
          utmSource,
          ...rest,
          consentGranted: true,
        }),
      });
      setSent(true);
    } catch (err) {
      setFailure(err instanceof ApiClientError ? err.message : "Your request was not sent. Please try again.");
      if (err instanceof ApiClientError && err.fields) setErrors(err.fields);
    } finally {
      setBusy(false);
    }
  }

  if (sent) {
    return (
      <div role="status">
        <h2 className="font-display text-[30px] font-medium leading-9">Request received</h2>
        <p className="mt-3 text-[16px] leading-7 text-muted">
          An advisor will contact you about {listing.title} ({listing.referenceId}).
        </p>
      </div>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <h2 className="font-display text-[30px] font-medium leading-9">Ask about this property</h2>
      {failure && (
        <p role="alert" className="border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
          {failure}
        </p>
      )}
      <Input label="Full name" name="name" required autoComplete="name" defaultValue={user?.name} error={errors.name} />
      <Input label="Phone number" name="phone" type="tel" required autoComplete="tel" error={errors.phone} />
      <Input label="Email (optional)" name="email" type="email" autoComplete="email" defaultValue={user?.email} error={errors.email} />
      <Input label="Preferred visit date (optional)" name="visit" type="date" min={day(1)} max={day(180)} />
      <Textarea label="Message (optional)" name="message" rows={3} maxLength={800} />
      <div>
        <label className="flex cursor-pointer items-start gap-3 text-[14px] leading-5">
          <input type="checkbox" name="consent" aria-describedby={errors.consentGranted ? "consent-error" : undefined} className="mt-0.5 h-5 w-5 shrink-0 accent-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus" />
          The Hyderabad Properties may contact me about this by phone, WhatsApp or email.
        </label>
        {errors.consentGranted && (
          <p id="consent-error" role="alert" className="mt-1.5 text-[13px] font-medium text-danger">
            {errors.consentGranted}
          </p>
        )}
      </div>
      <Button type="submit" size="lg" loading={busy} className="w-full">
        Request Property Details
      </Button>
    </form>
  );
}
