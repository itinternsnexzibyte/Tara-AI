import React, { useState } from "react";
import { Copy } from "lucide-react";
import { Badge, Button, Card, Dialog, EmptyState, Input, Select, Textarea } from "@tara/ui";
import { errorText, FormButtons, formValues, label, Notice, QueryView, useAction, useApi } from "../../components/CrmKit.js";
import { ProjectSelect, useProjects } from "../../components/pickers.js";
import { fileToBase64, mediaUrl } from "../../lib/api.js";

interface CampaignOption {
  id: string;
  name: string;
  utmCampaign: string | null;
}

export function TrackedLinkCard({ campaigns }: { campaigns: CampaignOption[] }) {
  const projects = useProjects();
  const [slug, setSlug] = useState("");
  const [source, setSource] = useState("meta_ads");
  const [tag, setTag] = useState("");
  const [copied, setCopied] = useState(false);
  const path = slug || projects[0]?.slug;
  const url = `${window.location.origin}/projects/${path}?${new URLSearchParams({ utm_source: source, ...(tag ? { utm_campaign: tag } : {}) })}`;
  return (
    <Card className="space-y-4">
      <h2 className="text-[18px] font-bold text-[#0A302C]">Tracked link</h2>
      <Select label="Project" value={path ?? ""} onChange={(e) => setSlug(e.target.value)}>
        {projects.map((p) => (
          <option key={p.id} value={p.slug}>
            {p.name}
          </option>
        ))}
      </Select>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label="Channel" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="meta_ads">Meta ads</option>
          <option value="google_ads">Google ads</option>
          <option value="whatsapp">WhatsApp</option>
          <option value="organic_social">Social post</option>
          <option value="qr_code">QR code</option>
        </Select>
        <Select label="Campaign" value={tag} onChange={(e) => setTag(e.target.value)}>
          <option value="">No campaign</option>
          {campaigns
            .filter((c) => c.utmCampaign)
            .map((c) => (
              <option key={c.id} value={c.utmCampaign!}>
                {c.name}
              </option>
            ))}
        </Select>
      </div>
      <p className="break-all rounded-[10px] border border-[#D5DDD9] bg-[#F6F7F4] p-3 text-[13px]">{url}</p>
      <Button
        leftIcon={<Copy className="h-4 w-4" />}
        disabled={!path}
        onClick={() => {
          void navigator.clipboard?.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 1800);
        }}
      >
        {copied ? "Copied" : "Copy link"}
      </Button>
    </Card>
  );
}

export function AdCopyCard() {
  const { run, pending, notice } = useAction();
  const [result, setResult] = useState<{ copy: string; mode: string } | null>(null);
  const [input, setInput] = useState<Record<string, string | undefined>>({});
  return (
    <Card className="space-y-4">
      <h2 className="text-[18px] font-bold text-[#0A302C]">Write ad copy</h2>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          const v = formValues(e);
          setInput(v);
          run({ method: "POST", path: "/api/marketing/ad-copy", body: v, then: setResult });
        }}
      >
        <Notice value={notice} />
        <ProjectSelect name="projectId" required blank="Choose a project" />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select label="Language" name="language">
            <option value="en">English</option>
            <option value="te">Telugu</option>
          </Select>
          <Select label="Channel" name="channel">
            {["META_ADS", "GOOGLE_ADS", "WHATSAPP", "INSTAGRAM"].map((c) => (
              <option key={c} value={c}>
                {label(c)}
              </option>
            ))}
          </Select>
        </div>
        <Button type="submit" loading={pending}>
          Write copy
        </Button>
      </form>
      {result && (
        <div className="space-y-3 rounded-[10px] border border-[#D0D1DB] bg-[#F4F5F7] p-4 text-[14px]">
          <p className="whitespace-pre-wrap">{result.copy}</p>
          <p className="text-[12px] text-[#52635F]">Uses only this project&apos;s stored facts. Written by: {result.mode}</p>
          <Button
            size="sm"
            variant="secondary"
            disabled={pending}
            onClick={() =>
              run({
                method: "POST",
                path: "/api/marketing/assets",
                body: { title: `${label(input.channel ?? "AD")} copy (${input.language === "te" ? "Telugu" : "English"})`, type: "COPY", content: result.copy, language: input.language, projectId: input.projectId },
                done: "Saved to the asset library for approval.",
              })
            }
          >
            Save to library
          </Button>
        </div>
      )}
    </Card>
  );
}

