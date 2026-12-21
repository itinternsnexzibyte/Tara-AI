import React from "react";
import { useQuery } from "@tanstack/react-query";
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
  Sparkles,
  Users,
} from "lucide-react";
import { formatPriceInr } from "@tara/shared";
import { Badge, Button, Card, PropertyIllustration } from "@tara/ui";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";

interface LiveStats {
  updatedAt: string;
  activeProjects: number;
  availableUnits: number;
  totalUnits: number;
  totalEnquiries: number;
  scheduledVisits: number;
  startingPricePaise: number;
  corridors: Array<{
    name: string;
    project: string;
    slug: string;
    minPricePaise: number;
    availableCount: number;
    propertyType: string;
  }>;
}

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
    desc: "Twilio & Meta Cloud API acknowledgements, brochures, site-visit confirmations, and opt-out compliant follow-ups.",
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

  const { data: liveStats } = useQuery({
    queryKey: ["public-live-stats"],
    queryFn: () => apiFetch<LiveStats>("/api/public/live-stats"),
    refetchInterval: 15_000,
  });

  return (
    <div className="min-h-screen bg-[#F6F7F4] text-[#17211F] overflow-x-hidden">
      {/* Glassmorphic Landing Header */}
      <header className="sticky top-0 z-40 border-b border-[#D5DDD9]/80 tara-glass">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-[10px] tara-gradient-dark font-display text-[18px] font-semibold text-[#F4E4C1] transition-transform duration-200 group-hover:scale-105">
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

      {/* Animated Ambient Gradient Hero */}
      <section className="relative tara-hero-mesh border-b border-[#D5DDD9]/70">
        {/* Decorative ambient gradient orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-20 left-[8%] h-72 w-72 rounded-full bg-[#0F4C45]/10 blur-3xl tara-aurora"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-10 right-[6%] h-80 w-80 rounded-full bg-[#B8863B]/15 blur-3xl tara-aurora"
          style={{ animationDelay: "2s" }}
        />

        <div className="relative mx-auto max-w-[1280px] px-4 pt-12 pb-16 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="tara-fade-up inline-flex items-center gap-2 rounded-full border border-[#C8DBD0] bg-white/85 px-3.5 py-1.5 text-[13px] font-semibold text-[#0A302C] backdrop-blur-sm">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#0F4C45] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#0F4C45]" />
                </span>
                <span>
                  Live Hyderabad Inventory •{" "}
                  {liveStats
                    ? `${liveStats.activeProjects} Projects • ${liveStats.availableUnits} Units Ready`
                    : "Connecting live database..."}
                </span>
              </div>

              <h1 className="tara-fade-up tara-delay-1 font-display text-[36px] leading-[44px] sm:text-[52px] sm:leading-[60px] font-semibold tracking-[-0.02em] text-[#0A302C]">
                Capture leads, qualify with{" "}
                <span className="tara-text-gradient">Tara AI</span>, and close site visits faster.
              </h1>

              <p className="tara-fade-up tara-delay-2 max-w-xl text-[16px] leading-[26px] text-[#52635F]">
                One serene, luxury-grade platform connecting your real estate website, WhatsApp
                Business, English &amp; Telugu AI voice and chat agent, lead CRM, field sales, and
                real-time conversion analytics.
              </p>

              <p className="tara-fade-up tara-delay-2 font-telugu text-[15px] text-[#0F4C45]">
                తెలుగు మరియు ఇంగ్లీష్‌లో మాట్లాడే తార AI సేల్స్ అసిస్టెంట్ — రియల్ ఎస్టేట్ లీడ్స్ నుండి సైట్ విజిట్ వరకు పూర్తి ఆటోమేషన్.
              </p>

              <div className="tara-fade-up tara-delay-3 flex flex-wrap items-center gap-3 pt-1">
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
                      Sign up &amp; explore website
                    </Button>
                    <Button size="lg" variant="secondary" onClick={() => navigate("/login")}>
                      Log in to your account
                    </Button>
                  </>
                )}
              </div>

              <div className="tara-fade-up tara-delay-4 flex flex-wrap items-center gap-5 pt-2 text-[13px] font-medium text-[#52635F]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#0F4C45]" /> Consent &amp; opt-out enforced
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-[#0F4C45]" /> Zero invented prices
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#0F4C45]" /> Live PostgreSQL / Prisma data
                </span>
              </div>
            </div>

            {/* Floating Glassmorphic Hero Showcase Card */}
            <div className="lg:col-span-6 tara-fade-up tara-delay-2">
              <div className="tara-float rounded-[18px] border border-white/80 tara-glass p-4 shadow-[0_24px_60px_-18px_rgba(10,48,44,0.22)]">
                <div className="relative aspect-[16/10] overflow-hidden rounded-[12px]">
                  <PropertyIllustration theme="lakeview" />
                  <div className="absolute bottom-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 rounded-[10px] tara-glass border border-white/70 px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#B8863B]" />
                      <span className="text-[13px] font-bold text-[#0A302C]">
                        Real-Time Inventory Pulse
                      </span>
                    </div>
                    <Badge tone="teal">
                      {liveStats
                        ? `Starting ${formatPriceInr(liveStats.startingPricePaise)}`
                        : "Hyderabad Corridors"}
                    </Badge>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                  <div className="rounded-[12px] bg-gradient-to-br from-[#DDE8E2]/80 to-[#F6F7F4] p-3 border border-[#C8DBD0]/60">
                    <p className="font-display text-[22px] font-semibold text-[#0A302C]">
                      {liveStats?.activeProjects ?? 8}
                    </p>
                    <p className="text-[12px] text-[#52635F]">Live Projects</p>
                  </div>
                  <div className="rounded-[12px] bg-gradient-to-br from-[#F7EFE2] to-[#FFFDF9] p-3 border border-[#E8D4B0]/60">
                    <p className="font-display text-[22px] font-semibold text-[#0A302C]">
                      {liveStats?.availableUnits ?? "—"}
                    </p>
                    <p className="text-[12px] text-[#52635F]">Available Units</p>
                  </div>
                  <div className="rounded-[12px] bg-gradient-to-br from-[#DDE8E2]/80 to-[#F6F7F4] p-3 border border-[#C8DBD0]/60">
                    <p className="font-display text-[22px] font-semibold text-[#0A302C]">
                      {liveStats?.totalEnquiries ?? "—"}
                    </p>
                    <p className="text-[12px] text-[#52635F]">Active Leads</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Live Real-Time Hyderabad Corridors Strip */}
          {liveStats && liveStats.corridors.length > 0 && (
            <div className="mt-12 tara-fade-up tara-delay-4">
              <p className="text-[12px] font-bold uppercase tracking-wider text-[#52635F] mb-3">
                Live Hyderabad Corridors (Auto-synced from database)
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {liveStats.corridors.slice(0, 8).map((c) => (
                  <Link
                    key={c.slug}
                    to={`/projects/${c.slug}`}
                    className="tara-card-hover flex items-center justify-between rounded-[12px] border border-[#D5DDD9] bg-white/90 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold text-[#0A302C] truncate">{c.name}</p>
                      <p className="text-[12px] text-[#52635F] truncate">{c.project}</p>
                    </div>
                    <div className="text-right shrink-0 ml-2">
                      <p className="text-[13px] font-bold text-[#0F4C45]">
                        {formatPriceInr(c.minPricePaise, true)}+
                      </p>
                      <p className="text-[11px] text-[#52635F]">{c.availableCount} open</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* End-to-End Business Workflow Strip */}
      <section className="border-b border-[#D5DDD9] bg-white py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-[26px] font-semibold text-[#0A302C] text-center">
            End-to-end real estate sales workflow
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step} className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#C8DBD0] bg-gradient-to-r from-[#DDE8E2]/80 to-[#F6F7F4] px-4 py-2 text-[13px] font-semibold text-[#0A302C]">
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

      {/* 6 Core Platform Pillars with Hover Lift */}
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
              <Card key={item.title} className="tara-card-hover">
                <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-gradient-to-br from-[#DDE8E2] to-[#F7EFE2] text-[#0F4C45]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-[18px] font-bold text-[#0A302C]">{item.title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-[#52635F]">{item.desc}</p>
              </Card>
            );
          })}
        </div>

        <div className="mt-12 rounded-[18px] tara-gradient-dark p-8 sm:p-10 text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_24px_48px_-16px_rgba(10,48,44,0.35)]">
          <div>
            <h3 className="font-display text-[28px] font-semibold">
              Ready to explore Tara Homes &amp; Tara CRM?
            </h3>
            <p className="mt-1.5 text-[14px] text-[#DDE8E2]/85">
              Create your account or log in with a demo role to enter the full website and CRM.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button variant="accent" size="lg" onClick={() => navigate("/signup")}>
              Create account
            </Button>
            <Button variant="secondary" size="lg" onClick={() => navigate("/login")}>
              Log in
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
