import { PHOTO_SIZES } from "@tara/shared";
import { photoSources } from "@tara/ui";
import { fileToBase64, mediaUrl } from "./api.js";

/** The other sizes of a photo, as addresses this page can load. */
export const photoSet = (src: string) => (photoSources(src)?.avif ? photoSources(src) : photoSources(mediaUrl(src)));

export interface Photo {
  mimeType: string;
  base64Data: string;
  /** A copy for cards and phones. Left out when the photo is small already. */
  smallBase64?: string;
}

/**
 * Makes a photo from a phone small enough to send, and as a side effect removes hidden data such as
 * where it was taken.
 */
export async function shrinkPhoto(file: File, longest: number = PHOTO_SIZES.large): Promise<Photo> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not a photo this browser can read. Use a JPEG, PNG or WebP file.`);
  }
  try {
    const small = Math.max(image.width, image.height) > PHOTO_SIZES.small * 1.25;
    return {
      mimeType: "image/jpeg",
      base64Data: await draw(image, longest, file.name),
      ...(small ? { smallBase64: await draw(image, PHOTO_SIZES.small, file.name) } : {}),
    };
  } finally {
    image.close();
  }
}

async function draw(image: ImageBitmap, longest: number, name: string): Promise<string> {
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d")!;
  // JPEG has no transparency; without this a clear background turns black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
  if (!blob) throw new Error(`${name} could not be prepared for sending.`);
  return fileToBase64(new File([blob], name));
}
