import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import openapiTS, { astToString } from "openapi-typescript";
import { describe, expect, it } from "vitest";

/**
 * `src/__generated__/openapi.ts`, which the client's types resolve to, is what
 * `npm run generate` makes from the committed `openapi.snapshot.json`.
 */
const here = dirname(fileURLToPath(import.meta.url));
const snapshotPath = join(here, "..", "..", "openapi.snapshot.json");
const generatedPath = join(here, "..", "__generated__", "openapi.ts");

describe("generated types", () => {
  it("committed openapi.ts equals a fresh regeneration from the committed snapshot", async () => {
    // Mirror generate-types.ts: mutable clone (openapi-typescript's bundler mutates the doc).
    const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8")) as Parameters<
      typeof openapiTS
    >[0];
    const regeneratedBody = astToString(await openapiTS(snapshot)).trim();

    const committed = readFileSync(generatedPath, "utf8");
    // Strip the generator's banner block (everything up to and including the first `*/`).
    const committedBody = committed.slice(committed.indexOf("*/") + 2).trim();

    expect(committedBody).toBe(regeneratedBody);
  });
});
