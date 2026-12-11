import { strFromU8, unzipSync } from "fflate";
import { describe, expect, test } from "vitest";
import { buildExportZip } from "./export-zip";

describe("buildExportZip", () => {
  test("one JSON file per section plus a README, inside a kampus-data folder", () => {
    const zip = buildExportZip({ profile: { display_name: "Ama" }, posts: [{ title: "Lamp" }] }, new Date("2026-12-11T09:00:00Z"));
    const files = unzipSync(zip);

    expect(Object.keys(files).sort()).toEqual(["kampus-data/README.txt", "kampus-data/posts.json", "kampus-data/profile.json"]);
    expect(JSON.parse(strFromU8(files["kampus-data/posts.json"]))).toEqual([{ title: "Lamp" }]);
    expect(strFromU8(files["kampus-data/README.txt"])).toMatch(/2026-12-11/);
  });

  test("section names can't escape the folder", () => {
    const files = unzipSync(buildExportZip({ "../evil": [] }, new Date()));
    expect(Object.keys(files).every((name) => name.startsWith("kampus-data/") && !name.includes(".."))).toBe(true);
  });
});
