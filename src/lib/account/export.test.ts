import { strFromU8, unzipSync } from "fflate";
import { describe, expect, test } from "vitest";
import { buildExportZip } from "./export-zip";

describe("buildExportZip", () => {
  test("one JSON file per section plus a README, inside a slydthru-data folder", () => {
    const zip = buildExportZip({ profile: { display_name: "Ama" }, posts: [{ title: "Lamp" }] }, new Date("2026-12-11T09:00:00Z"));
    const files = unzipSync(zip);

    expect(Object.keys(files).sort()).toEqual(["slydthru-data/README.txt", "slydthru-data/posts.json", "slydthru-data/profile.json"]);
    expect(JSON.parse(strFromU8(files["slydthru-data/posts.json"]))).toEqual([{ title: "Lamp" }]);
    expect(strFromU8(files["slydthru-data/README.txt"])).toMatch(/2026-12-11/);
  });

  test("section names can't escape the folder", () => {
    const files = unzipSync(buildExportZip({ "../evil": [] }, new Date()));
    expect(Object.keys(files).every((name) => name.startsWith("slydthru-data/") && !name.includes(".."))).toBe(true);
  });
});
