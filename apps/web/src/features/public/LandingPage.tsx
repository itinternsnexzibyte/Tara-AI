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
import { Button, Card, TaraLogo } from "@tara/ui";
import { FloatingTaraBot } from "../../components/FloatingTaraBot.js";
import { useAuth } from "../../context/AuthContext.js";
import { SeoHead } from "../../components/SeoHead.js";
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
    desc: "Admin-verified project records, live flat & plot inventory in lakh/crore, brochures, and tracked landing pages.",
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
  "Campaign & Landing Page",
  "Enquiry & Consent",
  "Unique Lead ID",
  "Tara AI Voice / WhatsApp",
  "Hot / Warm / Cold Score",
  "Site Visit Scheduled",
  "Booking & Analytics",
];

export function LandingPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const { data: liveStats } = useQuery({
    queryKey: ["public-live-stats"],
    queryFn: () => apiFetch<LiveStats>("/api/public/live-stats"),
    refetchInterval: 15_000,
  });

  const marqueeItems = liveStats?.corridors?.length
    ? [...liveStats.corridors, ...liveStats.corridors]
    : [];

  return (
    <div className="min-h-screen bg-[#F4F5F7] text-[#101014] overflow-x-hidden">
      <SeoHead
        title="AI Real Estate Sales Automation & Hyderabad Properties"
        description="Tara AI powers Hyderabad Properties with live inventory, consent-first lead capture, bilingual English/Telugu AI assistance, WhatsApp & SMS follow-ups, and role-based CRM dashboards."
      />
      {/* Dark-Mode Minimalist SaaS Header */}
      <header className="sticky top-0 z-40 border-b border-[#3D3D47]/60 tara-glass-dark">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to={user ? "/home" : "/login"} className="flex items-center gap-2.5 group">
            <TaraLogo
              size={38}
              className="transition-transform duration-200 group-hover:scale-105 shadow-[0_6px_20px_-4px_rgba(65,105,225,0.55)] rounded-[10px]"
            />
            <div>
              <span className="font-display text-[20px] font-semibold text-white">
                Hyderabad Properties
              </span>
              <span className="hidden xl:inline ml-2 text-[12px] font-medium text-[#D0D1DB]/75">
                Powered by TARA AI
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-[14px] font-medium text-[#D0D1DB]" aria-label="Landing navigation">
            <Link to="/" className="text-white font-semibold hover:text-white transition-colors">Home</Link>
            <Link to={user ? "/projects" : "/login"} className="hover:text-white transition-colors">Projects</Link>
            <Link to={user ? "/projects?propertyType=PLOT" : "/login"} className="hover:text-white transition-colors">Plots</Link>
            <Link to={user ? "/projects?propertyType=APARTMENT" : "/login"} className="hover:text-white transition-colors">Apartments</Link>
            <Link to={user ? "/about" : "/login"} className="hover:text-white transition-colors">About</Link>
            <Link to={user ? "/contact" : "/login"} className="hover:text-white transition-colors">Contact</Link>
          </nav>

          <div className="flex items-center gap-3">
            {user ? (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
                  onClick={() => navigate("/home")}
                >
                  Open Website
                </Button>
                <Button size="md" onClick={() => navigate("/crm")}>
                  Open CRM
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="secondary"
                  size="md"
                  className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
                  onClick={() => navigate("/login")}
                >
                  Log in
                </Button>
                <Button size="md" onClick={() => navigate("/signup")}>
                  Book a Demo
                </Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Dark Shadow (#101014) SaaS Hero with Animated Grid, Aurora Orbs & Live Kanban/Analytics Preview */}
      <section className="relative tara-saas-hero text-white border-b border-[#3D3D47]/60">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 tara-grid-bg opacity-70" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-[10%] h-80 w-80 rounded-full bg-[#4169E1]/25 blur-3xl tara-aurora"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-0 right-[8%] h-80 w-80 rounded-full bg-[#3D3D47]/45 blur-3xl tara-aurora"
          style={{ animationDelay: "3s" }}
        />

        <div className="relative mx-auto max-w-[1280px] px-4 pt-14 pb-16 sm:px-6 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6 space-y-6">
              <div className="tara-fade-up inline-flex items-center gap-2 rounded-full border border-[#3D3D47] bg-[#18181F]/90 px-3.5 py-1.5 text-[13px] font-semibold text-[#D0D1DB]">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#4169E1] opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#4169E1]" />
                </span>
                <span>
                  Live Dataset •{" "}
                  {liveStats
                    ? `${liveStats.activeProjects} Projects • ${liveStats.availableUnits} Units Open`
                    : "Syncing live database..."}
                </span>
              </div>

              <h1 className="tara-fade-up tara-delay-1 font-display text-[36px] leading-[44px] sm:text-[52px] sm:leading-[60px] font-semibold tracking-[-0.02em] text-white">
                Capture leads, qualify with{" "}
                <span className="tara-text-gradient">Tara AI</span>, and close site visits faster.
              </h1>

              <p className="tara-fade-up tara-delay-2 max-w-xl text-[16px] leading-[26px] text-[#D0D1DB]">
                Minimalist, high-velocity real estate OS connecting your property website, WhatsApp
                Business, English &amp; Telugu AI voice agent, Kanban CRM, and live analytics.
              </p>

              <div className="tara-fade-up tara-delay-3 flex flex-wrap items-center gap-3 pt-1">
                {user ? (
                  <>
                    <Button
                      size="lg"
                      rightIcon={<ArrowRight className="h-4 w-4" />}
                      onClick={() => navigate("/home")}
                    >
                      Enter Hyderabad Properties
                    </Button>
                    <Button
                      size="lg"
                      variant="secondary"
                      className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
                      onClick={() => navigate("/crm")}
                    >
                      Open Tara CRM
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
                    <Button
                      size="lg"
                      variant="secondary"
                      className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
                      onClick={() => navigate("/login")}
                    >
                      Log in
                    </Button>
                  </>
                )}
              </div>

              <div className="tara-fade-up tara-delay-4 flex flex-wrap items-center gap-5 pt-2 text-[13px] font-medium text-[#D0D1DB]/80">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4 text-[#4169E1]" /> Consent &amp; opt-out enforced
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Bot className="h-4 w-4 text-[#4169E1]" /> Zero invented prices
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-[#4169E1]" /> Live PostgreSQL / Prisma
                </span>
              </div>
            </div>

            {/* Live Animated Dark-Mode Kanban & Analytics Preview Widget */}
            <div className="lg:col-span-6 tara-fade-up tara-delay-2">
              <div className="tara-float rounded-[16px] border border-[#3D3D47] bg-[#18181F]/95 p-5 shadow-[0_28px_70px_-16px_rgba(0,0,0,0.65)]">
                {/* Window bar */}
                <div className="flex items-center justify-between border-b border-[#3D3D47]/70 pb-3 mb-4">
                  <div className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3D3D47]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#3D3D47]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4169E1]" />
                    <span className="ml-2 text-[12px] font-semibold text-[#D0D1DB]">
                      Tara CRM • Live Pipeline &amp; Analytics
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[#4169E1]/15 border border-[#4169E1]/40 px-2.5 py-0.5 text-[11px] font-semibold text-[#99B5FF]">
                    <Sparkles className="h-3 w-3" /> Real-time
                  </span>
                </div>

                {/* Live KPI Row */}
                <div className="grid grid-cols-3 gap-3 mb-4">
                  <div className="rounded-[10px] border border-[#3D3D47]/80 bg-[#101014] p-3">
                    <p className="text-[11px] text-[#D0D1DB]/70">Live Projects</p>
                    <p className="mt-1 font-display text-[22px] font-semibold text-white">
                      {liveStats?.activeProjects ?? 8}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-[#3D3D47]/80 bg-[#101014] p-3">
                    <p className="text-[11px] text-[#D0D1DB]/70">Units Available</p>
                    <p className="mt-1 font-display text-[22px] font-semibold text-white">
                      {liveStats?.availableUnits ?? 18}
                    </p>
                  </div>
                  <div className="rounded-[10px] border border-[#4169E1]/50 bg-[#4169E1]/10 p-3">
                    <p className="text-[11px] text-[#D0D1DB]">Active Leads</p>
                    <p className="mt-1 font-display text-[22px] font-semibold text-white">
                      {liveStats?.totalEnquiries ?? 10}
                    </p>
                  </div>
                </div>

                {/* Mini Animated Kanban Columns */}
                <div className="grid grid-cols-3 gap-2.5 mb-4">
                  {[
                    { col: "New", items: ["Farah • 3 BHK", "Divya • Plot"] },
                    { col: "Qualified", items: ["Ravi • ₹80L", "Kiran • ₹1.5 Cr"] },
                    { col: "Site Visit", items: ["Sana • Ghatkesar", "Suresh • Uppal"] },
                  ].map((lane) => (
                    <div
                      key={lane.col}
                      className="rounded-[10px] border border-[#3D3D47]/70 bg-[#101014]/90 p-2.5 space-y-2"
                    >
                      <p className="text-[11px] font-bold uppercase tracking-wide text-[#D0D1DB]">
                        {lane.col}
                      </p>
                      {lane.items.map((card) => (
                        <div
                          key={card}
                          className="rounded-[7px] border border-[#3D3D47]/80 bg-[#1C1C25] px-2.5 py-2 text-[11px] font-medium text-[#E6E6E6] transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#4169E1]"
                        >
                          {card}
                        </div>
                      ))}
                    </div>
                  ))}
                </div>

                {/* Animated Minimalist Analytics Bar Strip */}
                <div className="rounded-[10px] border border-[#3D3D47]/70 bg-[#101014] p-3">
                  <div className="flex items-center justify-between text-[11px] text-[#D0D1DB]/80 mb-2">
                    <span>Weekly Lead Velocity</span>
                    <span className="font-semibold text-[#99B5FF]">
                      Starting {liveStats ? formatPriceInr(liveStats.startingPricePaise) : "₹25 lakh"}
                    </span>
                  </div>
                  <div className="flex items-end gap-2 h-14">
                    {[42, 65, 52, 78, 70, 96].map((h, i) => (
                      <div
                        key={i}
                        className={`flex-1 rounded-t-[4px] tara-bar-anim ${
                          i === 5 ? "bg-[#4169E1]" : "bg-[#3D3D47]"
                        }`}
                        style={{ height: `${h}%`, animationDelay: `${i * 220}ms` }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Infinite Animated Live Corridor Marquee */}
        {marqueeItems.length > 0 && (
          <div className="relative border-t border-[#3D3D47]/70 bg-[#14141B]/90 py-3.5 overflow-hidden">
            <div className="tara-marquee-track gap-4 px-4">
              {marqueeItems.map((c, idx) => (
                <Link
                  key={`${c.slug}-${idx}`}
                  to={`/projects/${c.slug}`}
                  className="inline-flex items-center gap-3 rounded-full border border-[#3D3D47] bg-[#18181F] px-4 py-1.5 text-[13px] text-[#E6E6E6] transition-colors hover:border-[#4169E1] hover:text-white shrink-0"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-[#4169E1]" />
                  <span className="font-bold text-white">{c.name}</span>
                  <span className="text-[#D0D1DB]/75">{c.project}</span>
                  <span className="font-semibold text-[#99B5FF]">
                    {formatPriceInr(c.minPricePaise, true)}+
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Light Neutral (#E6E6E6 / #FFFFFF) Workflow Strip */}
      <section className="border-b border-[#D0D1DB] bg-[#E6E6E6]/60 py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8">
          <h2 className="font-display text-[26px] font-semibold text-[#101014] text-center">
            End-to-end real estate sales workflow
          </h2>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            {WORKFLOW_STEPS.map((step, idx) => (
              <div key={step} className="flex items-center gap-2.5">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#D0D1DB] bg-white px-4 py-2 text-[13px] font-semibold text-[#101014] shadow-xs transition-transform duration-150 hover:-translate-y-0.5">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#101014] text-[11px] font-bold text-white">
                    {idx + 1}
                  </span>
                  {step}
                </span>
                {idx < WORKFLOW_STEPS.length - 1 && (
                  <span className="text-[#3D3D47] font-bold" aria-hidden="true">→</span>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Minimalist Light Cards Section */}
      <section className="mx-auto max-w-[1280px] px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <h2 className="font-display text-[30px] leading-[38px] font-semibold text-[#101014]">
            Built for dense pipelines, clean analytics, and effortless conversion
          </h2>
          <p className="mt-2 text-[15px] text-[#3D3D47]">
            Neutral slate surfaces keep your data readable while a single royal-blue CTA drives
            action across website enquiries, WhatsApp, Voice AI, and CRM.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_PILLARS.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.title} className="tara-card-hover bg-white border-[#D0D1DB]">
                <div className="flex h-11 w-11 items-center justify-center rounded-[10px] bg-[#101014] text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-[18px] font-bold text-[#101014]">{item.title}</h3>
                <p className="mt-2 text-[14px] leading-6 text-[#3D3D47]">{item.desc}</p>
              </Card>
            );
          })}
        </div>

        {/* Shadow Dark Final CTA Banner */}
        <div className="mt-14 rounded-[18px] tara-gradient-dark border border-[#3D3D47] p-8 sm:p-10 text-white flex flex-col sm:flex-row items-center justify-between gap-6 shadow-[0_24px_54px_-16px_rgba(16,16,20,0.45)]">
          <div>
            <h3 className="font-display text-[28px] font-semibold">
              Ready to explore Hyderabad Properties &amp; TARA AI?
            </h3>
            <p className="mt-1.5 text-[14px] text-[#D0D1DB]">
              Create an account or log in with a demo role to explore the live platform.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button size="lg" onClick={() => navigate("/signup")}>
              Book a Demo / Sign up
            </Button>
            <Button
              variant="secondary"
              size="lg"
              className="bg-[#18181F] text-[#E6E6E6] border-[#3D3D47] hover:bg-[#252530] hover:text-white"
              onClick={() => navigate("/login")}
            >
              Log in
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#D0D1DB] bg-white">
        <div className="mx-auto flex max-w-[1280px] flex-col sm:flex-row items-center justify-between gap-4 px-4 py-6 sm:px-6 lg:px-8 text-[13px] text-[#3D3D47]">
          <p>© {new Date().getFullYear()} Hyderabad Properties. Powered by TARA AI.</p>
          <a
            href="https://www.nexzibyte.com/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2.5 rounded-[10px] border border-[#D0D1DB] bg-white px-3.5 py-2 text-[13px] font-semibold text-[#101014] transition-all duration-150 hover:border-[#4169E1] hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
            aria-label="Powered by Nexzibyte Solutions (opens nexzibyte.com)"
          >
            <span className="text-[#52635F] font-medium">Powered by</span>
            <img
              src="/images/nexzibyte-logo.png"
              alt="Nexzibyte Solutions Pvt Ltd"
              className="h-8 w-auto object-contain"
            />
          </a>
          <p>Consent-first communications • English &amp; Telugu</p>
        </div>
      </footer>

      <FloatingTaraBot />
    </div>
  );
}
