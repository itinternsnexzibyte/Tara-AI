import React from "react";
import { PROJECT_STATUSES, PROPERTY_TYPES, UNIT_STATUSES } from "@tara/shared";
import { Dialog, Input, Select, Textarea } from "@tara/ui";
import { FormButtons, formValues, label, Notice, useAction } from "../../components/CrmKit.js";

export interface Project {
  id: string;
  slug: string;
  name: string;
  location: { name: string; city: string };
  address: string;
  propertyType: string;
  status: string;
  rawApprovals: string;
  approvalVerified: boolean;
  approvalVerifiedAt: string | null;
  developer: string | null;
  mapUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  totalAreaText: string | null;
  description: string;
  highlights: string[];
  amenities: string[];
  connectivity: string[];
  images: string[];
  videos: string[];
  floorPlans: string[];
  approvedDocs: string[];
  brochureUrl: string | null;
  minPricePaise: number;
  maxPricePaise: number;
  minAreaSqft: number;
  maxAreaSqft: number;
  configurations: string;
  heroTheme: string;
}
export interface Unit {
  id: string;
  number: string;
  config: string;
  floor: number | null;
  areaSqft: number;
  pricePaise: number;
  facing: string | null;
  notes: string | null;
  status: string;
  version: number;
}
const LAKH = 1e7; // paise in one lakh rupees
const lines = (v?: string) => (v ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
const paise = (v?: string) => Math.round(Number(v ?? 0) * LAKH);

export function ProjectDialog({ project: p, onClose }: { project?: Project; onClose: (createdId?: string) => void }) {
  const { run, pending, notice, fields } = useAction();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const name = v.name!;
    const body = {
      name,
      locationName: v.locationName,
      city: v.city,
      address: v.address,
      propertyType: v.propertyType,
      status: v.status,
      approvals: v.approvals ?? "",
      description: v.description,
      developer: v.developer ?? "",
      totalAreaText: v.totalAreaText ?? "",
      mapUrl: v.mapUrl ?? "",
      configurations: v.configurations ?? "",
      heroTheme: v.heroTheme,
      highlights: lines(v.highlights),
      amenities: lines(v.amenities),
      connectivity: lines(v.connectivity),
      videos: lines(v.videos),
      minPricePaise: paise(v.minPrice),
      maxPricePaise: paise(v.maxPrice ?? v.minPrice),
      minAreaSqft: Number(v.minAreaSqft ?? 0),
      maxAreaSqft: Number(v.maxAreaSqft ?? v.minAreaSqft ?? 0),
      ...(v.latitude ? { latitude: Number(v.latitude) } : {}),
      ...(v.longitude ? { longitude: Number(v.longitude) } : {}),
    };
    if (p) run({ method: "PATCH", path: `/api/projects/${p.id}`, body, then: () => onClose() });
    else {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      run({ method: "POST", path: "/api/projects", body: { ...body, slug }, then: (r: { project: Project }) => onClose(r.project.id) });
    }
  }
  return (
    <Dialog open onClose={() => onClose()} title={p ? `Edit ${p.name}` : "Add project"} maxWidthClass="max-w-3xl">
      <form className="space-y-4" onSubmit={submit}>
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="Name" name="name" required minLength={2} defaultValue={p?.name} error={fields.name ?? fields.slug} />
          <Input label="Developer" name="developer" defaultValue={p?.developer ?? ""} />
          <Input label="Location" name="locationName" required defaultValue={p?.location.name} error={fields.locationName} />
          <Input label="City" name="city" required defaultValue={p?.location.city ?? "Hyderabad"} />
          <Select label="Property type" name="propertyType" defaultValue={p?.propertyType}>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          <Select label="Status" name="status" defaultValue={p?.status ?? "ONGOING"}>
            {PROJECT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
          <Input label="Lowest price (₹ lakh)" name="minPrice" type="number" step="any" min={0} placeholder="Blank for price on request" defaultValue={p?.minPricePaise ? p.minPricePaise / LAKH : ""} error={fields.minPricePaise} />
          <Input label="Highest price (₹ lakh)" name="maxPrice" type="number" step="any" min={0} placeholder="Blank for price on request" defaultValue={p?.maxPricePaise ? p.maxPricePaise / LAKH : ""} error={fields.maxPricePaise} />
          <Input label="Smallest area (sq ft)" name="minAreaSqft" type="number" min={0} defaultValue={p?.minAreaSqft || ""} />
          <Input label="Largest area (sq ft)" name="maxAreaSqft" type="number" min={0} defaultValue={p?.maxAreaSqft || ""} />
          <Input label="Configurations" name="configurations" placeholder="2 & 3 BHK" defaultValue={p?.configurations} />
          <Input label="Total project area" name="totalAreaText" placeholder="5 acres" defaultValue={p?.totalAreaText ?? ""} />
          <Input label="Map link" name="mapUrl" type="url" defaultValue={p?.mapUrl ?? ""} />
          <Select label="Picture style, when there is no photo" name="heroTheme" defaultValue={p?.heroTheme}>
            {["lakeview", "greenfield", "courtyard", "orchard", "sunrise", "cedar"].map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          <Input label="Latitude" name="latitude" type="number" step="any" min={-90} max={90} defaultValue={p?.latitude ?? ""} />
          <Input label="Longitude" name="longitude" type="number" step="any" min={-180} max={180} defaultValue={p?.longitude ?? ""} />
        </div>
        <Input label="Address" name="address" required minLength={4} defaultValue={p?.address} error={fields.address} />
        <Textarea label="Description" name="description" required minLength={10} defaultValue={p?.description} error={fields.description} />
        <Input
          label="Approvals"
          name="approvals"
          defaultValue={p?.rawApprovals}
          hint="Write the exact approval numbers. They stay hidden until someone marks them verified; changing them removes the verification."
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Textarea label="Highlights (one per line)" name="highlights" defaultValue={p?.highlights.join("\n")} />
          <Textarea label="Amenities (one per line)" name="amenities" defaultValue={p?.amenities.join("\n")} />
          <Textarea label="Connectivity (one per line)" name="connectivity" defaultValue={p?.connectivity.join("\n")} />
          <Textarea label="Video links (one per line)" name="videos" defaultValue={p?.videos.join("\n")} />
        </div>
        <FormButtons onCancel={() => onClose()} pending={pending} submit={p ? "Save" : "Add project"} />
      </form>
    </Dialog>
  );
}

export function UnitDialog({ projectId, unit: u, onClose }: { projectId: string; unit?: Unit; onClose: () => void }) {
  const { run, pending, notice, fields } = useAction();
  function submit(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const body = { config: v.config, areaSqft: Number(v.areaSqft), pricePaise: paise(v.price), status: v.status, notes: v.notes ?? "" };
    if (u) {
      run({
        method: "PATCH",
        path: `/api/units/${u.id}`,
        body: { ...body, floor: v.floor ? Number(v.floor) : null, facing: v.facing ?? null, expectedVersion: u.version },
        then: onClose,
      });
    } else {
      run({ method: "POST", path: "/api/units", body: { ...body, projectId, number: v.number, facing: v.facing, ...(v.floor ? { floor: Number(v.floor) } : {}) }, then: onClose });
    }
  }
  return (
    <Dialog open onClose={onClose} title={u ? `Edit unit ${u.number}` : "Add unit"}>
      <form className="space-y-4" onSubmit={submit}>
        <Notice value={notice} />
        <div className="grid gap-4 sm:grid-cols-2">
          {!u && <Input label="Unit number" name="number" required error={fields.number} />}
          <Input label="Type" name="config" required placeholder="3 BHK" defaultValue={u?.config} error={fields.config} />
          <Input label="Area (sq ft)" name="areaSqft" type="number" min={1} required defaultValue={u?.areaSqft} />
          <Input label="Price (₹ lakh)" name="price" type="number" step="any" min={0.01} required defaultValue={u && u.pricePaise / LAKH} />
          <Input label="Floor" name="floor" type="number" min={0} max={100} defaultValue={u?.floor ?? ""} />
          <Input label="Facing" name="facing" placeholder="East" defaultValue={u?.facing ?? ""} />
          <Select label="Status" name="status" defaultValue={u?.status ?? "AVAILABLE"}>
            {UNIT_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </Select>
        </div>
        <Textarea label="Internal notes" name="notes" maxLength={500} defaultValue={u?.notes ?? ""} />
        <FormButtons onCancel={onClose} pending={pending} submit={u ? "Save" : "Add unit"} />
      </form>
    </Dialog>
  );
}
