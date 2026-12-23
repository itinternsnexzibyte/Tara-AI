import React, { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PROPERTY_TYPES } from "@tara/shared";
import { Button, Input, Select, Textarea } from "@tara/ui";
import { Consent, Failure, FormPage, FormSection, usePublicForm } from "../../components/PublicForm.js";
import { SeoHead } from "../../components/SeoHead.js";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";
import { getAttribution, sourceFromUtm } from "../../lib/attribution.js";
import { label } from "../../lib/listings.js";

const BUDGETS = {
  SALE: ["Under ₹50 lakh", "₹50–80 lakh", "₹80 lakh–1.2 crore", "₹1.2–2 crore", "₹2–5 crore", "₹5–10 crore"],
  RENT: ["Under ₹20,000 a month", "₹20,000–40,000 a month", "₹40,000–75,000 a month", "Over ₹75,000 a month"],
};
const wide = "sm:col-span-2";
const Options = ({ values }: { values: string[] }) => (
  <>
    <option value="">Not decided</option>
    {values.map((v) => (
      <option key={v}>{v}</option>
    ))}
  </>
);

/** What someone is looking for. It becomes a lead, with nothing filled in that they did not choose. */
export function RequirementPage() {
  const [params] = useSearchParams();
  const { user } = useAuth();
  const form = usePublicForm();
  const { errors } = form;
  const [purpose, setPurpose] = useState<"SALE" | "RENT">("SALE");
  const [sent, setSent] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (sent) heading.current?.focus();
  }, [sent]);
  const type = PROPERTY_TYPES.find((t) => t === params.get("type")) ?? "";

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
            name: text("name"),
            phone: text("phone"),
            email: text("email"),
            preferredLocation: text("preferredLocation") || undefined,
            propertyType: text("propertyType") || undefined,
            configuration: text("bedrooms") || undefined,
            budgetText: text("budget") || undefined,
            timeline: text("timeline") || undefined,
            message: [purpose === "RENT" ? "Looking to rent" : "Looking to buy", text("message")].filter(Boolean).join("\n"),
            source: sourceFromUtm(utmSource) ?? "WEBSITE",
            utmSource,
            ...rest,
            consentGranted: true,
          }),
        });
        setSent(true);
        window.scrollTo(0, 0);
      }
    );

  if (sent) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8 lg:pt-14">
        <SeoHead title="Requirement received" />
        <h1 ref={heading} tabIndex={-1} className="font-display text-[42px] font-medium leading-[46px] focus:outline-none sm:text-[56px] sm:leading-[60px]">
          We will start looking
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-7 text-muted">An advisor has your requirement and will contact you about properties that fit.</p>
        <Link to="/properties" className="mt-8 inline-flex h-[52px] items-center bg-burgundy px-6 text-[15px] font-semibold text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
          See what is listed now
        </Link>
      </div>
    );
  }

  return (
    <FormPage title="Post your requirement" intro="Tell us what you are looking for. We will check what we have, ask around, and contact you when something fits.">
      <SeoHead title="Post your requirement" description="Tell us the kind of property, area and budget you have in mind, and an advisor will look for it in Hyderabad." />
      <form onSubmit={(e) => void submit(e)} onChange={form.onChange} noValidate className="space-y-10">
        <FormSection title="What you need">
          <Select label="I want to" value={purpose} onChange={(e) => setPurpose(e.target.value as "SALE" | "RENT")}>
            <option value="SALE">Buy</option>
            <option value="RENT">Rent</option>
          </Select>
          <Select label="Kind of property" name="propertyType" defaultValue={type}>
            <option value="">Not decided</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          <div className={wide}>
            <Input label="Preferred areas" name="preferredLocation" maxLength={120} placeholder="Kompally, Shamirpet" defaultValue={params.get("area")?.slice(0, 120)} error={errors.preferredLocation} />
          </div>
          <Select key={purpose} label="Budget" name="budget">
            <Options values={BUDGETS[purpose]} />
          </Select>
          <Select label="Bedrooms" name="bedrooms">
            <Options values={["1 BHK", "2 BHK", "3 BHK", "4 BHK", "5 BHK or more"]} />
          </Select>
          <div className={wide}>
            <Select label="When" name="timeline">
              <Options values={["Immediate", "Within 3 months", "3–6 months", "Just exploring"]} />
            </Select>
          </div>
          <div className={wide}>
            <Textarea label="Anything else (optional)" name="message" rows={4} maxLength={800} error={errors.message} />
          </div>
        </FormSection>
        <FormSection title="Your details">
          <Input label="Full name" name="name" required autoComplete="name" defaultValue={user?.name} error={errors.name} />
          <Input label="Phone number" name="phone" type="tel" required autoComplete="tel" error={errors.phone} />
          <div className={wide}>
            <Input label="Email (optional)" name="email" type="email" autoComplete="email" defaultValue={user?.email} error={errors.email} />
          </div>
          <div className={wide}>
            <Consent error={errors.consentGranted}>The Hyderabad Properties may contact me about this by phone, WhatsApp or email.</Consent>
          </div>
        </FormSection>
        <Failure text={form.failure} />
        <Button type="submit" size="lg" loading={form.busy} className="w-full sm:w-auto">
          Send requirement
        </Button>
      </form>
    </FormPage>
  );
}
