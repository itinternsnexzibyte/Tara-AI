import React, { useState } from "react";
import { Button, Input, Textarea } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { apiFetch } from "../lib/api.js";
import { getAttribution, sourceFromUtm } from "../lib/attribution.js";
import type { Listing } from "../lib/listings.js";
import { Consent, Failure, usePublicForm } from "./PublicForm.js";

/** A date in India, `days` from now. */
const day = (days: number) => new Date(Date.now() + days * 86_400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

/** Asks about one property. It becomes a lead in the CRM, with the property's reference in the notes. */
export function ListingEnquiry({ listing }: { listing: Listing }) {
  const { user } = useAuth();
  const form = usePublicForm();
  const { errors } = form;
  const [sent, setSent] = useState(false);

  const submit = (e: React.FormEvent<HTMLFormElement>) =>
    form.submit(
      e,
      "name",
      () => ({}),
      async (text) => {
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
      }
    );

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
    <form method="post" onSubmit={(e) => void submit(e)} onChange={form.onChange} noValidate className="space-y-4">
      <h2 className="font-display text-[30px] font-medium leading-9">Ask about this property</h2>
      <Failure text={form.failure} />
      <Input label="Full name" name="name" required autoComplete="name" defaultValue={user?.name} error={errors.name} />
      <Input label="Phone number" name="phone" type="tel" required autoComplete="tel" error={errors.phone} />
      <Input label="Email (optional)" name="email" type="email" autoComplete="email" defaultValue={user?.email} error={errors.email} />
      <Input label="Preferred visit date (optional)" name="visit" type="date" min={day(1)} max={day(180)} />
      <Textarea label="Message (optional)" name="message" rows={3} maxLength={800} />
      <Consent error={errors.consentGranted}>The Hyderabad Properties may contact me about this by phone, WhatsApp or email.</Consent>
      <Button type="submit" size="lg" loading={form.busy} className="w-full">
        Request Property Details
      </Button>
    </form>
  );
}
