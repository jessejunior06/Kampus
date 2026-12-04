import { describe, expect, test } from "vitest";
import { isJpeg, stripJpegMetadata } from "./jpeg";

const ascii = (s: string) => Array.from(s, (c) => c.charCodeAt(0));
/** A marker segment: FF <marker> <len hi> <len lo> <payload>. */
const segment = (marker: number, payload: number[]) => {
  const len = payload.length + 2;
  return [0xff, marker, len >> 8, len & 0xff, ...payload];
};

const APP0 = segment(0xe0, [...ascii("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]);
const EXIF = segment(0xe1, [...ascii("Exif"), 0, 0, ...ascii("GPS 5.6037N 0.1870W")]);
const XMP = segment(0xe1, [...ascii("http://ns.adobe.com/xap/1.0/"), 0, ...ascii("<x:xmpmeta/>")]);
const IPTC = segment(0xed, ascii("Photoshop 3.0 author"));
const COMMENT = segment(0xfe, ascii("taken by Esi"));
const DQT = segment(0xdb, [0, ...new Array(64).fill(1)]);
const SOS = segment(0xda, [1, 1, 0, 0, 63, 0]);
const SCAN = [0x12, 0x34, 0xff, 0x00, 0x56]; // entropy data with a stuffed FF 00
const SOI = [0xff, 0xd8];
const EOI = [0xff, 0xd9];

const jpeg = (...parts: number[][]) => new Uint8Array(parts.flat());
const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

describe("isJpeg", () => {
  test("recognises the JPEG magic bytes", () => {
    expect(isJpeg(jpeg(SOI, APP0, EOI))).toBe(true);
  });

  test("rejects PNG, GIF, empty and spoofed files", () => {
    expect(isJpeg(new Uint8Array([0x89, 0x50, 0x4e, 0x47]))).toBe(false);
    expect(isJpeg(new Uint8Array(ascii("GIF89a")))).toBe(false);
    expect(isJpeg(new Uint8Array())).toBe(false);
    expect(isJpeg(new Uint8Array(ascii("<script>")))).toBe(false);
  });
});

describe("stripJpegMetadata", () => {
  const original = jpeg(SOI, APP0, EXIF, XMP, IPTC, COMMENT, DQT, SOS, SCAN, EOI);

  test("removes EXIF (including GPS), XMP, IPTC and comments", () => {
    const out = text(stripJpegMetadata(original)!);
    expect(out).not.toContain("Exif");
    expect(out).not.toContain("GPS");
    expect(out).not.toContain("xmpmeta");
    expect(out).not.toContain("Photoshop");
    expect(out).not.toContain("taken by");
  });

  test("keeps the image itself byte for byte", () => {
    expect(stripJpegMetadata(original)).toEqual(jpeg(SOI, APP0, DQT, SOS, SCAN, EOI));
  });

  test("leaves a clean JPEG unchanged", () => {
    const clean = jpeg(SOI, APP0, DQT, SOS, SCAN, EOI);
    expect(stripJpegMetadata(clean)).toEqual(clean);
  });

  test("returns null for a non-JPEG or a truncated segment", () => {
    expect(stripJpegMetadata(new Uint8Array(ascii("not an image")))).toBeNull();
    expect(stripJpegMetadata(jpeg(SOI, [0xff, 0xe1, 0x00, 0x40, 1, 2]))).toBeNull();
    expect(stripJpegMetadata(jpeg(SOI, APP0))).toBeNull(); // no image data at all
  });
});
