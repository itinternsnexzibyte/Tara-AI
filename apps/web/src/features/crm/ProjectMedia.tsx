import React, { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Card, Input, Select } from "@tara/ui";
import { errorText, Notice, useAction } from "../../components/CrmKit.js";
import { fileToBase64, mediaUrl } from "../../lib/api.js";
import { photoSet, shrinkPhoto } from "../../lib/photos.js";
import type { Project } from "./PropertyDialogs.js";

/** Photos, floor plans and the brochure of one project. */
export function ProjectMedia({ project, manage }: { project: Project; manage: boolean }) {
  const [folder, setFolder] = useState("projects");
  const [file, setFile] = useState<File | null>(null);
  const { run, pending, notice, setNotice } = useAction();

  async function upload(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!file) return;
    try {
      const photo = file.type === "application/pdf" ? { mimeType: file.type, base64Data: await fileToBase64(file) } : await shrinkPhoto(file);
      run({
        method: "POST",
        path: `/api/projects/${project.id}/media`,
        body: { folder, ...photo },
        done: "File uploaded.",
        then: () => {
          form.reset();
          setFile(null);
        },
      });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    }
  }
  const remove = (key: "images" | "floorPlans", url: string) =>
    window.confirm("Remove this file from the project?") &&
    run({ method: "PATCH", path: `/api/projects/${project.id}`, body: { [key]: project[key].filter((u) => u !== url) }, done: "File removed from the project." });

  return (
    <Card className="space-y-4">
      <h2 className="text-[18px] font-bold text-ink">Photos, floor plans and brochure</h2>
      <Notice value={notice} />
      {(["images", "floorPlans"] as const).map((key) => (
        <section key={key}>
          <h3 className="mb-2 text-[14px] font-bold">{key === "images" ? "Photos" : "Floor plans"}</h3>
          {project[key].length === 0 ? (
            <p className="text-[14px] text-muted">None uploaded.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {project[key].map((url, i) => (
                <li key={url} className="relative overflow-hidden rounded-card border border-line">
                  {url.endsWith(".pdf") ? (
                    <a href={mediaUrl(url)} target="_blank" rel="noreferrer" className="flex h-28 items-center justify-center text-[14px] underline">
                      Open PDF
                    </a>
                  ) : (
                    <img src={mediaUrl(url)} srcSet={photoSet(url)?.main} sizes="200px" alt={`${project.name}, ${key === "images" ? "photo" : "floor plan"} ${i + 1}`} loading="lazy" className="h-28 w-full object-cover" />
                  )}
                  {manage && (
                    <button type="button" aria-label="Remove file" onClick={() => remove(key, url)} className="absolute right-1 top-1 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-danger">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      ))}
      <p className="text-[14px]">
        <strong>Brochure:</strong>{" "}
        {project.brochureUrl ? (
          <a href={mediaUrl(project.brochureUrl)} target="_blank" rel="noreferrer" className="font-medium text-burgundy underline">
            Open
          </a>
        ) : (
          "none uploaded"
        )}
      </p>
      {manage && (
        <form onSubmit={(e) => void upload(e)} className="grid items-end gap-3 sm:grid-cols-3">
          <Select label="Add" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <option value="projects">Photo</option>
            <option value="floorPlans">Floor plan</option>
            <option value="brochures">Brochure (PDF)</option>
          </Select>
          <Input
            label="File (images up to 5 MB, PDF up to 10 MB)"
            type="file"
            required
            className="py-2"
            accept={folder === "projects" ? "image/jpeg,image/png,image/webp" : folder === "brochures" ? "application/pdf" : "image/jpeg,image/png,image/webp,application/pdf"}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
          />
          <Button type="submit" loading={pending} disabled={!file}>
            Upload
          </Button>
        </form>
      )}
    </Card>
  );
}
