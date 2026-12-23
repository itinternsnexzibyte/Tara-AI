import React from "react";
import { Link } from "react-router-dom";

/** The last step is the current page, so it is not a link. */
export function Breadcrumb({ trail }: { trail: Array<{ to?: string; label: string }> }) {
  return (
    <nav aria-label="Breadcrumb">
      <ol className="flex flex-wrap text-[14px] text-muted">
        {trail.map((step, i) => (
          <li key={step.label} className="flex items-center">
            {i > 0 && <span aria-hidden="true" className="px-2">/</span>}
            {step.to ? (
              <Link to={step.to} className="inline-flex min-h-8 items-center hover:text-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">{step.label}</Link>
            ) : (
              <span aria-current="page">{step.label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
