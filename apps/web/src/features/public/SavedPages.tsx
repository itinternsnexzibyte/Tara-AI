import React from "react";
import { Link } from "react-router-dom";
import { MAX_COMPARE } from "@tara/shared";
import { ErrorState, Skeleton } from "@tara/ui";
import { ListingCard, ListingPhoto } from "../../components/ListingCard.js";
import { SeoHead } from "../../components/SeoHead.js";
import { useAuth } from "../../context/AuthContext.js";
import { useSaved } from "../../context/SavedContext.js";
import { areaText, label, listingUrl, priceText, useListings, wholePrice, type Listing } from "../../lib/listings.js";

const h1 = "font-display text-[42px] font-medium leading-[46px] tracking-[-0.015em] sm:text-[56px] sm:leading-[60px]";
const button = "inline-flex h-[52px] items-center bg-burgundy px-6 text-[15px] font-semibold text-white hover:bg-burgundy-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2";

/** The chosen listings in the order they were chosen. Sold or withdrawn ones simply do not come back. */
function useChosen(ids: string[]) {
  const query = useListings(`ids=${ids.join(",")}&limit=60`, ids.length > 0);
  const items = ids.flatMap((id) => query.data?.items.find((l) => l.id === id) ?? []);
  // While a new list loads, the previous answer is still on screen and says nothing about what is missing
  const missing = query.data && !query.isPlaceholderData ? ids.filter((id) => !items.some((l) => l.id === id)) : [];
  return { ...query, items, missing };
}

export function FavouritesPage() {
  const { user, loading } = useAuth();
  const { favourites, unavailable, toggleFavourite } = useSaved();
  const { items, missing, isLoading, error, refetch } = useChosen(favourites);
  const gone = unavailable + missing.length;
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8 lg:pt-14">
      <SeoHead title="Your favourites" description="The properties you have saved." />
      <h1 className={h1}>Your favourites</h1>
      {!user && !loading && favourites.length > 0 && (
        <p className="mt-4 max-w-xl text-[16px] leading-7 text-muted">
          These are saved in this browser only.{" "}
          <Link to="/login" state={{ from: "/favourites" }} className="font-semibold text-burgundy underline underline-offset-4">
            Log in
          </Link>{" "}
          or{" "}
          <Link to="/signup" state={{ from: "/favourites" }} className="font-semibold text-burgundy underline underline-offset-4">
            register
          </Link>{" "}
          to keep them on all your devices.
        </p>
      )}
      {gone > 0 && (
        <p role="status" className="mt-6 flex flex-wrap items-center gap-x-4 border-y border-line py-3 text-[15px]">
          {gone === 1 ? "1 property you saved is no longer listed." : `${gone} properties you saved are no longer listed.`}
          {missing.length > 0 && !user && missing.length === 1 && (
            <button type="button" onClick={() => toggleFavourite(missing[0]!)} className="min-h-11 font-semibold text-burgundy">
              Remove it
            </button>
          )}
        </p>
      )}
      {isLoading ? (
        <Skeleton className="mt-10 h-[360px] w-full" />
      ) : error ? (
        <div className="mt-10">
          <ErrorState message="Could not load your favourites." onRetry={() => refetch()} />
        </div>
      ) : items.length ? (
        <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((l) => (
            <ListingCard key={l.id} listing={l} />
          ))}
        </div>
      ) : (
        <div className="mt-6">
          <p className="max-w-md text-[17px] leading-7 text-muted">Press the heart on a property to keep it here while you decide.</p>
          <Link to="/properties" className={`${button} mt-8`}>
            Browse properties
          </Link>
        </div>
      )}
    </div>
  );
}

