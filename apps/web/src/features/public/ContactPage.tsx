import React from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { BUSINESS, whatsappUrl } from "@tara/shared";
import { cn } from "@tara/ui";
import { EnquiryForm } from "../../components/EnquiryForm.js";
import { h1, h2, ring, textLink, wrap } from "../../components/Page.js";
import { SeoHead } from "../../components/SeoHead.js";

const { latitude, longitude } = BUSINESS.map;
const MAP = `https://www.openstreetmap.org/export/embed.html?bbox=${longitude - 0.012},${latitude - 0.007},${longitude + 0.012},${latitude + 0.007}&marker=${latitude},${longitude}`;
const DIRECTIONS = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;
const row = cn("flex min-h-[60px] items-center gap-4 border-b border-line text-[17px] font-semibold transition-colors hover:text-burgundy", ring);

export function ContactPage() {
  // Older links carry the area or type somebody was looking at
  const [params] = useSearchParams();
  const area = params.get("area")?.slice(0, 80);
  const type = params.get("type")?.slice(0, 80);
  return (
    <>
      <SeoHead title="Contact us" description="Call, message or visit The Hyderabad Properties in Madhapur, or send an enquiry and book a site visit." />
      <div className={cn(wrap, "grid gap-12 pt-10 lg:grid-cols-12 lg:pt-14")}>
        <div className="lg:col-span-5">
          <h1 className={h1}>Talk to us</h1>
          <p className="mt-5 max-w-md text-[17px] leading-7 text-muted">Ask about a property, book a visit, or tell us what you want to sell.</p>
          <ul className="mt-8 border-t border-line">
            <li>
              <a href={`tel:${BUSINESS.phoneE164}`} className={row}>
                <Phone className="h-5 w-5 shrink-0 text-burgundy" aria-hidden="true" /> {BUSINESS.phoneDisplay}
              </a>
            </li>
            <li>
              <a href={whatsappUrl("Hello, I have a question about a property in Hyderabad.")} target="_blank" rel="noopener noreferrer" className={row}>
                <MessageCircle className="h-5 w-5 shrink-0 text-burgundy" aria-hidden="true" /> Chat on WhatsApp
              </a>
            </li>
            <li>
              <a href={`mailto:${BUSINESS.email}`} className={cn(row, "text-[15px] [overflow-wrap:anywhere] sm:text-[17px]")}>
                <Mail className="h-5 w-5 shrink-0 text-burgundy" aria-hidden="true" /> {BUSINESS.email}
              </a>
            </li>
          </ul>
          <p className="mt-8 text-[15px] leading-6 text-muted">
            Looking for something particular?{" "}
            <Link to="/post-your-requirement" className={textLink}>
              Post your requirement
            </Link>
            . Selling or renting out?{" "}
            <Link to="/submit-your-property" className={textLink}>
              Submit your property
            </Link>
            .
          </p>
        </div>
        <section className="border border-line bg-white p-5 sm:p-8 lg:col-span-7" aria-labelledby="enquiry">
          <h2 id="enquiry" className="mb-6 font-display text-[30px] font-medium leading-9">
            Send an enquiry
          </h2>
          <EnquiryForm key={params.toString()} submitLabel="Send enquiry" defaultLocation={area} defaultMessage={type && `I am looking for: ${type}`} />
        </section>
      </div>
      <section className={cn(wrap, "grid gap-8 pt-20 lg:grid-cols-12 lg:pt-28")} aria-labelledby="office">
        <div className="lg:col-span-4">
          <h2 id="office" className={h2}>Our office</h2>
          <address className="mt-5 text-[17px] not-italic leading-8">
            {BUSINESS.addressLines.map((line) => (
              <span key={line} className="block">
                {line}
              </span>
            ))}
          </address>
          <a href={DIRECTIONS} target="_blank" rel="noopener noreferrer" className={cn(textLink, "mt-4 inline-flex min-h-11 items-center")}>
            Get directions
          </a>
          <p className="mt-2 text-[14px] text-muted">Please call before you come, so that someone is free for you.</p>
        </div>
        <iframe title="Map of our office in Madhapur" src={MAP} loading="lazy" referrerPolicy="no-referrer" className="h-[320px] w-full border border-line bg-beige lg:col-span-8 lg:h-[420px]" />
      </section>
    </>
  );
}
