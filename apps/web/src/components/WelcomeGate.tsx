import React, { useEffect, useLayoutEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "react-router-dom";
import type { Settings } from "@tara/shared";
import { Button, Dialog, Input, Select, Textarea } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { apiFetch, ApiClientError } from "../lib/api.js";
import { getAttribution, sourceFromUtm } from "../lib/attribution.js";
import { Consent, Failure, usePublicForm } from "./PublicForm.js";

const KEY = "thp.welcomed";
/** Legal texts have to be readable before agreeing; the others are private links and ad pages with a form of their own. */
const OPEN = /^\/(privacy|terms|(lp|share|visit-pass)\/.+)\/?$/;
const COUNTRIES = [
  ["91", "IN - India (+91)"],
  ["971", "AE - United Arab Emirates (+971)"],
  ["61", "AU - Australia (+61)"],
  ["973", "BH - Bahrain (+973)"],
  ["1", "CA - Canada (+1)", "CA"],
  ["49", "DE - Germany (+49)"],
  ["44", "GB - United Kingdom (+44)"],
  ["353", "IE - Ireland (+353)"],
  ["965", "KW - Kuwait (+965)"],
  ["60", "MY - Malaysia (+60)"],
  ["64", "NZ - New Zealand (+64)"],
  ["968", "OM - Oman (+968)"],
  ["974", "QA - Qatar (+974)"],
  ["966", "SA - Saudi Arabia (+966)"],
  ["65", "SG - Singapore (+65)"],
  ["1", "US - United States (+1)", "US"],
] as const;

/** For browsers that refuse storage: lasts until the page is reloaded. */
let passed = false;
/** Called by every form that gives us the visitor's details, so nobody is asked twice. */
export function rememberVisitor() {
  passed = true;
  try {
    localStorage.setItem(KEY, new Date().toISOString());
  } catch {
    /* see `passed` */
  }
}
function isKnown() {
  try {
    return passed || localStorage.getItem(KEY) !== null;
  } catch {
    return passed;
  }
}

/** Whether the opening form stands between this visitor and the website, and what it says. */
export function useWelcomeGate() {
  const { pathname } = useLocation();
  const { user, loading } = useAuth();
  // The server cannot know the visitor, so it always draws the page without the form
  const [known, setKnown] = useState(true);
  useLayoutEffect(() => setKnown(isKnown()), [pathname]);
  const { data } = useQuery({ queryKey: ["welcome"], queryFn: () => apiFetch<Settings["welcome"]>("/api/public/welcome") });
  const text = data?.enabled && !known && !user && !loading && !OPEN.test(pathname) ? data : null;
  return { text, enter: () => setKnown(true) };
}

interface Sent {
  name: string;
  phone: string;
  callBy: string | null;
}

export function WelcomeGate({ text, onEnter }: { text: Settings["welcome"]; onEnter: () => void }) {
  const { errors, failure, busy, submit, onChange } = usePublicForm();
  const [sent, setSent] = useState<Sent | null>(null);
  const [ourFault, setOurFault] = useState(false);

  useEffect(() => {
    // Keeps the page behind still. Its scrollbar stays in place, so nothing jumps sideways
    const [page, body] = [document.documentElement.style, document.body.style];
    page.overflowY = "scroll";
    body.overflow = "hidden";
    body.height = "100vh";
    return () => {
      page.overflowY = body.overflow = body.height = "";
    };
  }, []);

  if (sent) {
    return (
      <Dialog open title={`Thank you, ${sent.name}`}>
        <p role="status" className="text-[16px] leading-6">
          {promise(sent)}
        </p>
        <Button size="lg" className="mt-6 w-full" onClick={onEnter}>
          Continue to the website
        </Button>
      </Dialog>
    );
  }

  return (
    <Dialog open title="Enquire Now">
      <p className="text-[17px] font-semibold leading-6 text-ink">{text.headline}</p>
      {text.note && <p className="mt-1 text-[14px] text-muted">{text.note}</p>}
      <form
        method="post"
        noValidate
        className="mt-5 space-y-4"
        onChange={onChange}
        onSubmit={(e) =>
          submit(
            e,
            "name",
            (field) => {
              const found: Record<string, string> = {};
              const phone = readPhone(field("country"), field("phone"));
              if (!phone) found.phone = field("country") === "91" ? "Enter a valid 10-digit mobile number." : "Enter a valid mobile number.";
              return found;
            },
            async (field) => {
              setOurFault(false);
              const phone = readPhone(field("country"), field("phone"))!;
              try {
                const res = await apiFetch<{ callBy: string | null }>("/api/public/enquiries", {
                  method: "POST",
                  body: JSON.stringify({
                    name: field("name"),
                    phone,
                    email: field("email"),
                    message: field("message") || undefined,
                    source: sourceFromUtm(getAttribution().utmSource) ?? "WEBSITE",
                    ...getAttribution(),
                    callback: true,
                    consentGranted: true,
                  }),
                });
                rememberVisitor();
                setSent({ name: field("name"), phone, callBy: res.callBy });
              } catch (err) {
                // They did their part; a fault on our side must not keep them out
                setOurFault(!(err instanceof ApiClientError) || err.status === 429 || err.status >= 500);
                throw err;
              }
            }
          )
        }
      >
        <Failure text={failure} />
        <Input label="Full Name" name="name" autoComplete="name" required maxLength={120} error={errors.name} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Country" name="country" autoComplete="off" defaultValue="91">
            {COUNTRIES.map(([code, label, key]) => (
              <option key={key ?? code} value={code}>
                {label}
              </option>
            ))}
          </Select>
          <Input label="Mobile no without country code" name="phone" type="tel" autoComplete="tel-national" required maxLength={16} error={errors.phone} />
        </div>
        <Input label="Email" name="email" type="email" autoComplete="email" maxLength={200} error={errors.email} />
        <Textarea label="Message" name="message" rows={3} maxLength={1000} />
        <Consent error={errors.consentGranted}>
          The Hyderabad Properties may call or message me about this enquiry. See the{" "}
          <Link to="/privacy" className="font-medium text-burgundy underline">
            privacy policy
          </Link>
          .
        </Consent>
        <Button type="submit" size="lg" loading={busy} className="w-full">
          Submit
        </Button>
        {ourFault && failure && (
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => {
              passed = true;
              onEnter();
            }}
          >
            Continue without sending
          </Button>
        )}
      </form>
      <p className="mt-5 flex flex-wrap justify-center gap-x-5 border-t border-line pt-4 text-[14px]">
        <Link to="/login" className="inline-block py-1 font-medium text-burgundy hover:underline">
          Log in to your account
        </Link>
        <Link to="/crm/login" className="inline-block py-1 font-medium text-burgundy hover:underline">
          Staff sign in
        </Link>
      </p>
    </Dialog>
  );
}

/** The full number, or null when it cannot be one. People often type the 0 or the country code as well. */
function readPhone(country: string, typed: string): string | null {
  let digits = typed.replace(/\D/g, "").replace(/^0+/, "");
  if (country === "91" && digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  const good = country === "91" ? /^[6-9]\d{9}$/ : /^\d{7,12}$/;
  return good.test(digits) ? `+${country}${digits}` : null;
}

function promise({ phone, callBy }: Sent): string {
  if (!callBy) return "We have received your enquiry. Our team will be in touch.";
  const at = new Date(callBy);
  if (at.getTime() - Date.now() < 10 * 60_000) return `We will call you on ${phone} within 5 minutes.`;
  const when = at.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", weekday: "long", hour: "numeric", minute: "2-digit" });
  return `Our calling hours are over for now. We will call you on ${phone} by ${when}, India time.`;
}
