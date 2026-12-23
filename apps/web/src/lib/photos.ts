import { fileToBase64 } from "./api.js";

export interface Photo {
  mimeType: string;
  base64Data: string;
}

/**
 * Makes a photo from a phone small enough to send, and as a side effect removes hidden data such as
 * where it was taken.
 */
export async function shrinkPhoto(file: File, longest = 2000): Promise<Photo> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw new Error(`${file.name} is not a photo this browser can read. Use a JPEG, PNG or WebP file.`);
  }
  const scale = Math.min(1, longest / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d")!;
  // JPEG has no transparency; without this a clear background turns black
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.82));
  if (!blob) throw new Error(`${file.name} could not be prepared for sending.`);
  return { mimeType: "image/jpeg", base64Data: await fileToBase64(new File([blob], file.name)) };
}
