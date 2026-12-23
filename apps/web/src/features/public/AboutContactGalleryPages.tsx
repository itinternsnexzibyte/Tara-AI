import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Building2, Clock, Mail, MapPin, Phone } from "lucide-react";
import { BUSINESS } from "@tara/shared";
import { Badge, Button, Card, Input, Select, TARA_TOKENS } from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { SeoHead } from "../../components/SeoHead.js";

export function AboutPage() {
  return (
    <div className="mx-auto max-w-[1000px] px-4 py-12 sm:px-6 lg:px-8 space-y-8">
      <SeoHead
        title="About The Hyderabad Properties"
        description="Learn how The Hyderabad Properties pairs admin-verified project documentation and live inventory with TARA AI."
      />
      <div>
        <Badge tone="teal">About The Hyderabad Properties</Badge>
        <h1 className="mt-3 font-display text-[32px] leading-[40px] sm:text-[40px] sm:leading-[48px] font-semibold text-ink">
          Calm, transparent home buying around Hyderabad.
        </h1>
        <p className="mt-4 text-[16px] leading-[26px] text-muted">
          The Hyderabad Properties pairs admin-verified project records with TARA AI —
          our bilingual English and Telugu AI assistant — so buyers receive accurate inventory,
          source-dated approvals, and punctual weekend walkthroughs without pressure or guesswork.
        </p>
      </div>

      <div className="grid gap-6 sm:grid-cols-3">
        <Card>
          <Building2 className="h-6 w-6 text-burgundy" />
          <h2 className="mt-4 text-[18px] font-bold text-ink">Curated Corridors</h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            Narapally, Ghatkesar, Kompally, Uppal, Shamshabad, and Miyapur — chosen for
            infrastructure growth and clear titles.
          </p>
        </Card>
        <Card>
          <Clock className="h-6 w-6 text-burgundy" />
          <h2 className="mt-4 text-[18px] font-bold text-ink">Live Inventory Truth</h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            Every price in lakh and crore and every unit status is read directly from our live CRM
            database.
          </p>
        </Card>
        <Card>
          <MapPin className="h-6 w-6 text-burgundy" />
          <h2 className="mt-4 text-[18px] font-bold text-ink">Guided Site Visits</h2>
          <p className="mt-2 text-[14px] leading-6 text-muted">
            Dedicated local field executives walk you through the property, documents, and
            neighbourhood in English or Telugu.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function ContactPage() {
  // The homepage sends people here when nothing is listed for what they chose
  const [params] = useSearchParams();
  const area = params.get("area")?.slice(0, 80);
  const type = params.get("type")?.slice(0, 80);
  return (
    <div className="mx-auto max-w-[1140px] px-4 py-12 sm:px-6 lg:px-8">
      <SeoHead
        title="Contact & Site Visit Enquiry"
        description="Book a guided site visit or submit a consent-recorded property enquiry with The Hyderabad Properties."
      />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-5">
          <h1 className="font-display text-[32px] leading-[40px] font-semibold text-ink">
            Book a site visit or ask a question
          </h1>
          <p className="text-[15px] leading-6 text-muted">
            Share your preferred area, budget, and timing. Your enquiry is routed straight to our
            CRM with recorded consent.
          </p>
          <Card className="space-y-4">
            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-5 w-5 text-burgundy" />
              <div>
                <p className="text-[14px] font-bold text-ink">{BUSINESS.name}</p>
                <p className="text-[14px] text-muted">{BUSINESS.addressLines.join(", ")}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="h-5 w-5 text-burgundy" />
              <a href={`tel:${BUSINESS.phoneE164}`} className="text-[14px] font-medium text-ink hover:underline">{BUSINESS.phoneDisplay}</a>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-5 w-5 text-burgundy" />
              <a href={`mailto:${BUSINESS.email}`} className="text-[14px] font-medium text-ink break-all hover:underline">{BUSINESS.email}</a>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-7">
          <Card>
            <EnquiryForm key={params.toString()} defaultLocation={area} defaultMessage={type && `I am looking for: ${type}`} />
          </Card>
        </div>
      </div>
    </div>
  );
}

/**
 * Phase 2 Design System Gallery — verifies every token, font, and button state (mouse + keyboard).
 */
export function DesignSystemPage() {
  const [loadingDemo, setLoadingDemo] = useState(false);

  function triggerLoading() {
    setLoadingDemo(true);
    setTimeout(() => setLoadingDemo(false), 1800);
  }

  return (
    <div className="mx-auto max-w-[1140px] px-4 py-12 sm:px-6 lg:px-8 space-y-10">
      <div>
        <Badge tone="teal">Phase 2 • packages/ui</Badge>
        <h1 className="mt-3 font-display text-[32px] leading-[40px] font-semibold text-ink">
          Design system
        </h1>
        <p className="mt-2 text-[15px] text-muted">
          Burgundy actions, champagne gold accents and warm ivory paper, set in Cormorant Garamond, Manrope and
          Noto Sans Telugu, with WCAG 2.2 AA contrast.
        </p>
      </div>

      {/* Color tokens */}
      <Card>
        <h2 className="text-[20px] font-bold text-ink">Color Tokens</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Object.entries(TARA_TOKENS.colors).map(([name, hex]) => (
            <div key={name} className="rounded-card border border-line p-3">
              <div
                className="h-14 w-full rounded-control border border-black/10"
                style={{ backgroundColor: hex }}
              />
              <p className="mt-2 text-[14px] font-bold text-ink">{name}</p>
              <p className="text-[12px] font-mono text-muted">{hex}</p>
            </div>
          ))}
        </div>
      </Card>

      {/* Typography */}
      <Card className="space-y-4">
        <h2 className="text-[20px] font-bold text-ink">Typography</h2>
        <div className="space-y-3 border-t border-line pt-4">
          <p className="font-display text-[40px] leading-[48px] font-semibold text-ink">
            Display — Cormorant Garamond
          </p>
          <p className="font-display text-[30px] leading-[38px] font-semibold text-ink">
            Page title — Cormorant Garamond
          </p>
          <p className="text-[20px] leading-[28px] font-bold text-ink">
            Section title — Manrope
          </p>
          <p className="text-[16px] leading-[26px] text-ink">
            Body — Manrope. Plots and apartments around Hyderabad with admin-verified
            documentation and live inventory timestamps.
          </p>
          <p className="font-telugu text-[16px] leading-[28px] text-burgundy">
            Telugu — Noto Sans Telugu (16/28): హైదరాబాద్ పరిసరాల్లో మీ కలల ఇల్లు మరియు ఓపెన్ ప్లాట్లు.
          </p>
        </div>
      </Card>

      {/* Buttons */}
      <Card className="space-y-6">
        <div>
          <h2 className="text-[20px] font-bold text-ink">Buttons & States</h2>
          <p className="mt-1 text-[14px] text-muted">
            Tab through buttons to verify the keyboard focus ring. Click &ldquo;Test
            loading&rdquo; to verify spinner and double-click lock.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary">Book a site visit</Button>
          <Button variant="secondary">Talk to Tara</Button>
          <Button variant="accent">Search</Button>
          <Button variant="text">View brochure</Button>
          <Button variant="destructive">Delete lead</Button>
          <Button variant="primary" disabled>
            Disabled
          </Button>
          <Button variant="primary" loading={loadingDemo} onClick={triggerLoading}>
            {loadingDemo ? "Booking..." : "Test loading"}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-line pt-4">
          <Button size="sm">Small (36px)</Button>
          <Button size="md">Default (44px)</Button>
          <Button size="lg">Large (52px)</Button>
        </div>
      </Card>

      {/* Form controls */}
      <Card className="space-y-4">
        <h2 className="text-[20px] font-bold text-ink">Form Controls</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Input label="Location" placeholder="Narapally" hint="Hyderabad growth corridor" />
          <Input label="Mobile number" defaultValue="98480" error="Enter a valid 10-digit number" />
          <Select label="Budget">
            <option>₹60–80 lakh</option>
            <option>₹1.4 crore</option>
          </Select>
        </div>
      </Card>
    </div>
  );
}
