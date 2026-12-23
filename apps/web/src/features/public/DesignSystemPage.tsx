import React, { useState } from "react";
import { Badge, Button, Card, Input, Select, TARA_TOKENS } from "@tara/ui";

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
