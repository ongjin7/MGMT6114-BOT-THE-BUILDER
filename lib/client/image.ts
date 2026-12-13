"use client";
/**
 * Compresses an uploaded reference image in the browser: honours EXIF
 * orientation, limits the long edge and re-encodes as JPEG, so uploads stay
 * well under the serverless request limit.
 */
export async function compressImage(file: File, maxEdge = 1600, quality = 0.85) {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("Use a JPEG, PNG or WebP image.");
  }
  if (file.size > 25_000_000) throw new Error("That image is over 25 MB. Please choose a smaller file.");
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // flatten transparency for JPEG
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  const blob = await new Promise<Blob>((res, rej) =>
    canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not process the image."))), "image/jpeg", quality),
  );
  return { blob, width: w, height: h, previewUrl: URL.createObjectURL(blob) };
}
