import React from "react";
import { Link } from "react-router-dom";
import { formatPriceFrom, PROJECT_STATUS_LABELS } from "@tara/shared";
import { Badge, Card } from "@tara/ui";
import type { ProjectSummary } from "../lib/catalogue.js";
import { ProjectPicture, SampleNote } from "./ProjectPicture.js";

/** A project in a list. The whole card opens the project. */
export function ProjectCard({ project, eager }: { project: ProjectSummary; eager?: boolean }) {
  return (
    <Card padding="none" className="tara-card-hover group relative flex h-full flex-col overflow-hidden">
      <div className="relative aspect-[16/10] overflow-hidden">
        <ProjectPicture name={project.name} image={project.images[0]} theme={project.heroTheme} eager={eager} />
        <SampleNote project={project} />
      </div>
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-start justify-between gap-2">
            <h2 className="text-[17px] font-bold text-ink">
              <Link to={`/projects/${project.slug}`} className="after:absolute after:inset-0 group-hover:text-burgundy focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-inset focus-visible:after:ring-focus">
                {project.name}
              </Link>
            </h2>
            <Badge tone="teal">{project.propertyType}</Badge>
          </div>
          <p className="mt-0.5 text-[14px] text-muted">{[project.developer, project.location.name].filter(Boolean).join(", ")}</p>
          <p className="mt-1 text-[13px] text-muted">{[project.configurations, PROJECT_STATUS_LABELS[project.status]].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-[16px] font-bold text-ink">{formatPriceFrom(project.minPricePaise, true)}</span>
          <span aria-hidden="true" className="text-[14px] font-bold text-burgundy">
            Details
          </span>
        </div>
      </div>
    </Card>
  );
}
