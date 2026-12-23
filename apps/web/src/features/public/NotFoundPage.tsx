import React from "react";
import { Link } from "react-router-dom";
import { SeoHead } from "../../components/SeoHead.js";
import { useBrowse } from "../../lib/catalogue.js";

export function NotFoundPage() {
  const browse = useBrowse();
  return (
    <section className="mx-auto flex min-h-[60vh] max-w-[760px] flex-col justify-center px-4 py-20 sm:px-8">
      <SeoHead title="Page not found" />
      <h1 className="font-display text-[44px] font-medium leading-[48px] text-burgundy sm:text-[64px] sm:leading-[66px]">This address leads nowhere.</h1>
      <p className="mt-5 max-w-xl text-[17px] leading-7 text-muted">
        The page may have moved, or the property may no longer be listed. You can browse what is available now or ask us to find something similar.
      </p>
      <div className="mt-8 flex flex-wrap gap-3 text-[15px] font-semibold">
        <Link to={browse.hasListings ? "/properties" : "/projects"} className="inline-flex h-[52px] items-center bg-burgundy px-6 text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2">
          Browse properties
        </Link>
        <Link to="/contact" className="inline-flex h-[52px] items-center border border-burgundy px-6 text-burgundy hover:bg-beige focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
          Contact us
        </Link>
      </div>
    </section>
  );
}
