import React, { useState } from "react";
import { LayoutGrid, Pause, Play, Rows3 } from "lucide-react";
import { groupByBuilder } from "@tara/shared";
import { ErrorState, Skeleton } from "@tara/ui";
import { BuilderTile } from "../../components/BuilderTile.js";
import { LogoRow } from "../../components/LogoRow.js";
import { Reveal } from "../../components/Reveal.js";
import { useCalm } from "../../lib/calm.js";
import { useCatalogue } from "../../lib/catalogue.js";

/** Fewer logos than this would leave a gap in a moving row on a wide screen. */
const ROW_MIN = 12;
const control = "inline-flex min-h-11 items-center gap-2 text-[15px] font-semibold text-burgundy hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-ivory";

/** The builders whose projects we show, as moving rows of logos. Each leads to that builder's projects. */
export function BuilderWall() {
  const { data, isLoading, error, refetch } = useCatalogue();
  const wantsCalm = useCalm();
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [all, setAll] = useState(false);
  const playing = chosen ?? !wantsCalm;
  const items = groupByBuilder(data?.items ?? []).map(({ builder, projects }) => ({ builder, count: projects.length }));
  if (!isLoading && !error && !items.length) return null;

  const rows = Math.min(3, Math.floor(items.length / ROW_MIN));
  const moving = rows > 0 && !all;
  return (
    <section className="overflow-hidden pt-24 lg:pt-36" aria-labelledby="builders">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-8">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <h2 id="builders" tabIndex={-1} className="scroll-mt-28 text-balance font-display text-[38px] font-medium leading-[42px] tracking-[-0.015em] focus:outline-none sm:text-[52px] sm:leading-[54px] lg:col-span-7">
            The Names Behind the Skyline.
          </h2>
          <p className="max-w-md text-[17px] leading-7 text-muted lg:col-span-4 lg:col-start-9">Choose a builder to see every project of theirs that we can show you.</p>
        </div>
        {rows > 0 && (
          <div className="mt-6 flex flex-wrap gap-x-8 gap-y-1">
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={control}>
              {all ? <Rows3 className="h-4 w-4" aria-hidden="true" /> : <LayoutGrid className="h-4 w-4" aria-hidden="true" />}
              {all ? "Show moving logos" : `See all ${items.length} builders`}
            </button>
            {moving && (
              <button type="button" onClick={() => setChosen(!playing)} className={control}>
                {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                {playing ? "Pause the logos" : "Play the logos"}
              </button>
            )}
          </div>
        )}
      </div>
      {isLoading ? (
        <div className="mx-auto mt-8 grid max-w-[1440px] grid-cols-2 gap-4 px-4 sm:grid-cols-3 sm:px-8 lg:grid-cols-6" aria-label="Loading builders">
          {Array.from({ length: 12 }, (_, i) => (
            <Skeleton key={i} className="h-[180px] w-full" />
          ))}
        </div>
      ) : error ? (
        <div className="mx-auto mt-8 max-w-[1440px] px-4 sm:px-8">
          <ErrorState message="Could not load the builders." onRetry={() => refetch()} />
        </div>
      ) : moving ? (
        <Reveal className="mt-6 grid gap-1">
          {Array.from({ length: rows }, (_, r) => (
            <LogoRow key={r} items={items.filter((_, i) => i % rows === r)} playing={playing} reverse={r % 2 === 1} />
          ))}
        </Reveal>
      ) : (
        <ul className="mx-auto mt-8 grid max-w-[1440px] grid-cols-2 gap-3 px-4 sm:grid-cols-3 sm:gap-4 sm:px-8 lg:grid-cols-6">
          {items.map(({ builder, count }, i) => (
            <li key={builder.slug} className="tara-fade-up flex" style={{ animationDelay: `${Math.min(i, 24) * 25}ms` }}>
              <BuilderTile builder={builder} count={count} className="w-full" />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