const ROWS: Array<[string, (l: Listing) => React.ReactNode]> = [
  ["Price", (l) => (
    <>
      <span className="font-semibold">{priceText(l)}</span>
      {wholePrice(l) && <span className="block text-[14px] text-muted">{wholePrice(l)}</span>}
    </>
  )],
  ["Location", (l) => l.location?.name],
  ["Property type", (l) => label(l.propertyType)],
  ["Area", (l) => areaText(l)],
  ["Bedrooms", (l) => l.bedrooms],
  ["Bathrooms", (l) => l.bathrooms],
  ["Status", (l) => l.possession && label(l.possession)],
  ["Furnishing", (l) => l.furnishing && label(l.furnishing)],
  ["Facing", (l) => l.facing && label(l.facing)],
  ["Amenities", (l) => l.amenities.join(", ")],
  ["Verified", (l) => l.verified && "Yes"],
  ["Reference", (l) => l.referenceId],
];

export function ComparePage() {
  const { compare, toggleCompare, clearCompare } = useSaved();
  const { items, missing, isLoading, error, refetch } = useChosen(compare);
  // A row nobody can fill says nothing
  const rows = ROWS.filter(([, value]) => items.some((l) => value(l)));
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8 lg:pt-14">
      <SeoHead title="Compare properties" description="See the properties you have chosen side by side." />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className={h1}>Compare properties</h1>
        {compare.length > 0 && (
          <button type="button" onClick={clearCompare} className="h-11 text-[15px] font-semibold text-burgundy hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
            Clear all
          </button>
        )}
      </div>
      {missing.length > 0 && (
        <p role="status" className="mt-6 flex flex-wrap items-center gap-x-4 border-y border-line py-3 text-[15px]">
          {missing.length === 1 ? "1 property you chose is" : `${missing.length} properties you chose are`} no longer listed.
        </p>
      )}
      {isLoading ? (
        <Skeleton className="mt-10 h-[480px] w-full" />
      ) : error ? (
        <div className="mt-10">
          <ErrorState message="Could not load the comparison." onRetry={() => refetch()} />
        </div>
      ) : items.length ? (
        <>
          <div tabIndex={0} role="region" aria-label="Comparison table" className="relative -mx-4 mt-10 overflow-x-auto px-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus sm:mx-0 sm:px-0">
            <table className="w-full min-w-[calc(80px+var(--n)*130px)] table-fixed border-collapse text-left text-[15px] sm:min-w-[calc(160px+var(--n)*210px)] sm:text-[16px]" style={{ "--n": items.length } as React.CSSProperties}>
              <thead>
                <tr>
                  <td className="w-[80px] sm:w-[160px]" />
                  {items.map((l) => (
                    <th key={l.id} scope="col" className="pb-6 pl-3 align-top sm:pl-5 font-normal">
                      <ListingPhoto src={l.images[0]} alt="" sizes="(min-width: 1024px) 25vw, 50vw" className="aspect-[4/3] w-full" />
                      <Link to={listingUrl(l)} className="mt-4 block font-display text-[20px] font-medium leading-6 sm:text-[24px] sm:leading-7 hover:text-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                        {l.title}
                      </Link>
                      <button type="button" aria-label={`Remove ${l.title}`} onClick={() => toggleCompare(l.id)} className="mt-1 h-11 text-[14px] text-muted underline underline-offset-4 hover:text-burgundy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus">
                        Remove
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map(([name, value]) => (
                  <tr key={name} className="border-t border-line">
                    <th scope="row" className="py-4 align-top text-[13px] sm:text-[14px] font-normal leading-6 text-muted">
                      {name}
                    </th>
                    {items.map((l) => (
                      <td key={l.id} className="py-4 pl-3 align-top leading-6 sm:pl-5 tabular-nums">
                        {value(l) || (name === "Verified" ? "No" : <span className="text-muted"><span aria-hidden="true">–</span><span className="sr-only">Not given</span></span>)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {items.length < MAX_COMPARE && (
            <Link to="/properties" className="mt-8 inline-flex min-h-11 items-center text-[15px] font-semibold text-burgundy underline underline-offset-4">
              Add another property
            </Link>
          )}
        </>
      ) : (
        <div className="mt-6">
          <p className="max-w-md text-[17px] leading-7 text-muted">Press Compare on up to {MAX_COMPARE} properties to see their prices and details side by side.</p>
          <Link to="/properties" className={`${button} mt-8`}>
            Browse properties
          </Link>
        </div>
      )}
    </div>
  );
}
