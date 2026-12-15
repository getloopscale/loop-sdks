import { describe, it, expect } from "vitest";
import { MAPPER_VECTORS, flattenOtlp } from "./__fixtures__/mapper-vectors.js";
import { sdkMessagesToOtlp } from "./loopzero.js";

describe("sdkMessagesToOtlp", () => {
  it("has_a_vector_for_each_of_the_18_documented_behaviors", () => {
    expect(MAPPER_VECTORS).toHaveLength(18);
  });

  it.each(MAPPER_VECTORS.map((v) => [v.name, v] as const))("%s", (_name, vector) => {
    const otlp = sdkMessagesToOtlp(vector.input.messages, vector.input.result, vector.input.opts);
    vector.assert(flattenOtlp(otlp));
  });
});
