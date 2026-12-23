import React from "react";
import { Link } from "react-router-dom";
import { BUSINESS, whatsappUrl } from "@tara/shared";
import { PROPERTY_TYPES, useBrowse } from "../lib/catalogue.js";
import { BrandMark } from "./BrandMark.js";

const link = "inline-block py-1.5 text-beige/85 transition-colors hover:text-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus";

function Column({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="font-display text-[22px] font-medium text-white">{title}</h2>
      <ul className="mt-3">{children}</ul>
    </div>
  );
}

export function SiteFooter() {
  const browse = useBrowse();
  return (
    <footer className="bg-night pb-[var(--dock,0px)] text-[15px] text-beige">
      <div className="mx-auto max-w-[1440px] px-4 pb-28 pt-16 sm:px-8 sm:pb-10 lg:pt-24">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Link to="/" aria-label={`${BUSINESS.name}, home`} className="inline-block text-white">
              <BrandMark />
            </Link>
            <p className="mt-6 max-w-sm leading-7 text-beige/85">
              Homes, plots and commercial property across Hyderabad, with personal guidance from the first conversation to registration.
            </p>
            <address className="mt-6 not-italic leading-7 text-beige/85">
              {BUSINESS.addressLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </address>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-4 lg:col-span-8">
            <Column title="Properties">
              {PROPERTY_TYPES.map((t) => (
                <li key={t.value}>
                  <Link to={browse.type(t.value).to} className={link}>
                    {t.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/projects" className={link}>
                  All projects
                </Link>
              </li>
            </Column>
            <Column title="Locations">
              {browse.areas.filter((a) => browse.area(a).count > 0).slice(0, 6).map((l) => (
                <li key={l}>
                  <Link to={browse.area(l).to} className={link}>
                    {l}
                  </Link>
                </li>
              ))}
            </Column>
            <Column title="Company">
              <li><Link to="/about" className={link}>About us</Link></li>
              <li><Link to="/contact" className={link}>Contact</Link></li>
              <li><Link to="/news" className={link}>News</Link></li>
              <li><Link to="/faqs" className={link}>Common questions</Link></li>
              <li><Link to="/submit-your-property" className={link}>List your property</Link></li>
              <li><Link to="/post-your-requirement" className={link}>Post your requirement</Link></li>
              <li><Link to="/favourites" className={link}>Favourites</Link></li>
              <li><Link to="/tara-ai" className={link}>Tara AI</Link></li>
              <li><Link to="/crm/login" className={link}>Staff sign in</Link></li>
            </Column>
            <Column title="Get in touch">
              <li><a href={`tel:${BUSINESS.phoneE164}`} className={link}>{BUSINESS.phoneDisplay}</a></li>
              <li><a href={whatsappUrl("Hello, I am looking for a property in Hyderabad.")} target="_blank" rel="noopener noreferrer" className={link}>WhatsApp</a></li>
              <li><a href={`mailto:${BUSINESS.email}`} className={link}>Email us</a></li>
            </Column>
          </div>
        </div>
        <div className="mt-14 flex flex-col gap-4 border-t border-night-line pt-6 text-[14px] text-beige/75 md:flex-row md:items-center md:justify-between">
          <p>© {new Date().getFullYear()} {BUSINESS.name}</p>
          <ul className="flex flex-wrap gap-x-5">
            <li><Link to="/privacy" className={link}>Privacy policy</Link></li>
            <li><Link to="/terms" className={link}>Terms and conditions</Link></li>
          </ul>
          <ul className="flex flex-wrap gap-x-5">
            {BUSINESS.social.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} min-w-6`}>
                  {s.name}
                </a>
              </li>
            ))}
          </ul>
          <a href="https://www.nexzibyte.com/" target="_blank" rel="noopener noreferrer" className={link}>
            Built by Nexzibyte Solutions
          </a>
        </div>
      </div>
    </footer>
  );
}
