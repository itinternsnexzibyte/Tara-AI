import React from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  Bot,
  Building2,
  CalendarCheck,
  CheckCircle2,
  MessageCircle,
  PhoneCall,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge, Button, Card, PropertyIllustration } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";

const PLATFORM_PILLARS = [
  {
    icon: Building2,
    title: "Real Estate Website & Inventory",
    desc: "HMDA/RERA approved projects, live flat & plot inventory in lakh/crore, brochures, and tracked landing pages.",
  },
  {
    icon: PhoneCall,
    title: "Tara AI Voice Agent (EN & తెలుగు)",
    desc: "Consent-checked outbound AI voice qualification, structured extraction, summaries, and seamless human handoff.",
  },
  {
    icon: MessageCircle,
    title: "WhatsApp Business Automation",
    desc: "Official Cloud API acknowledgements, brochures, site-visit confirmations, and opt-out compliant follow-ups.",
  },
  {
    icon: Users,
    title: "Lead CRM & Drag-and-Drop Pipeline",
    desc: "Multi-source capture, E.164 deduplication, transparent Hot/Warm/Cold scoring, CSV import, and activity timelines.",
  },
  {
    icon: CalendarCheck,
    title: "Field Sales & Site Visits",
    desc: "Executive assignment, visit scheduling, confirmations, visit outcomes, and Day 1/2/4/7 follow-up sequences.",
  },
  {
    icon: BarChart3,
    title: "Live Executive & Marketing Analytics",
    desc: "100% database-backed KPIs, channel attribution, cost-per-lead, funnel conversion, and one-click CSV exports.",
  },
];

const WORKFLOW_STEPS = [
  "Campaign & Tracked Landing Page",
  "Enquiry & Explicit Consent",
  "Unique Lead ID & Deduplication",
  "Tara AI Voice / Chat / WhatsApp",
  "Explainable Hot / Warm / Cold Score",
  "Executive Assignment & Site Visit",
  "Transactional Booking & Analytics",
];

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#17211F]">
      {/* Landing Header */}
      <header className="sticky top-0 z-40 border-b border-[#D5DDD9] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#0A302C] font-display text-[18px] font-semibold text-[#F4E4C1]">
              T
            </span>
            <div>
              <span className="font-display text-[20px] font-semibold text-[#0A302C]">Tara AI</span>
              <span className="hidden sm:inline ml-2 text-[12px] font-medium text-[#52635F]">
                Real Estate Lead Generation & CRM
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Button variant="secondary" size="md" onClick={() => navigate("/home")}>
                  Open Website
                </Button>
                <Button size="md" onClick={() => navigate("/crm")}>
                  Open CRM
                </Button>
              </>
            ) : (
              <>
                <Button variant="secondary" size="md" onClick={() => navigate("/login")}>
                  Log in
                </Button>
                <Button size="md" onClick={() => navigate("/signup")}>
                  Sign up
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-[1280px] px-4 pt-12 pb-16 sm:px-6 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6 space-y-6">
            <Badge tone="teal">Tara AI • Real Estate Sales Automation Platform</Badge>
            <h1 className="font-display text-[34px] leading-[42px] sm:text-[48px] sm:leading-[56px] font-semibold tracking-[-0.02em] text-[#0A302C]">
              Capture leads, qualify with Tara AI, and close site visits faster.
            </h1>
            <p className="max-w-xl text-[16px] leading-[26px] text-[#52635F]">
              One unified platform connecting your real estate website, WhatsApp Business, English &
              Telugu AI voice and chat agent, lead CRM, field sales, and live conversion analytics.
            </p>
            <p className="font-telugu text-[15px] text-[#0F4C45]">
              తెలుగు మరియు ఇంగ్లీష్‌లో మాట్లాడే తార AI సేల్స్ అసిస్టెంట్ — రియల్ ఎస్టేట్ లీడ్స్ నుండి సైట్ విజిట్ వరకు పూర్తి ఆటోమేషన్.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {user ? (
                <>
                  <Button
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={() => navigate("/home")}
                  >
                    Enter Tara Homes Website
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => navigate("/crm")}>
                    Go to Tara CRM
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    size="lg"
                    rightIcon={<ArrowRight className="h-4 w-4" />}
                    onClick={() => navigate("/signup")}
                  >
                    Sign up & explore website
                  </Button>
                  <Button size="lg" variant="secondary" onClick={() => navigate("/login")}>
                    Log in to your account
                  </Button>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-5 pt-2 text-[13px] font-medium text-[#52635F]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Consent & opt-out enforced
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Bot className="h-4 w-4 text-[#0F4C45]" /> Zero invented prices
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#0F4C45]" /> Role-based CRM access
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <Card padding="sm" className="overflow-hidden">
              <div className="aspect-[16/10] overflow-hidden rounded-[10px]">
                <PropertyIllustration theme="lakeview" />
              </div>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="rounded-[10px] bg-[#DDE8E2]/60 p-3">
                  <p className="font-display text-[20px] font-semibold text-[#0A302C]">EN / తెలుగు</p>
                  <p className="text-[12px] text-[#52635F]">Voice & Chat AI</p>
                </div>
                <div className="rounded-[10px] bg-[#F7EFE2] p-3">
                  <p className="font-display text-[20px] font-semibold text-[#0A302C]">WhatsApp</p>
                  <p className="text-[12px] text-[#52635F]">Cloud API Ready</p>
                </div>
                <div className="rounded-[10px] bg-[#DDE8E2]/60 p-3">
                  <p className="font-display text-[20px] font-semibold text-[#0A302C]">12 Modules</p>
                  <p className="text-[12px] text-[#52635F]">End-to-End CRM</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* End-to-End Business Workflow Strip */}
      <section className="border-y border-[#D5DDD9] bg-white py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-[26px] font-semibold text-[#0A302C] text-center">
            End-to-end real estate sales workflow
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step} className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#C8DBD0] bg-[#DDE8E2]/60 px-4 py-2 text-[13px] font-semibold text-[#0A302C]">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0F4C45] text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  {step}
                </span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <span className="text-[#B8863B] font-bold" aria-hidden="true">→</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6 Core Platform Pillars */}
      <section className="mx-auto max-w-[1280px] px-4 py-14 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-[30px] leading-[38px] font-semibold text-[#0A302C]">
            Everything your real estate sales team needs in one calm system
          </h2>
          <p className="mt-2 text-[15px] text-[#52635F]">
            Sign up or log in to explore the live Tara Homes property website, Tara AI assistant,
            WhatsApp Business console, Voice Agent, and CRM.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title}>
                <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#DDE8E2] text-[#0F4C45]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">{item.title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-[#52635F]">{item.desc}</p>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 rounded-[14px] bg-[#0A302C] p-8 text-white flex flex-col sm:flex-row items-center justify-between gap-6">
          <div>
            <h3 className="font-display text-[26px] font-semibold">
              Ready to explore Tara Homes & Tara CRM?
            </h3>
            <p className="mt-1 text-[14px] text-[#DDE8E2]/80">
              Create your account or log in with a demo role to enter the full website and CRM.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="accent" size="lg" onClick={() => navigate("/signup")}>
              Create account
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => navigate("/login")}
            >
              Log in
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
