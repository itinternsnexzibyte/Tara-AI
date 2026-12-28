import React from "react";
import { Link } from "react-router-dom";
import { builderUrl, projectCount, type Builder } from "@tara/shared";
import { cn } from "@tara/ui";

/** The builder's logo on the background it was drawn for, or its name when we have no logo. */
export function BuilderLogo({ builder, className, eager }: { builder: Builder; className?: string; eager?: boolean }) {
  const { name, logo } = builder;
  const [broken, setBroken] = React.useState(false);
  return (
    <span className={cn("flex items-center justify-center overflow-hidden px-6 py-5", logo?.dark && !broken ? "bg-night" : "bg-white", className)}>
      {logo && !broken ? (
        <img
          src={`/images/builders/${logo.file}.webp`}
          alt=""
          width={logo.width}
          height={logo.height}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          draggable={false}
          onError={() => setBroken(true)}
          className="h-full max-h-[76px] w-full max-w-[164px] object-contain transition-transform duration-500 ease-out group-hover:scale-[1.07]"
        />
      ) : (
        <span aria-hidden="true" className="text-balance text-center font-display text-[22px] font-medium leading-6 text-burgundy">
          {name}
        </span>
      )}
    </span>
  );
}

/** One builder on the homepage. `copy` marks the repeat that lets a row go round without a gap. */
export function BuilderTile({ builder, count, copy, className }: { builder: Builder; count: number; copy?: boolean; className?: string }) {
  return (
    <Link
      to={builderUrl(builder)}
      tabIndex={copy ? -1 : undefined}
      draggable={false}
      className={cn("tara-card-hover group flex flex-col border border-line bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus", className)}
    >
      <BuilderLogo builder={builder} className="h-[116px]" />
      <span className="flex flex-1 flex-col border-t border-line px-4 py-3">
        <span className="text-[15px] font-semibold leading-5 text-ink group-hover:text-burgundy">{builder.name}</span>
        <span className="mt-0.5 text-[13px] text-muted">{projectCount(count)}</span>
      </span>
    </Link>
  );
}
