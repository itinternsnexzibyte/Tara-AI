import React from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { breadcrumbLd, builderSeo, builderUrl, groupByBuilder, projectCount } from "@tara/shared";
import { Card, ErrorState, Skeleton } from "@tara/ui";
import { BuilderLogo } from "../../components/BuilderTile.js";
import { ProjectCard } from "../../components/ProjectCard.js";
import { SeoHead, siteOrigin } from "../../components/SeoHead.js";
import { useCatalogue } from "../../lib/catalogue.js";
import { NotFoundPage } from "./NotFoundPage.js";

const wrap = "mx-auto max-w-[1280px] px-4 sm:px-6 lg:px-8";

/** Every project by one builder. */
export function BuilderPage() {
  const { slug } = useParams();
  const { data, isLoading, error, refetch } = useCatalogue();

  if (isLoading) {
    return (
      <div className={`${wrap} space-y-8 py-10`} aria-label="Loading projects">
        <Skeleton className="h-[150px] w-full" />
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-[340px] w-full" />
          ))}
        </div>
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className={`${wrap} py-12`}>
        <ErrorState title="This builder's projects could not be loaded" message="Check your connection and try again." onRetry={() => refetch()} />
      </div>
    );
  }
  const group = groupByBuilder(data.items).find((g) => g.builder.slug === slug);
  if (!group) return <NotFoundPage />;
  const { builder, projects } = group;
  const path = builderUrl(builder);
  const areas = [...new Set(projects.map((p) => p.location.name))];

  return (
    <>
      <SeoHead {...builderSeo(builder, projects)} path={path} jsonLd={[breadcrumbLd(siteOrigin(), [["Home", "/"], [builder.name, path]])]} />
      <section className="bg-burgundy text-white" aria-labelledby="builder">
        <div className={`${wrap} py-10 lg:py-14`}>
          <Link to="/#builders" className="inline-flex min-h-11 items-center gap-2 text-[14px] font-semibold text-beige hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> All builders
          </Link>
          <div className="mt-4 flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-10">
            {builder.logo && (
              <Card padding="none" className="tara-fade-up shrink-0 self-start overflow-hidden">
                <BuilderLogo builder={builder} eager className="h-[140px] w-[232px]" />
              </Card>
            )}
            <div className="tara-fade-up tara-delay-1">
              <h1 id="builder" className="text-balance font-display text-[38px] font-medium leading-[42px] tracking-[-0.015em] sm:text-[52px] sm:leading-[54px]">
                {builder.name}
              </h1>
              <p className="mt-3 text-[17px] leading-7 text-beige">
                {projectCount(projects.length)} in {areas.join(", ")}
              </p>
            </div>
          </div>
        </div>
      </section>
      <ul className={`${wrap} grid gap-6 pt-12 sm:grid-cols-2 lg:grid-cols-3`}>
        {projects.map((project, i) => (
          <li key={project.id} className="tara-fade-up" style={{ animationDelay: `${Math.min(i, 9) * 60}ms` }}>
            <ProjectCard project={project} eager={i === 0} />
          </li>
        ))}
      </ul>
    </>
  );
}