interface Asset {
  id: string;
  title: string;
  type: string;
  url: string | null;
  content: string | null;
  language: string;
  approved: boolean;
}

export function AssetLibrary({ manage, campaigns }: { manage: boolean; campaigns: CampaignOption[] }) {
  const query = useApi<{ items: Asset[] }>("/api/marketing/assets");
  const [adding, setAdding] = useState(false);
  const [type, setType] = useState("IMAGE");
  const [file, setFile] = useState<File | null>(null);
  const { run, pending, notice, setNotice } = useAction();
  async function add(e: React.FormEvent<HTMLFormElement>) {
    const v = formValues(e);
    const { file: _file, ...body } = v;
    try {
      const upload = file && type !== "COPY" ? { file: { mimeType: file.type, base64Data: await fileToBase64(file) } } : {};
      run({ method: "POST", path: "/api/marketing/assets", body: { ...body, ...upload }, done: "Asset added. Approve it when it has been checked.", then: () => setAdding(false) });
    } catch (err) {
      setNotice({ ok: false, text: errorText(err) });
    }
  }
  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-[18px] font-bold text-[#0A302C]">Videos, images and copy</h2>
        {manage && (
          <Button size="sm" onClick={() => setAdding(true)}>
            Add asset
          </Button>
        )}
      </div>
      {!adding && <Notice value={notice} />}
      <QueryView query={query}>
        {({ items }) =>
          items.length === 0 ? (
            <EmptyState title="No assets yet" description="Keep approved campaign videos, images and copy here so the team uses the right version." />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((a) => (
                <Card key={a.id} padding="sm" className="space-y-2 text-[14px]">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-bold">{a.title}</p>
                    <Badge tone={a.approved ? "teal" : "warm"}>{a.approved ? "Approved" : "Not approved"}</Badge>
                  </div>
                  <p className="text-[12px] text-[#52635F]">
                    {label(a.type)} • {a.language === "te" ? "Telugu" : "English"}
                  </p>
                  {a.type === "IMAGE" && a.url && <img src={mediaUrl(a.url)} alt={a.title} loading="lazy" className="h-36 w-full rounded-[8px] object-cover" />}
                  {a.type === "VIDEO" && a.url && (
                    <a href={mediaUrl(a.url)} target="_blank" rel="noreferrer" className="font-medium text-[#0F4C45] underline">
                      Open video
                    </a>
                  )}
                  {a.content && <p className="line-clamp-5 whitespace-pre-wrap">{a.content}</p>}
                  {manage && (
                    <div className="flex gap-2">
                      <Button size="sm" variant="secondary" disabled={pending} onClick={() => run({ method: "PATCH", path: `/api/marketing/assets/${a.id}`, body: { approved: !a.approved }, done: "Asset updated." })}>
                        {a.approved ? "Withdraw approval" : "Approve"}
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={pending}
                        onClick={() => window.confirm(`Delete ${a.title}?`) && run({ method: "DELETE", path: `/api/marketing/assets/${a.id}`, done: "Asset deleted." })}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )
        }
      </QueryView>
      <Dialog open={adding} onClose={() => setAdding(false)} title="Add asset">
        <form className="space-y-4" onSubmit={(e) => void add(e)}>
          <Notice value={notice} />
          <Input label="Title" name="title" required minLength={2} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Select label="Type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
              <option value="IMAGE">Image</option>
              <option value="VIDEO">Video</option>
              <option value="COPY">Text</option>
            </Select>
            <Select label="Language" name="language">
              <option value="en">English</option>
              <option value="te">Telugu</option>
            </Select>
          </div>
          {type === "COPY" ? (
            <Textarea label="Text" name="content" required maxLength={4000} />
          ) : (
            <>
              {type === "IMAGE" && <Input label="Image file" type="file" accept="image/jpeg,image/png,image/webp" className="py-2" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />}
              <Input label={type === "IMAGE" ? "Or a link to the image" : "Link to the video (YouTube, Drive…)"} name="url" type="url" required={type === "VIDEO" || !file} />
            </>
          )}
          <ProjectSelect name="projectId" blank="All projects" />
          <Select label="Campaign" name="campaignId">
            <option value="">No campaign</option>
            {campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
          <FormButtons onCancel={() => setAdding(false)} pending={pending} submit="Add" />
        </form>
      </Dialog>
    </section>
  );
}
