import React, { Suspense, useEffect } from "react";
import { Outlet, useLocation, useNavigationType } from "react-router-dom";
import { SavedProvider } from "../context/SavedContext.js";
import { CompareDock } from "./Dock.js";
import { FloatingTaraBot } from "./FloatingTaraBot.js";
import { Ready } from "./Ready.js";
import { SiteFooter } from "./SiteFooter.js";
import { SiteHeader } from "./SiteHeader.js";
import { useWelcomeGate, WelcomeGate } from "./WelcomeGate.js";

/** Until the first page has started. */
let arriving = true;

export function PublicLayout() {
  const { pathname, hash } = useLocation();
  const gate = useWelcomeGate();
  const how = useNavigationType();
  useEffect(() => {
    // Someone may have scrolled down before the script arrived; moving the page then makes their click miss
    const stay = arriving && how === "POP";
    arriving = false;
    if (hash) document.getElementById(hash.slice(1))?.focus();
    else if (!stay) window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname, hash]);

  return (
    <SavedProvider>
    <div inert={Boolean(gate.text)} className="flex min-h-screen flex-col bg-ivory text-ink">
      <SiteHeader />
      {/* The homepage photograph runs under the header; other pages start below it */}
      <main id="main" className={pathname === "/" ? "flex-1" : "flex-1 pb-16 pt-[76px]"}>
        {/* Keeps the header and footer in place while a page loads */}
        <Suspense fallback={<div className="min-h-screen" />}>
          <Outlet />
          {/* The homepage says so itself, because its lower half arrives separately */}
          {pathname !== "/" && <Ready />}
        </Suspense>
      </main>
      <SiteFooter />
      <CompareDock />
      <FloatingTaraBot />
    </div>
    {gate.text && <WelcomeGate text={gate.text} onEnter={gate.enter} />}
    </SavedProvider>
  );
}
