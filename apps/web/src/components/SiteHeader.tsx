import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { ChevronDown, Heart, Menu, MessageCircle, Search, X } from "lucide-react";
import { BUSINESS, isStaffRole, whatsappUrl } from "@tara/shared";
import { cn } from "@tara/ui";
import { useAuth } from "../context/AuthContext.js";
import { useSaved } from "../context/SavedContext.js";
import { PROPERTY_TYPES, useBrowse } from "../lib/catalogue.js";
import { BrandMark } from "./BrandMark.js";

const ASK = whatsappUrl("Hello, I am looking for a property in Hyderabad.");
const focusRing = "rounded-control focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

/** Closes a menu on Escape and puts the keyboard back on the button that opened it. */
function useEscape(open: boolean, close: () => void, button: React.RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      close();
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });
}

export function SiteHeader() {
  const { user, logout } = useAuth();
  const browse = useBrowse();
  const { favourites } = useSaved();
  const NAV = [
    ...(browse.hasRentals ? [{ to: "/properties?purpose=RENT", label: "Rent" }] : []),
    { to: browse.type("COMMERCIAL").to, label: "Commercial" },
    { to: browse.type("PLOT").to, label: "Open Plots" },
    { to: browse.type("VILLA").to, label: "Luxury Villas" },
    { to: "/projects", label: "Projects" },
    { to: "/about", label: "About Us" },
  ];
  const savedLabel = favourites.length ? `Favourites, ${favourites.length} saved` : "Favourites";
  const heart = (
    <span className="relative">
      <Heart className="h-5 w-5" aria-hidden="true" />
      {favourites.length > 0 && <span className="absolute -right-2.5 -top-2 min-w-[18px] rounded-full bg-gold px-1 text-center text-[11px] font-bold leading-[18px] text-ink">{favourites.length}</span>}
    </span>
  );
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [buyOpen, setBuyOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const buyButton = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);

  const overPhoto = pathname === "/" && !scrolled && !buyOpen && !menuOpen;
  const locations = browse.areas.filter((a) => browse.area(a).count > 0).slice(0, 12);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    setBuyOpen(false);
    setMenuOpen(false);
  }, [pathname, search]);
  useEffect(() => {
    if (!buyOpen) return;
    const onPointer = (e: PointerEvent) => !header.current?.contains(e.target as Node) && setBuyOpen(false);
    window.addEventListener("pointerdown", onPointer);
    return () => window.removeEventListener("pointerdown", onPointer);
  }, [buyOpen]);
  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);
  useEscape(buyOpen, () => setBuyOpen(false), buyButton);
  useEscape(menuOpen, () => setMenuOpen(false), menuButton);

  async function signOut() {
    setMenuOpen(false);
    await logout();
    navigate("/", { replace: true });
  }

  const link = cn("px-1 py-2 transition-colors", focusRing, overPhoto ? "hover:text-gold" : "hover:text-burgundy");
  const iconLink = cn("flex h-11 w-11 items-center justify-center transition-colors", focusRing, overPhoto ? "hover:text-gold" : "hover:text-burgundy");

  return (
    <header
      ref={header}
      className={cn(
        "fixed inset-x-0 top-0 border-b transition-colors duration-300",
        // The open menu covers the page, including the chat button
        menuOpen ? "z-[60]" : "z-40",
        overPhoto ? "border-white/20 bg-transparent bg-linear-to-b from-night/40 to-night/0 text-white" : "border-line bg-ivory text-ink"
      )}
      onBlur={(e) => {
        if (buyOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) setBuyOpen(false);
      }}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:px-4 focus:py-2 focus:text-ink">
        Skip to content
      </a>
      <div className="mx-auto flex h-[76px] max-w-[1440px] items-center justify-between px-4 sm:px-8 min-[1360px]:gap-6">
        <Link to="/" aria-label={`${BUSINESS.name}, home`} className={focusRing}>
          <BrandMark />
        </Link>

        <nav aria-label="Main" className="hidden items-center gap-5 whitespace-nowrap text-[14px] font-medium min-[1360px]:flex">
          <button
            ref={buyButton}
            type="button"
            aria-expanded={buyOpen}
            aria-controls="buy-menu"
            onClick={() => setBuyOpen((v) => !v)}
            className={cn(link, "inline-flex items-center gap-1")}
          >
            Buy <ChevronDown className={cn("h-4 w-4 transition-transform", buyOpen && "rotate-180")} aria-hidden="true" />
          </button>
          {NAV.map((item) => {
            const current = `${pathname}${search}` === item.to;
            return (
              <Link key={item.label} to={item.to} aria-current={current ? "page" : undefined} className={cn(link, "border-b", current ? "border-gold" : "border-transparent")}>
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-1 whitespace-nowrap text-[14px] font-medium min-[1360px]:flex">
          <Link to={browse.hasListings ? "/properties" : "/projects#search"} aria-label="Search properties" className={iconLink}>
            <Search className="h-5 w-5" />
          </Link>
          <Link to="/favourites" aria-label={savedLabel} className={iconLink}>
            {heart}
          </Link>
          <a href={ASK} target="_blank" rel="noopener noreferrer" aria-label="Chat on WhatsApp" className={iconLink}>
            <MessageCircle className="h-5 w-5" />
          </a>
          {user && isStaffRole(user.role) && (
            <Link to="/crm" className={cn(link, "px-3")}>
              Staff CRM
            </Link>
          )}
          {user ? (
            <button type="button" onClick={signOut} className={cn(link, "px-3")}>
              Log out
            </button>
          ) : (
            <Link to="/login" className={cn(link, "px-3")}>
              Log in
            </Link>
          )}
          <Link
            to="/submit-your-property"
            className={cn("ml-2 h-11 items-center px-5 transition-colors", focusRing, user && isStaffRole(user.role) ? "hidden 2xl:inline-flex" : "inline-flex", overPhoto ? "border border-white/60 hover:bg-white hover:text-ink" : "bg-burgundy text-white hover:bg-burgundy-soft")}
          >
            List your property
          </Link>
        </div>

        <Link to="/favourites" aria-label={savedLabel} className={cn(iconLink, "ml-auto w-10 min-[1360px]:hidden")}>
          {heart}
        </Link>
        <button
          ref={menuButton}
          type="button"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="site-menu"
          onClick={() => setMenuOpen((v) => !v)}
          className={cn("-mr-3 flex h-11 w-11 items-center justify-center min-[1360px]:hidden", focusRing)}
        >
          {menuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </div>

      {buyOpen && (
        <div id="buy-menu" className="site-menu-in absolute inset-x-0 top-full hidden border-b border-line bg-ivory text-ink min-[1360px]:block">
          <div className="mx-auto grid max-w-[1440px] grid-cols-12 gap-12 px-8 py-12">
            <div className="col-span-5">
              <h2 className="text-[14px] font-semibold text-gold-dark">Property type</h2>
              <ul className="mt-4">
                {PROPERTY_TYPES.map((t) => (
                  <li key={t.value} className="border-t border-line">
                    <Link to={browse.type(t.value).to} onClick={() => setBuyOpen(false)} className={cn("flex items-baseline justify-between gap-6 py-3.5 hover:text-burgundy", focusRing)}>
                      <span className="font-display text-[26px] font-medium leading-8">{t.label}</span>
                      <span className="text-[14px] text-muted">{t.note}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-3">
              <h2 className="text-[14px] font-semibold text-gold-dark">Location</h2>
              <ul className="mt-4 columns-2 gap-6 border-t border-line pt-3 text-[15px]">
                {locations.map((l) => (
                  <li key={l}>
                    <Link to={browse.area(l).to} onClick={() => setBuyOpen(false)} className={cn("block py-1.5 hover:text-burgundy", focusRing)}>
                      {l}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <div className="col-span-4 flex flex-col justify-between bg-burgundy p-8 text-white">
              <p className="font-display text-[30px] font-medium leading-9">Tell us what you are looking for. An advisor will take it from there.</p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[15px]">
                <Link to="/contact" onClick={() => setBuyOpen(false)} className={cn("inline-flex h-11 items-center bg-gold px-5 font-semibold text-ink hover:bg-beige", focusRing)}>
                  Talk to an expert
                </Link>
                <a href={`tel:${BUSINESS.phoneE164}`} className={cn("hover:text-gold", focusRing)}>
                  {BUSINESS.phoneDisplay}
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      {menuOpen && (
        <div id="site-menu" className="site-menu-in absolute inset-x-0 top-full h-[calc(100dvh-76px)] overflow-y-auto bg-ivory px-4 pb-10 text-ink sm:px-8 min-[1360px]:hidden">
          <nav aria-label="Main">
            <ul>
              {[{ to: "/", label: "Home" }, { to: browse.type("APARTMENT").to, label: "Apartments" }, ...NAV, { to: "/news", label: "News" }, { to: "/faqs", label: "Common questions" }, { to: "/contact", label: "Contact" }].map((item) => (
                <li key={item.label} className="border-b border-line">
                  <Link to={item.to} onClick={() => setMenuOpen(false)} className={cn("block py-3.5 font-display text-[28px] font-medium leading-8", focusRing)}>
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <div className="mt-8 grid gap-3 text-[15px] font-semibold sm:grid-cols-2">
            <a href={ASK} target="_blank" rel="noopener noreferrer" className={cn("flex h-[52px] items-center justify-center gap-2 bg-burgundy text-white", focusRing)}>
              <MessageCircle className="h-5 w-5" aria-hidden="true" /> Chat on WhatsApp
            </a>
            <Link to="/submit-your-property" onClick={() => setMenuOpen(false)} className={cn("flex h-[52px] items-center justify-center border border-burgundy text-burgundy", focusRing)}>
              List your property
            </Link>
            <Link to="/post-your-requirement" onClick={() => setMenuOpen(false)} className={cn("flex h-[52px] items-center justify-center border border-line sm:col-span-2", focusRing)}>
              Post your requirement
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-6 text-[15px] font-medium">
            <a href={`tel:${BUSINESS.phoneE164}`} className={cn("py-3", focusRing)}>
              {BUSINESS.phoneDisplay}
            </a>
            {user && isStaffRole(user.role) && (
              <Link to="/crm" className={cn("py-3", focusRing)}>
                Staff CRM
              </Link>
            )}
            {user ? (
              <button type="button" onClick={signOut} className={cn("py-3", focusRing)}>
                Log out
              </button>
            ) : (
              <>
                <Link to="/login" className={cn("py-3", focusRing)}>
                  Log in
                </Link>
                <Link to="/signup" className={cn("py-3", focusRing)}>
                  Register
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
