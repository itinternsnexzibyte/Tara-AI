import React from "react";
import { BUSINESS } from "@tara/shared";
import { h1, textLink } from "../../components/Page.js";
import { SeoHead } from "../../components/SeoHead.js";

/**
 * Drafts for a lawyer to review before launch. They describe what the software does today, so change them
 * together with the software: src/context/SavedContext.tsx, lib/attribution.ts and the API's privacy module.
 */
const UPDATED = "23 December 2026";
type Section = [title: string, ...paragraphs: Array<string | string[]>];

const PRIVACY: Section[] = [
  ["Who we are", `${BUSINESS.name}, ${BUSINESS.addressLines.join(", ")}, decides how the details described here are used.`],
  [
    "What we collect",
    [
      "Enquiries, requirements and visits: your name, phone number, email address, what you are looking for and what you write to us.",
      "Properties you send in: your contact details, the property's details, its address and its photos. Location data hidden in photos is removed before they are sent.",
      "Accounts: your name, email address, phone number if you give it, a protected form of your password, and your favourites.",
      "Conversations: messages with Tara and our staff, and records of calls.",
      "Advertising links: which campaign brought you here, when you came through one of our ads.",
    ],
  ],
  ["Why we use it", "To answer you, arrange visits, match you with properties, review and publish the property you sent in, keep our records correct and prevent misuse. We contact you by phone, WhatsApp, SMS or email only when you have agreed to it."],
  ["Tara, our AI assistant", "Tara's answers are written by software. Your messages may be processed by the company that supplies the language model. Please do not send Tara identity numbers, bank details or passwords."],
  ["Who else sees it", "Companies that run parts of this service for us, such as hosting, file storage, messaging, calls and the AI assistant. When you want to go ahead with a property, we share what is needed with its owner or developer. We do not sell your details."],
  [
    "What is stored in your browser",
    "Favourites and properties to compare, if you use them without an account; the campaign that brought you here, until you close the browser; and one cookie that keeps you signed in, if you have an account. Property and contact pages can show a map from OpenStreetMap, and some pages a video from its host. Those companies then receive your internet address.",
  ],
  ["How long we keep it", "As long as we need it for the purpose you gave it for, and longer where the law requires records, for example of a sale. After that we delete it or remove your name from it."],
  ["Your rights", `You can ask what we hold about you, have it corrected or deleted, and withdraw your agreement at any time. Reply STOP to a message, or write to ${BUSINESS.email}. If our answer does not settle the matter, you can complain to the Data Protection Board of India.`],
  ["Changes", "When this policy changes, the date at the top changes with it."],
];

const TERMS: Section[] = [
  ["About this website", `This website is run by ${BUSINESS.name}, ${BUSINESS.addressLines.join(", ")}. By using it you accept these terms.`],
  ["Property information", "We take care with the details shown, but they come from owners and developers and can change. Prices, sizes, availability and approvals are not an offer or a promise. Check them with us, and have the documents examined, before you decide or pay. Photos marked “Illustrative photo” do not show the actual property."],
  ["The “Verified” mark", "It means our staff have looked at documents for that property. It is not legal advice or a guarantee of title."],
  ["Tara, our AI assistant", "Tara can make mistakes. Confirm anything important with a person from our team. Loan and instalment figures are estimates."],
  [
    "Properties you send us",
    [
      "You own the property or may act for the owner, and the details are true.",
      "You took the photos or may use them, and we may show them to market the property.",
      "We may edit, decline or remove a property. We review it before it appears.",
    ],
  ],
  ["Your account", "Keep your password to yourself and tell us if you think someone else has used your account. We may close accounts that are misused."],
  ["Fair use", "Do not copy the website in bulk, disturb it, send false enquiries or use other people's details without their agreement."],
  ["Our responsibility", "We are responsible as the law requires. Beyond that, we are not liable for decisions made only on the basis of this website."],
  ["Law", "Indian law applies, and the courts of Hyderabad, Telangana, are responsible."],
];

function Legal({ title, description, sections }: { title: string; description: string; sections: Section[] }) {
  return (
    <div className="mx-auto max-w-[800px] px-4 pt-10 sm:px-8 lg:pt-14">
      <SeoHead title={title} description={description} />
      <h1 className={h1}>{title}</h1>
      <p className="mt-4 text-[15px] text-muted">Last updated {UPDATED}</p>
      {sections.map(([heading, ...paragraphs]) => (
        <section key={heading} className="mt-10">
          <h2 className="font-display text-[28px] font-medium leading-8">{heading}</h2>
          {paragraphs.map((p, i) =>
            Array.isArray(p) ? (
              <ul key={i} className="mt-3 list-disc space-y-2 pl-5 text-[16px] leading-7">
                {p.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : (
              <p key={i} className="mt-3 text-[16px] leading-7 [overflow-wrap:anywhere]">
                {p}
              </p>
            )
          )}
        </section>
      ))}
      <p className="mt-12 border-t border-line pt-6 text-[16px] leading-7">
        Questions? Write to{" "}
        <a href={`mailto:${BUSINESS.email}`} className={`${textLink} [overflow-wrap:anywhere]`}>
          {BUSINESS.email}
        </a>{" "}
        or call{" "}
        <a href={`tel:${BUSINESS.phoneE164}`} className={`${textLink} whitespace-nowrap`}>
          {BUSINESS.phoneDisplay}
        </a>
        .
      </p>
    </div>
  );
}

export const PrivacyPolicyPage = () => <Legal title="Privacy policy" description="What The Hyderabad Properties does with your details, and your rights." sections={PRIVACY} />;
export const TermsPage = () => <Legal title="Terms and conditions" description="The terms for using The Hyderabad Properties website." sections={TERMS} />;
