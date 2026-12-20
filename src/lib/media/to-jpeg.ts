"use client";

const MAX_EDGE = 1600;
const QUALITY = 0.85;

/**
 * Re-encodes a picked photo as a JPEG no larger than `maxEdge` px (default 1600) on its long edge.
 * Drawing to a canvas drops EXIF (incl. GPS) and keeps uploads small on
 * mobile data. The server strips and checks again: this is not a security step.
 */
export async function toJpeg(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode failed"))), "image/jpeg", QUALITY),
  );
}
