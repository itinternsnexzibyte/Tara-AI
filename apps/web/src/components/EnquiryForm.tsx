import React, { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { Button, Input, Select, Textarea } from "@tara/ui";
import { apiFetch, ApiClientError } from "../lib/api.js";
import { getAttribution, sourceFromUtm } from "../lib/attribution.js";
import { rememberVisitor } from "./WelcomeGate.js";

export interface EnquiryFormProps {
  projectId?: string;
  projectName?: string;
  defaultLocation?: string;
  defaultMessage?: string;
  source?: string;
  landingPageId?: string;
  compact?: boolean;
  submitLabel?: string;
  onSuccess?: () => void;
}

export function EnquiryForm({
  projectId,
  projectName,
  defaultLocation = "",
  defaultMessage = "",
  source = "WEBSITE",
  landingPageId,
  compact = false,
  submitLabel = "Book a site visit",
  onSuccess,
}: EnquiryFormProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [preferredLocation, setPreferredLocation] = useState(defaultLocation);
  const [configuration, setConfiguration] = useState("");
  const [budgetText, setBudgetText] = useState("");
  const [timeline, setTimeline] = useState("");
  const [preferredVisitDate, setPreferredVisitDate] = useState("");
  const [message, setMessage] = useState(defaultMessage);
  const [consent, setConsent] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<{ leadId: string; merged: boolean } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Please enter your full name.";
    if (phone.replace(/\D/g, "").length < 10) errs.phone = "Enter a valid 10-digit mobile number.";
    if (!consent) errs.consentGranted = "Please confirm communication consent to submit.";

    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setSubmitting(true);

    try {
      const res = await apiFetch<{ lead: { id: string }; merged: boolean }>(
        "/api/public/enquiries",
        {
          method: "POST",
          body: JSON.stringify({
            name: name.trim(),
            phone: phone.trim(),
            email: email.trim(),
            projectId,
            preferredLocation: preferredLocation.trim() || undefined,
            configuration: configuration || undefined,
            budgetText: budgetText || undefined,
            timeline: timeline || undefined,
            preferredVisitDate: preferredVisitDate || undefined,
            message: message.trim() || undefined,
            // An ad link beats the generic source, except on landing pages, which have their own
            source: landingPageId ? source : (sourceFromUtm(getAttribution().utmSource) ?? source),
            ...getAttribution(),
            ...(landingPageId ? { landingPageId } : {}),
            consentGranted: true,
          }),
        }
      );
      setSubmitted({ leadId: res.lead.id, merged: res.merged });
      rememberVisitor();
      onSuccess?.();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setFormError(err.message);
        if (err.fields) setFieldErrors(err.fields);
      } else {
        setFormError("Unable to submit enquiry. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="rounded-card border border-rose-line bg-beige/50 p-6 text-center">
        <CheckCircle2 className="mx-auto h-10 w-10 text-burgundy" />
        <h3 className="mt-3 font-display text-[22px] font-semibold text-ink">
          Enquiry received
        </h3>
        <p className="mt-2 text-[14px] text-muted">
          {submitted.merged
            ? "We updated your existing enquiry with your latest preferences. Our sales team will follow up shortly."
            : "Thank you! Your enquiry has been recorded with your consent. Our team will reach out in English or Telugu."}
        </p>
        <p className="mt-2 text-[12px] font-medium text-burgundy">
          Reference ID: {submitted.leadId.slice(0, 10)}
        </p>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={handleSubmit} noValidate className="space-y-4">
      {projectName && (
        <div className="rounded-control bg-beige/60 px-3.5 py-2.5 text-[14px] font-medium text-ink">
          Enquiring about: <span className="font-bold">{projectName}</span>
        </div>
      )}

      {formError && (
        <div role="alert" className="rounded-control border border-danger-line bg-danger-soft px-3.5 py-2.5 text-[14px] text-danger">
          {formError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Full name"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Ravi Kumar"
          error={fieldErrors.name}
        />
        <Input
          label="Mobile number"
          required
          type="tel"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="98480 12345"
          error={fieldErrors.phone}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <Input
          label="Email (optional)"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="ravi@example.com"
          error={fieldErrors.email}
        />
        <Input
          label="Preferred location"
          value={preferredLocation}
          onChange={(e) => setPreferredLocation(e.target.value)}
          placeholder="For example Kokapet"
        />
      </div>

      <div className={`grid gap-4 ${compact ? "grid-cols-1" : "sm:grid-cols-3"}`}>
        <Select
          label="Looking for"
          value={configuration}
          onChange={(e) => setConfiguration(e.target.value)}
        >
          <option value="">Not decided</option>
          <option value="2 BHK">2 BHK apartment</option>
          <option value="3 BHK">3 BHK apartment</option>
          <option value="Open plot">Open plot</option>
          <option value="4 BHK Villa">4 BHK villa</option>
          <option value="Commercial">Commercial space</option>
        </Select>

        <Select
          label="Budget"
          value={budgetText}
          onChange={(e) => setBudgetText(e.target.value)}
        >
          <option value="">Not decided</option>
          <option value="₹25–45 lakh">₹25–45 lakh</option>
          <option value="₹45–60 lakh">₹45–60 lakh</option>
          <option value="₹60–80 lakh">₹60–80 lakh</option>
          <option value="₹80 lakh–1.2 crore">₹80 lakh–1.2 crore</option>
          <option value="₹1.2–2 crore">₹1.2–2 crore</option>
          <option value="Above ₹2 crore">Above ₹2 crore</option>
        </Select>

        <Select
          label="When"
          value={timeline}
          onChange={(e) => setTimeline(e.target.value)}
        >
          <option value="">Not decided</option>
          <option value="Immediate">Immediately</option>
          <option value="Within 3 months">Within 3 months</option>
          <option value="3–6 months">3–6 months</option>
          <option value="Just exploring">Just exploring</option>
        </Select>
      </div>

      <Input
        label="Preferred site visit date (optional)"
        type="date"
        value={preferredVisitDate}
        onChange={(e) => setPreferredVisitDate(e.target.value)}
      />

      <Textarea
        label="Notes or questions (optional)"
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        placeholder="Let us know your preferred facing, floor, or language (English / Telugu)."
      />

      <div className="space-y-1">
        <label className="flex items-start gap-3 cursor-pointer text-[14px] leading-5 text-ink">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-5 w-5 rounded border-line accent-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
          />
          <span>
            I consent to The Hyderabad Properties contacting me by phone, WhatsApp, or email regarding
            this enquiry. I can opt out at any time.
          </span>
        </label>
        {fieldErrors.consentGranted && (
          <p role="alert" className="text-[13px] font-medium text-danger">
            {fieldErrors.consentGranted}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" loading={submitting} className="w-full sm:w-auto">
        {submitLabel}
      </Button>
    </form>
  );
}
