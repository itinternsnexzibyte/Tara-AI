import React from "react";
import { Link } from "react-router-dom";
import { BUSINESS, whatsappUrl } from "@tara/shared";
import { cn } from "@tara/ui";
import { h1, h2, lineButton, mainButton, wrap } from "../../components/Page.js";
import { ProjectPicture } from "../../components/ProjectPicture.js";
import { Reveal } from "../../components/Reveal.js";
import { SeoHead } from "../../components/SeoHead.js";

const APPROACH: Array<[string, string]> = [
  ["We listen first", "Where you work, who will live there, what you can spend and when you want to move. The search starts from those answers."],
  ["We narrow it down", "You get a short list with the reasons for each choice, and a plain word about what does not fit."],
  ["We walk it with you", "Visits are arranged around your time. Bring your family and ask everything, in English or Telugu."],
  ["We stay until it is done", "Talks with the owner, papers, the bank, registration. The same people keep answering your calls."],
];
/** Each of these describes how this website and the team's process work today. */
const REASONS: Array<[string, string]> = [
  ["Prices with their unit", "A rate per square yard is never shown as if it were the whole price."],
  ["Checked before it is published", "Every property an owner sends in is reviewed by a person first."],
  ["“Verified” is earned", "Staff add that mark only after going through the documents. Without it, ask us what is still open."],
  ["Homes, plots and workspaces", "One team for apartments, villas, open plots and commercial property across the city."],
];

export function AboutPage() {
  return (
    <>
      <SeoHead title="About us" description="The Hyderabad Properties is a real estate advisory in Madhapur that helps people buy, sell and rent property across Hyderabad." />
      <div className={cn(wrap, "grid gap-8 pt-10 lg:grid-cols-12 lg:items-end lg:pt-14")}>
        <h1 className={cn(h1, "lg:col-span-7")}>We help people find their place in Hyderabad.</h1>
        <p className="max-w-lg text-[17px] leading-7 text-muted lg:col-span-4 lg:col-start-9">
          The Hyderabad Properties is a real estate advisory based in Madhapur. We work with people who are buying, selling or renting homes, land and commercial space across the city.
        </p>
      </div>
      <figure className={cn(wrap, "mt-12")}>
        <div className="aspect-[4/3] overflow-hidden bg-beige sm:aspect-[21/9]">
          <ProjectPicture name="" image="/images/projects/cedar.jpg" theme="lakeview" sizes="100vw" className="h-full w-full" />
        </div>
        <figcaption className="mt-2 text-[13px] text-muted">Illustrative photo</figcaption>
      </figure>

      <div className={cn(wrap, "grid gap-12 pt-20 sm:grid-cols-2 lg:grid-cols-12 lg:pt-28")}>
        <section className="lg:col-span-5" aria-labelledby="mission">
          <h2 id="mission" className={h2}>Our mission</h2>
          <p className="mt-5 text-[17px] leading-8 text-muted">To make a large decision feel clear. That means honest information, enough time to think, and someone who picks up the phone.</p>
        </section>
        <section className="lg:col-span-5 lg:col-start-8" aria-labelledby="vision">
          <h2 id="vision" className={h2}>Our vision</h2>
          <p className="mt-5 text-[17px] leading-8 text-muted">A Hyderabad where buying property does not depend on whom you know, because every buyer sees the same facts.</p>
        </section>
      </div>

      <section className="mt-20 bg-night text-white lg:mt-32" aria-labelledby="approach">
        <div className={cn(wrap, "grid gap-10 py-20 lg:grid-cols-12 lg:py-28")}>
          <h2 id="approach" className={cn(h2, "lg:col-span-4")}>How we advise</h2>
          <ol className="lg:col-span-7 lg:col-start-6">
            {APPROACH.map(([title, text]) => (
              <Reveal key={title}>
                <li className="border-t border-night-line py-7">
                  <h3 className="font-display text-[26px] font-medium leading-8 text-gold">{title}</h3>
                  <p className="mt-2 max-w-xl text-[16px] leading-7 text-beige/85">{text}</p>
                </li>
              </Reveal>
            ))}
          </ol>
        </div>
      </section>

      <section className={cn(wrap, "pt-20 lg:pt-28")} aria-labelledby="reasons">
        <h2 id="reasons" className={cn(h2, "max-w-2xl")}>Why people choose to work with us</h2>
        <dl className="mt-10 grid gap-x-16 gap-y-10 sm:grid-cols-2">
          {REASONS.map(([title, text]) => (
            <div key={title}>
              <dt className="text-[18px] font-semibold leading-7">{title}</dt>
              <dd className="mt-1 max-w-md text-[16px] leading-7 text-muted">{text}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={cn(wrap, "pt-20 lg:pt-28")} aria-labelledby="talk">
        <div className="grid gap-8 bg-beige p-6 sm:p-12 lg:grid-cols-[1fr_auto] lg:items-center">
          <div>
            <h2 id="talk" className={h2}>Tell us what you have in mind</h2>
            <p className="mt-3 text-[17px] leading-7 text-muted">Visit us in Madhapur, or call {BUSINESS.phoneDisplay}.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link to="/contact" className={mainButton}>Contact us</Link>
            <a href={whatsappUrl("Hello, I would like to talk to an advisor.")} target="_blank" rel="noopener noreferrer" className={lineButton}>Chat on WhatsApp</a>
          </div>
        </div>
      </section>
    </>
  );
}
