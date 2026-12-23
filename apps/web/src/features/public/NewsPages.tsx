import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { articleLd, PAGE_SEO } from "@tara/shared";
import { cn, ErrorState, Skeleton } from "@tara/ui";
import { Breadcrumb } from "../../components/Breadcrumb.js";
import { h1, lineButton, mainButton, ring, wrap } from "../../components/Page.js";
import { SeoHead, siteOrigin } from "../../components/SeoHead.js";
import { apiFetch, ApiClientError, mediaUrl } from "../../lib/api.js";
import { photoSet } from "../../lib/photos.js";
import { NotFoundPage } from "./NotFoundPage.js";

interface Article {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImageUrl: string | null;
  category: string;
  publishedAt: string;
}
const KIND: Record<string, string> = { NEWS: "News", MARKET_INSIGHT: "Market insight", GUIDE: "Guide" };
const day = (iso: string) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const Byline = ({ a, className }: { a: Article; className?: string }) => (
  <p className={cn("text-[14px] text-muted", className)}>
    {KIND[a.category] ?? "News"}, <time dateTime={a.publishedAt}>{day(a.publishedAt)}</time>
  </p>
);

function Teaser({ a, lead }: { a: Article; lead?: boolean }) {
  return (
    <article className={cn("group", lead && "grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-12")}>
      {a.coverImageUrl && (
        <Link to={`/news/${a.slug}`} tabIndex={-1} aria-hidden="true" className={cn("block overflow-hidden bg-beige", lead ? "aspect-[3/2] lg:col-span-7" : "aspect-[4/3]")}>
          <img src={mediaUrl(a.coverImageUrl)} srcSet={photoSet(a.coverImageUrl)?.main} sizes={lead ? "(min-width: 1024px) 58vw, 100vw" : "(min-width: 1024px) 33vw, 100vw"} alt="" loading={lead ? "eager" : "lazy"} className="h-full w-full object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.03]" />
        </Link>
      )}
      <div className={cn(lead ? (a.coverImageUrl ? "lg:col-span-5" : "lg:col-span-8") : "mt-4")}>
        <Byline a={a} />
        <h2 className={cn("mt-2 text-balance font-display font-medium", lead ? "text-[36px] leading-[40px] sm:text-[46px] sm:leading-[50px]" : "text-[26px] leading-8")}>
          <Link to={`/news/${a.slug}`} className={cn("transition-colors hover:text-burgundy", ring)}>
            {a.title}
          </Link>
        </h2>
        <p className={cn("mt-3 text-muted", lead ? "text-[17px] leading-7" : "text-[15px] leading-6")}>{a.excerpt}</p>
      </div>
    </article>
  );
}

export function NewsPage() {
  const [params] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["articles", page],
    queryFn: () => apiFetch<{ items: Article[]; page: number; totalPages: number }>(`/api/articles?page=${page}`),
  });
  const [first, ...rest] = data?.items ?? [];
  return (
    <div className={cn(wrap, "pt-10 lg:pt-14")}>
      <SeoHead {...PAGE_SEO["/news"]} path="/news" />
      <h1 className={h1}>News and market insights</h1>
      {isLoading ? (
        <Skeleton className="mt-12 aspect-[21/9] w-full" />
      ) : error ? (
        <div className="mt-12">
          <ErrorState message="The articles could not be loaded." onRetry={() => void refetch()} />
        </div>
      ) : !first ? (
        <div className="mt-12 max-w-2xl border-t border-line pt-10">
          <h2 className="font-display text-[32px] font-medium leading-9">{page > 1 ? "There is nothing on this page" : "Our first articles are on their way"}</h2>
          <p className="mt-3 text-[17px] leading-7 text-muted">Until then, our answers to common questions may help, or ask an advisor about the area you have in mind.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/faqs" className={mainButton}>Read common questions</Link>
            <Link to="/contact" className={lineButton}>Ask an advisor</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="mt-12">
            <Teaser a={first} lead />
          </div>
          {rest.length > 0 && (
            <div className="mt-16 grid gap-x-8 gap-y-14 border-t border-line pt-12 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((a) => (
                <Teaser key={a.id} a={a} />
              ))}
            </div>
          )}
          {data!.totalPages > 1 && (
            <nav aria-label="Pages" className="mt-14 flex items-center gap-6 text-[15px]">
              {page > 1 && <Link to={`/news?page=${page - 1}`} className={lineButton}>Newer</Link>}
              Page {page} of {data!.totalPages}
              {page < data!.totalPages && <Link to={`/news?page=${page + 1}`} className={lineButton}>Older</Link>}
            </nav>
          )}
        </>
      )}
    </div>
  );
}

/** Staff write plain text: an empty line starts a paragraph and "## " a heading. Nothing is read as HTML. */
function Body({ text }: { text: string }) {
  return (
    <div className="mt-10 text-[18px] leading-8">
      {text.split(/\r?\n(?:\s*\r?\n)+|(?<=^#{2,3} .*)\r?\n/m).map((part, i) =>
        /^#{2,3} /.test(part) ? (
          <h2 key={i} className="mb-3 mt-10 font-display text-[32px] font-medium leading-9">
            {part.replace(/^#+ /, "")}
          </h2>
        ) : (
          <p key={i} className="mb-6 whitespace-pre-line [overflow-wrap:anywhere]">
            {part}
          </p>
        )
      )}
    </div>
  );
}

export function ArticlePage() {
  const { slug } = useParams();
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["article", slug],
    queryFn: () => apiFetch<{ article: Article & { body: string } }>(`/api/articles/${encodeURIComponent(slug!)}`),
    retry: (count, err) => !(err instanceof ApiClientError && err.status === 404) && count < 2,
  });
  if (isLoading) return <div className={cn(wrap, "pt-14")}><Skeleton className="h-[60vh]" /></div>;
  if (error instanceof ApiClientError && error.status === 404) return <NotFoundPage />;
  if (error || !data) return <div className={cn(wrap, "pt-14")}><ErrorState message="This article could not be loaded." onRetry={() => void refetch()} /></div>;
  const a = data.article;
  return (
    <article className="mx-auto max-w-[760px] px-4 pt-8 sm:px-8 lg:pt-12">
      <SeoHead title={a.title} description={a.excerpt} path={`/news/${a.slug}`} image={a.coverImageUrl ?? undefined} jsonLd={articleLd(siteOrigin(), a)} />
      <Breadcrumb trail={[{ to: "/", label: "Home" }, { to: "/news", label: "News" }, { label: a.title }]} />
      <h1 className={cn(h1, "mt-6 sm:text-[54px] sm:leading-[58px]")}>{a.title}</h1>
      <Byline a={a} className="mt-5" />
      <p className="mt-6 text-[20px] leading-8 text-muted">{a.excerpt}</p>
      {a.coverImageUrl && <img src={mediaUrl(a.coverImageUrl)} srcSet={photoSet(a.coverImageUrl)?.main} sizes="(min-width: 1024px) 896px, 100vw" alt="" className="mt-10 aspect-[3/2] w-full object-cover" />}
      <Body text={a.body} />
      <p className="mt-12 border-t border-line pt-6">
        <Link to="/news" className={cn("inline-flex min-h-11 items-center font-semibold text-burgundy", ring)}>
          All articles
        </Link>
      </p>
    </article>
  );
}
