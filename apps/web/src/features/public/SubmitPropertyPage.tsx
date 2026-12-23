import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { X } from "lucide-react";
import { AREA_UNITS, BUSINESS, formatListingPrice, MAX_SUBMISSION_PHOTOS, PROPERTY_TYPES, whatsappUrl, type PriceUnit } from "@tara/shared";
import { Button, Input, Select, Textarea } from "@tara/ui";
import { Consent, Failure, FormPage, FormSection, usePublicForm } from "../../components/PublicForm.js";
import { SeoHead } from "../../components/SeoHead.js";
import { useAuth } from "../../context/AuthContext.js";
import { apiFetch } from "../../lib/api.js";
import { label } from "../../lib/listings.js";
import { shrinkPhoto, type Photo } from "../../lib/photos.js";

const UNIT: Record<string, string> = { SQFT: "sq ft", SQYD: "sq yd", ACRE: "acres" };
const PRICE_IS: Array<[PriceUnit, string]> = [
  ["TOTAL", "For the whole property"],
  ["PER_SQYD", "Per sq yd"],
  ["PER_SQFT", "Per sq ft"],
];
const wide = "sm:col-span-2";
type Picked = Photo & { url: string; name: string };

export function SubmitPropertyPage() {
  const { user } = useAuth();
  const form = usePublicForm();
  const [purpose, setPurpose] = useState<"SALE" | "RENT">("SALE");
  const [rupees, setRupees] = useState("");
  const [unit, setUnit] = useState<PriceUnit>("TOTAL");
  const [photos, setPhotos] = useState<Picked[]>([]);
  const [reading, setReading] = useState(false);
  const [photoNote, setPhotoNote] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);
  const priceUnit = purpose === "RENT" ? "PER_MONTH" : unit;
  const { errors } = form;

  // Free the previews when leaving the page
  const latest = useRef(photos);
  latest.current = photos;
  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.url)), []);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (reference) heading.current?.focus();
  }, [reference]);

  async function add(input: HTMLInputElement) {
    const files = [...(input.files ?? [])];
    input.value = "";
    const room = MAX_SUBMISSION_PHOTOS - photos.length;
    setPhotoNote(files.length > room ? `You can send up to ${MAX_SUBMISSION_PHOTOS} photos. The extra ones were left out.` : null);
    setReading(true);
    for (const file of files.slice(0, room)) {
      try {
        const photo = await shrinkPhoto(file, 1600);
        setPhotos((now) => [...now, { ...photo, name: file.name, url: URL.createObjectURL(file) }]);
      } catch (err) {
        setPhotoNote((err as Error).message);
      }
    }
    setReading(false);
  }

  const submit = (e: React.FormEvent<HTMLFormElement>) =>
    form.submit(
      e,
      "ownerName",
      (text) => ({
        ...(text("title").length < 5 ? { title: "Give the property a short title." } : {}),
        ...(text("propertyType") ? {} : { propertyType: "Choose the kind of property." }),
        ...(text("locationName").length < 2 ? { locationName: "Enter the area." } : {}),
        ...(text("description").length < 20 ? { description: "Write at least a sentence about the property." } : {}),
      }),
      async (text) => {
        const number = (name: string) => (text(name) ? Number(text(name)) : undefined);
        const sent = await apiFetch<{ reference: string }>("/api/public/submissions", {
          method: "POST",
          body: JSON.stringify({
            ownerName: text("ownerName"),
            phone: text("phone"),
            email: text("email"),
            title: text("title"),
            purpose,
            propertyType: text("propertyType"),
            locationName: text("locationName"),
            address: text("address") || undefined,
            pricePaise: rupees ? Math.round(Number(rupees) * 100) : undefined,
            priceUnit,
            areaValue: number("areaValue"),
            areaUnit: text("areaUnit"),
            bedrooms: number("bedrooms"),
            bathrooms: number("bathrooms"),
            description: text("description"),
            specifications: text("specifications"),
            photos: photos.map(({ mimeType, base64Data }) => ({ mimeType, base64Data })),
            consentGranted: true,
          }),
        });
        setReference(sent.reference);
        window.scrollTo(0, 0);
      }
    );

  if (reference) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 pt-10 sm:px-8 lg:pt-14">
        <SeoHead title="Property received" />
        <h1 ref={heading} tabIndex={-1} className="font-display text-[42px] font-medium leading-[46px] focus:outline-none sm:text-[56px] sm:leading-[60px]">
          We have your property
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-7 text-muted">
          Your reference is <strong className="text-ink">{reference}</strong>. Our team will check the details and call you. Nothing appears on the website before that.
        </p>
        <p className="mt-6 text-[16px]">
          Questions? Call{" "}
          <a href={`tel:${BUSINESS.phoneE164}`} className="font-semibold text-burgundy underline underline-offset-4">
            {BUSINESS.phoneDisplay}
          </a>{" "}
          and give this reference.
        </p>
      </div>
    );
  }

  return (
    <FormPage
      title="Submit your property"
      intro="Tell us about the home, plot or commercial space you want to sell or rent out. We check the details with you before anything goes on the website."
      aside={
        <p className="mt-6 max-w-md text-[16px] leading-7">
          Rather talk to someone?{" "}
          <a href={whatsappUrl("Hello, I would like to list my property with The Hyderabad Properties.")} target="_blank" rel="noopener noreferrer" className="font-semibold text-burgundy underline underline-offset-4">
            Send us a WhatsApp message
          </a>{" "}
          or call{" "}
          <a href={`tel:${BUSINESS.phoneE164}`} className="whitespace-nowrap font-semibold text-burgundy underline underline-offset-4">
            {BUSINESS.phoneDisplay}
          </a>
          .
        </p>
      }
    >
      <SeoHead title="Submit your property" description="Sell or rent out your property in Hyderabad. Send the details and photos, and our team checks them with you before publishing." />
      <form onSubmit={(e) => void submit(e)} onChange={form.onChange} noValidate className="space-y-10">
        <FormSection title="The property">
          <div className={wide}>
            <Input label="Title" name="title" required maxLength={160} placeholder="3 bedroom flat near the metro" error={errors.title} />
          </div>
          <Select label="I want to" value={purpose} onChange={(e) => setPurpose(e.target.value as "SALE" | "RENT")}>
            <option value="SALE">Sell it</option>
            <option value="RENT">Rent it out</option>
          </Select>
          <Select label="Kind of property" name="propertyType" required defaultValue="" error={errors.propertyType}>
            <option value="">Choose one</option>
            {PROPERTY_TYPES.map((t) => (
              <option key={t} value={t}>
                {label(t)}
              </option>
            ))}
          </Select>
          <Input label="Area" name="locationName" required maxLength={120} placeholder="Kompally" error={errors.locationName} />
          <Input label="Address (optional)" name="address" maxLength={300} error={errors.address} />
          <Input
            label={purpose === "RENT" ? "Rent per month, in rupees" : "Price in rupees"}
            name="pricePaise"
            type="number"
            inputMode="numeric"
            min={1}
            value={rupees}
            onChange={(e) => setRupees(e.target.value)}
            error={errors.pricePaise}
            hint={Number(rupees) > 0 ? formatListingPrice({ pricePaise: Number(rupees) * 100, priceUnit, priceOnRequest: false }) : "Leave empty if you are not sure"}
          />
          {purpose === "SALE" && (
            <Select label="The price is" value={unit} onChange={(e) => setUnit(e.target.value as PriceUnit)} error={errors.priceUnit}>
              {PRICE_IS.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </Select>
          )}
          <div className="grid grid-cols-[1fr_110px] gap-3">
            <Input label="Size" name="areaValue" type="number" inputMode="decimal" min={0} step="any" error={errors.areaValue} />
            <Select label="Unit" name="areaUnit">
              {AREA_UNITS.map((u) => (
                <option key={u} value={u}>
                  {UNIT[u]}
                </option>
              ))}
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Bedrooms" name="bedrooms" type="number" inputMode="numeric" min={0} max={50} error={errors.bedrooms} />
            <Input label="Bathrooms" name="bathrooms" type="number" inputMode="numeric" min={0} max={50} error={errors.bathrooms} />
          </div>
          <div className={wide}>
            <Textarea label="Description" name="description" required rows={5} maxLength={4000} error={errors.description} />
          </div>
          <div className={wide}>
            <Textarea label="Anything else (optional)" name="specifications" rows={3} maxLength={2000} placeholder="Year built, facing, floor, parking, approvals" error={errors.specifications} />
          </div>
        </FormSection>

        <FormSection title="Photos">
          <div className={wide}>
            <Input
              name="photos"
              label={`Add photos (up to ${MAX_SUBMISSION_PHOTOS})`}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              className="py-2"
              disabled={reading || photos.length >= MAX_SUBMISSION_PHOTOS}
              onChange={(e) => void add(e.target)}
              error={errors.photos}
              hint="Only our team can see them until the property is published."
            />
            <p role="status" className="mt-2 text-[14px] text-muted">
              {reading ? "Preparing photos…" : photoNote}
            </p>
            {photos.length > 0 && (
              <ul className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-5">
                {photos.map((p, i) => (
                  <li key={p.url} className="relative">
                    <img src={p.url} alt={`Photo ${i + 1}: ${p.name}`} className="aspect-square w-full object-cover" />
                    <button
                      type="button"
                      aria-label={`Remove photo ${i + 1}`}
                      onClick={() => {
                        URL.revokeObjectURL(p.url);
                        setPhotos((now) => now.filter((x) => x !== p));
                        setPhotoNote(null);
                      }}
                      className="absolute right-0 top-0 flex h-11 w-11 items-center justify-center bg-night/80 text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-gold"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </FormSection>

        <FormSection title="Your details">
          <Input label="Full name" name="ownerName" required autoComplete="name" defaultValue={user?.name} error={errors.ownerName} />
          <Input label="Phone number" name="phone" type="tel" required autoComplete="tel" error={errors.phone} />
          <div className={wide}>
            <Input label="Email (optional)" name="email" type="email" autoComplete="email" defaultValue={user?.email} error={errors.email} />
          </div>
          <div className={wide}>
            <Consent error={errors.consentGranted}>The Hyderabad Properties may keep these details and contact me about this property by phone, WhatsApp or email.</Consent>
          </div>
        </FormSection>
        <Failure text={form.failure} />
        <Button type="submit" size="lg" loading={form.busy} disabled={reading} className="w-full sm:w-auto">
          Send for review
        </Button>
        <p className="text-[14px] text-muted">
          Looking to buy or rent instead?{" "}
          <Link to="/post-your-requirement" className="font-semibold text-burgundy underline underline-offset-4">
            Post your requirement
          </Link>
        </p>
      </form>
    </FormPage>
  );
}
