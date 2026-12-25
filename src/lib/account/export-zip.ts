import { strToU8, zipSync, type Zippable } from "fflate";

const FOLDER = "slydthru-data";

const README = (at: Date) => `Your SlydThru data, exported ${at.toISOString().slice(0, 10)}.

One JSON file per kind of data. Dates are in UTC (ISO 8601).
messages.json holds only the messages you wrote. The other person's words stay private.
Prices are in Ghana cedis (GH₵). SlydThru never handled your money, so there are no payment records.
`;

/** Keeps a section name to letters, digits, dashes and underscores so it can't leave the folder. */
const safeName = (name: string) => name.replace(/[^a-z0-9_-]/gi, "_");

/** §9 "Download my data — zipped JSON". Pure: the caller gathers the sections. */
export function buildExportZip(sections: Readonly<Record<string, unknown>>, at: Date): Uint8Array {
  const files: Zippable = Object.fromEntries([
    [`${FOLDER}/README.txt`, strToU8(README(at))],
    ...Object.entries(sections).map(([name, value]) => [
      `${FOLDER}/${safeName(name)}.json`,
      strToU8(JSON.stringify(value, null, 2)),
    ]),
  ]);
  return zipSync(files, { level: 6, mtime: at });
}
