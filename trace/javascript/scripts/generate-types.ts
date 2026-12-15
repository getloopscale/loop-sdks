/** Writes src/__generated__/openapi.ts from openapi.snapshot.json, the LoopTrace API document. */
import { readFileSync, writeFileSync } from "node:fs";
import openapiTS, { astToString } from "openapi-typescript";

const root = new URL("../", import.meta.url);
const document = JSON.parse(readFileSync(new URL("openapi.snapshot.json", root), "utf8")) as Parameters<typeof openapiTS>[0];
const banner = "/** AUTO-GENERATED from openapi.snapshot.json by `npm run generate`. DO NOT EDIT. */\n";
writeFileSync(new URL("src/__generated__/openapi.ts", root), banner + astToString(await openapiTS(document)));
