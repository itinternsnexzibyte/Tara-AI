import React, { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { Menu, X } from "lucide-react";
import { Button, TaraLogo } from "@tara/ui";
import { FloatingTaraBot } from "./FloatingTaraBot.js";
import { useAuth } from "../context/AuthContext.js";

export function PublicLayout() {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  const navLinks = [
    { to: "/", label: "Home" },
    { to: "/projects", label: "Projects" },
    { to: "/projects?propertyType=PLOT", label: "Plots" },
    { to: "/projects?propertyType=APARTMENT", label: "Apartments" },
    { to: "/about", label: "About" },
    { to: "/contact", label: "Contact" },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-[#101014]">
      <header className="sticky top-0 z-40 border-b border-[#3D3D47]/70 tara-glass-dark text-white">
        <div className="mx-auto flex h-[72px] max-w-[1280px] items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            to="/home"
            className="flex items-center gap-2.5 font-display text-[22px] font-semibold tracking-[-0.02em] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] rounded-[6px] px-1"
          >
            <TaraLogo size={34} />
            <span>Hyderabad Properties</span>
          </Link>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navLinks.map((item) => (
              <NavLink
                key={item.label}
                to={item.to}
                className={({ isActive }) =>
                  `text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1] rounded-[6px] px-1 py-1 ${
                    isActive && !item.to.includes("?")
                      ? "text-white font-bold"
                      : "text-[#D0D1DB] hover:text-white"
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden md:flex items-center gap-3">
            <Link
              to="/crm"
              className="text-[14px] font-medium text-[#D0D1DB] hover:text-white px-2 py-2 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
            >
              Staff CRM
            </Link>
            {user && (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate("/", { replace: true });
                }}
                className="text-[14px] font-medium text-[#D0D1DB] hover:text-white px-2 py-2 rounded-[8px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
              >
                Log out
              </button>
            )}
            <Button size="md" onClick={() => navigate("/contact?intent=visit")}>
              Book a site visit
            </Button>
          </div>

          <button
            type="button"
            className="md:hidden flex h-11 w-11 items-center justify-center rounded-[8px] border border-[#3D3D47] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4169E1]"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((v) => !v)}
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-[#3D3D47] bg-[#101014] px-4 py-4 space-y-2">
            {navLinks.map((item) => (
              <Link
                key={item.label}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className="block rounded-[8px] px-3 py-2.5 text-[15px] font-medium text-[#E6E6E6] hover:bg-[#18181F]"
              >
                {item.label}
              </Link>
            ))}
            <Link
              to="/crm"
              onClick={() => setMobileOpen(false)}
              className="block rounded-[8px] px-3 py-2.5 text-[15px] font-medium text-[#D0D1DB] hover:bg-[#18181F]"
            >
              Staff CRM
            </Link>
            {user && (
              <button
                type="button"
                onClick={async () => {
                  setMobileOpen(false);
                  await logout();
                  navigate("/", { replace: true });
                }}
                className="block w-full text-left rounded-[8px] px-3 py-2.5 text-[15px] font-medium text-[#D0D1DB] hover:bg-[#18181F]"
              >
                Log out
              </button>
            )}
            <div className="pt-2">
              <Button
                className="w-full"
                onClick={() => {
                  setMobileOpen(false);
                  navigate("/contact?intent=visit");
                }}
              >
                Book a site visit
              </Button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1 overflow-x-hidden">
        <Outlet />
      </main>

      <footer className="mt-16 border-t border-[#D0D1DB] bg-white">
        <div className="mx-auto max-w-[1280px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-8 md:grid-cols-4">
            <div className="md:col-span-2">
              <p className="font-display text-[22px] font-semibold text-[#101014]">
                Hyderabad Properties
              </p>
              <p className="mt-2 max-w-md text-[14px] leading-6 text-[#3D3D47]">
                Plots, apartments, and villas around Hyderabad with live inventory and admin-verified
                documentation. Guided site visits assisted by TARA AI in English and Telugu.
              </p>
              <p className="mt-3 font-telugu text-[14px] text-[#4169E1]">
                హైదరాబాద్ పరిసరాల్లో ప్లాట్లు &amp; అపార్ట్‌మెంట్లు — TARA AI తో ఇంగ్లీష్ మరియు తెలుగులో సైట్ విజిట్ సహాయం.
              </p>
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#101014]">Explore</h3>
              <ul className="mt-3 space-y-2 text-[14px] text-[#3D3D47]">
                <li><Link to="/projects" className="hover:text-[#4169E1]">All Projects</Link></li>
                <li><Link to="/projects?propertyType=PLOT" className="hover:text-[#4169E1]">Open Plots</Link></li>
                <li><Link to="/projects?propertyType=APARTMENT" className="hover:text-[#4169E1]">Apartments</Link></li>
                <li><Link to="/projects?propertyType=VILLA" className="hover:text-[#4169E1]">Villas</Link></li>
              </ul>
            </div>
            <div>
              <h3 className="text-[14px] font-bold text-[#101014]">Platform</h3>
              <ul className="mt-3 space-y-2 text-[14px] text-[#3D3D47]">
                <li><Link to="/about" className="hover:text-[#4169E1]">About Hyderabad Properties</Link></li>
                <li><Link to="/contact" className="hover:text-[#4169E1]">Contact &amp; Site Visits</Link></li>
                <li><Link to="/design-system" className="hover:text-[#4169E1]">Design System Gallery</Link></li>
                <li><Link to="/crm" className="hover:text-[#4169E1]">Staff CRM Login</Link></li>
              </ul>
            </div>
          </div>
          <div className="mt-10 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-[#D0D1DB] pt-6 text-[13px] text-[#3D3D47]">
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
            <p>WCAG 2.2 AA • Consent-first communications</p>
          </div>
        </div>
      </footer>

      <FloatingTaraBot />
    </div>
  );
}
