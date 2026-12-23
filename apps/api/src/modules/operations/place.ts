/** What a visit is to: an individual property, a project, or nothing agreed yet. */
export const PLACE = {
  project: { select: { id: true, name: true, slug: true } },
  listing: { select: { id: true, title: true, slug: true, referenceId: true } },
} as const;

export const placeName = (v: { project: { name: string } | null; listing: { title: string } | null }) =>
  v.listing?.title ?? v.project?.name ?? "Place to be agreed";
