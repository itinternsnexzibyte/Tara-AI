import React from "react";
import { Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { cn } from "@tara/ui";
import { h1, h2, mainButton, ring, textLink, wrap } from "../../components/Page.js";
import { SeoHead } from "../../components/SeoHead.js";

/** Plain text, so that the same words can go into the page's structured data. */
const FAQS: Array<[group: string, items: Array<[question: string, answer: string, link?: [to: string, text: string]]>]> = [
  [
    "Buying and renting",
    [
      ["Do I need an account to look at properties?", "No. You can search, open every property, compare up to four and send an enquiry without one. An account keeps your favourites on all your devices.", ["/properties", "See properties"]],
      ["Is a property on the website still available?", "Properties can sell at short notice. An advisor confirms availability and price with the owner before you visit."],
      ["What does “Verified” mean?", "A member of our staff has gone through that property's documents. It does not replace the checks of your own lawyer and bank. If a property has no such mark, ask us what is still open."],
      ["Some prices are per square yard. What is the total?", "Multiply the rate by the plot size, and ask for the other costs too. The property page shows the unit beside every price."],
      ["How do I book a visit?", "Pick a date in the form on the property page. We call you to agree the time, and can send you a link where you can move or cancel the visit.", ["/properties", "Choose a property"]],
      ["What if nothing suits me?", "Post your requirement with the area, kind of property and budget. We look for it and contact you when something fits.", ["/post-your-requirement", "Post your requirement"]],
    ],
  ],
  [
    "Papers and payment",
    [
      ["Which papers should I check before I pay anything?", "Usually the title deed and the earlier deeds, an encumbrance certificate, the approved layout or building plan, the RERA registration where the project needs one, and tax receipts. Have a lawyer read them. The list depends on the property."],
      ["What is RERA registration?", "Most larger projects must be registered with the state's real estate regulator before they are sold. You can look up a project's registration number on the Telangana RERA website."],
      ["Which costs come on top of the price?", "Stamp duty and registration fees, and often parking, maintenance deposits, club fees or GST on a home that is still being built. Rates change, so ask for a written list for the property you choose."],
      ["Can you help with a home loan?", "We can tell you which papers a bank normally asks for. The bank decides whether and how much it lends."],
    ],
  ],
  [
    "Selling and letting",
    [
      ["How do I list my property?", "Send the details and photos through our form. We check them with you, and nothing goes on the website before that.", ["/submit-your-property", "Submit your property"]],
      ["Who sees my name and number?", "Only our staff. The property page shows our contact details, never yours."],
    ],
  ],
  [
    "Tara and your details",
    [
      ["Who is Tara?", "Tara is the AI assistant in the corner of the page. Tara answers from the properties and records on this website, in English and Telugu, and can pass you on to a person."],
      ["How do I stop messages from you?", "Reply STOP, tell Tara to stop, or write to us. You can also ask us to delete your details.", ["/privacy", "Read the privacy policy"]],
    ],
  ],
];

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: FAQS.flatMap(([, items]) => items).map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })),
};

export function FaqPage() {
  return (
    <div className={cn(wrap, "pt-10 lg:pt-14")}>
      <SeoHead title="Common questions" description="Answers about buying, renting and selling property in Hyderabad with The Hyderabad Properties." jsonLd={JSON_LD} />
      <h1 className={h1}>Common questions</h1>
      {FAQS.map(([group, items]) => (
        <section key={group} className="mt-14 grid gap-6 lg:grid-cols-12 lg:pt-6" aria-labelledby={group.replaceAll(" ", "-")}>
          <h2 id={group.replaceAll(" ", "-")} className={cn(h2, "lg:col-span-4")}>
            {group}
          </h2>
          <div className="border-t border-line lg:col-span-8">
            {items.map(([question, answer, link]) => (
              <details key={question} className="group border-b border-line">
                <summary className={cn("flex min-h-[64px] cursor-pointer list-none items-center justify-between gap-6 py-4 text-[18px] font-semibold leading-6 hover:text-burgundy [&::-webkit-details-marker]:hidden", ring)}>
                  {question}
                  <ChevronDown className="h-5 w-5 shrink-0 text-burgundy transition-transform group-open:rotate-180 motion-reduce:transition-none" aria-hidden="true" />
                </summary>
                <p className="max-w-2xl pb-6 text-[16px] leading-7 text-muted">
                  {answer}
                  {link && (
                    <>
                      {" "}
                      <Link to={link[0]} className={textLink}>
                        {link[1]}
                      </Link>
                    </>
                  )}
                </p>
              </details>
            ))}
          </div>
        </section>
      ))}
      <div className="mt-16 flex flex-wrap items-center gap-6 border-t border-line pt-10">
        <p className="text-[18px]">Your question is not here?</p>
        <Link to="/contact" className={mainButton}>
          Ask us
        </Link>
      </div>
    </div>
  );
}
