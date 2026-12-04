// §10 media pipeline: magic-byte check and metadata stripping for JPEGs.
// Pure TypeScript (no native image library) so it runs on any host.
//
// Uploads are always JPEG: the browser re-encodes every photo before upload,
// and the server re-checks and strips here because clients can't be trusted.

const SOI = 0xd8;
const SOS = 0xda;
const EOI = 0xd9;
const COM = 0xfe;
/** APP segments worth keeping: JFIF (APP0), ICC colour profile (APP2), Adobe colour transform (APP14). */
const KEEP_APP = new Set([0xe0, 0xe2, 0xee]);

const isApp = (marker: number) => marker >= 0xe0 && marker <= 0xef;
/** RSTn and TEM have no length field. */
const isStandalone = (marker: number) => (marker >= 0xd0 && marker <= 0xd7) || marker === 0x01;

export function isJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === SOI && bytes[2] === 0xff;
}

/**
 * Returns a copy without EXIF (incl. GPS), XMP, IPTC, comments and other APP
 * segments; the image data is untouched. Returns null if the file isn't a
 * well-formed JPEG, so callers can reject it.
 */
export function stripJpegMetadata(bytes: Uint8Array): Uint8Array | null {
  if (!isJpeg(bytes)) return null;
  const kept: Uint8Array[] = [bytes.subarray(0, 2)];
  let i = 2;

  while (i < bytes.length) {
    if (bytes[i] !== 0xff) return null;
    while (bytes[i + 1] === 0xff) i++; // fill bytes
    const marker = bytes[i + 1];
    if (marker === undefined || marker === EOI) return null; // no image data
    if (marker === SOS) {
      kept.push(bytes.subarray(i)); // scan data + EOI, copied as is
      return concat(kept);
    }
    if (isStandalone(marker)) {
      kept.push(bytes.subarray(i, i + 2));
      i += 2;
      continue;
    }
    const length = (bytes[i + 2] << 8) | bytes[i + 3];
    const end = i + 2 + length;
    if (Number.isNaN(length) || length < 2 || end > bytes.length) return null;
    const drop = marker === COM || (isApp(marker) && !KEEP_APP.has(marker));
    if (!drop) kept.push(bytes.subarray(i, end));
    i = end;
  }
  return null;
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}
