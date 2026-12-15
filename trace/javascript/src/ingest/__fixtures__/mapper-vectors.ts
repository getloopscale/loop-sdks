/** The documented behaviors of the SDKMessage to OTLP mapper, each with its input and its check. */
import { expect } from "vitest";
import type { RunResult, SDKMessage } from "../sdk-message.js";

/** The OTLP envelope the mapper returns. */
interface OtlpValueLike {
  stringValue?: string;
  intValue?: string;
}
interface OtlpAttrLike {
  key: string;
  value: OtlpValueLike;
}
interface OtlpSpanLike {
  spanId: string;
  traceId: string;
  name: string;
  startTimeUnixNano: string;
  endTimeUnixNano: string;
  parentSpanId?: string;
  attributes: OtlpAttrLike[];
  events?: { name: string; timeUnixNano: string; attributes?: OtlpAttrLike[] }[];
  status?: { code: string };
}
export interface OtlpTracesLike {
  resourceSpans: Array<{
    resource: { attributes: OtlpAttrLike[] };
    scopeSpans: Array<{ spans: OtlpSpanLike[] }>;
  }>;
}

/** Flatten the single resource + its spans into an assertion-friendly view. */
export function flattenOtlp(otlp: OtlpTracesLike) {
  const rs = otlp.resourceSpans[0]!;
  const attrMap = (attrs: OtlpAttrLike[]): Record<string, string | undefined> =>
    Object.fromEntries(attrs.map((a) => [a.key, "stringValue" in a.value ? a.value.stringValue : a.value.intValue]));
  const resourceAttrs = attrMap(rs.resource.attributes);
  const spans = rs.scopeSpans[0]!.spans;
  return { resourceAttrs, spans, root: spans[0]!, attrsOf: (s: OtlpSpanLike) => attrMap(s.attributes) };
}

/** The stable base timestamp for the deterministic vectors. */
export const T0 = 1_700_000_000_000;

/** service.name that selects the `loopzero-sdk` engine adapter. */
const LOOPZERO_SERVICE_NAME = "loopzero-sdk";

const sys = (run: string, model?: string | { id: string; params?: unknown[] }, tools?: string[]): SDKMessage => ({
  type: "system",
  subtype: "init",
  agent_id: "agentA",
  run_id: run,
  ...(model ? { model } : {}),
  ...(tools ? { tools } : {}),
});
const user = (run: string, text: string): SDKMessage => ({ type: "user", agent_id: "agentA", run_id: run, message: { role: "user", content: [{ type: "text", text }] } });
const asst = (run: string, text: string): SDKMessage => ({ type: "assistant", agent_id: "agentA", run_id: run, message: { role: "assistant", content: [{ type: "text", text }] } });

type Flat = ReturnType<typeof flattenOtlp>;

export interface MapperVector {
  /** Behavior name. */
  readonly name: string;
  readonly input: {
    readonly messages: readonly SDKMessage[];
    readonly result?: RunResult;
    readonly opts?: { startTimeMs?: number };
  };
  /** Assert the documented behavior against a flattened OTLP. */
  readonly assert: (flat: Flat) => void;
}

const opts = { startTimeMs: T0 } as const;

export const MAPPER_VECTORS: readonly MapperVector[] = [
  {
    name: "run_id_becomes_trace_id",
    input: { messages: [sys("run-42", "gpt-4o")], opts },
    assert: (f) => expect(f.spans.every((s) => s.traceId === "run-42")).toBe(true),
  },
  {
    name: "emitted_resource_has_service_name_loopzero_sdk",
    input: { messages: [sys("r")], opts },
    assert: (f) => expect(f.resourceAttrs["service.name"]).toBe(LOOPZERO_SERVICE_NAME),
  },
  {
    name: "system_init_sets_root_model_and_tools",
    input: { messages: [sys("r", "claude-opus-4-8", ["Bash", "Read"])], opts },
    assert: (f) => {
      const a = f.attrsOf(f.root);
      expect(a["gen_ai.request.model"]).toBe("claude-opus-4-8");
      expect(a["loopzero.tools"]).toBe("Bash,Read");
      expect(a["agent.id"]).toBe("agentA");
    },
  },
  {
    name: "system_init_model_as_model_selection_extracts_id",
    input: { messages: [{ type: "system", subtype: "init", agent_id: "a", run_id: "r", model: { id: "claude-opus-4-8", params: [{ p: 1 }] } }], opts },
    // The loopzero-sdk wire shape: model is a ModelSelection {id, params}, not a string. Extract .id.
    assert: (f) => expect(f.attrsOf(f.root)["gen_ai.request.model"]).toBe("claude-opus-4-8"),
  },
  {
    name: "tool_call_running_status_skipped_no_span",
    input: { messages: [sys("r"), { type: "tool_call", agent_id: "a", run_id: "r", call_id: "c1", name: "Bash", status: "running", args: { cmd: "ls" } }], opts },
    assert: (f) => {
      // A `running` tool_call is a lifecycle-start, not a completed span — only the root exists.
      expect(f.spans.filter((s) => s.name === "Bash")).toHaveLength(0);
      expect(f.spans).toHaveLength(1);
    },
  },
  {
    name: "user_message_maps_to_input_value",
    input: { messages: [sys("r"), user("r", "What is 2+2?")], opts },
    assert: (f) => expect(f.attrsOf(f.root)["input.value"]).toBe("What is 2+2?"),
  },
  {
    name: "assistant_text_maps_to_output_value",
    input: { messages: [sys("r"), asst("r", "4")], opts },
    assert: (f) => expect(f.attrsOf(f.root)["output.value"]).toBe("4"),
  },
  {
    name: "assistant_tool_use_block_becomes_tool_span",
    input: { messages: [sys("r"), { type: "assistant", agent_id: "a", run_id: "r", message: { role: "assistant", content: [{ type: "tool_use", id: "tu1", name: "search", input: { q: "cats" } }] } }], opts },
    assert: (f) => {
      const tool = f.spans.find((s) => s.name === "search")!;
      expect(tool.parentSpanId).toBe(f.spans[0]!.spanId);
      expect(f.attrsOf(tool)["gen_ai.tool.name"]).toBe("search");
      expect(f.attrsOf(tool)["input.value"]).toBe(JSON.stringify({ q: "cats" }));
    },
  },
  {
    name: "tool_call_maps_name_args_result_status",
    input: { messages: [sys("r"), { type: "tool_call", agent_id: "a", run_id: "r", call_id: "c1", name: "Bash", status: "completed", args: { cmd: "ls" }, result: "file.txt" }], opts },
    assert: (f) => {
      const tool = f.spans.find((s) => s.name === "Bash")!;
      expect(f.attrsOf(tool)["gen_ai.tool.name"]).toBe("Bash");
      expect(f.attrsOf(tool)["input.value"]).toBe(JSON.stringify({ cmd: "ls" }));
      expect(tool.events?.[0]?.name).toBe("tool.output");
      expect(tool.events?.[0]?.attributes?.find((a) => a.key === "output")).toBeTruthy();
    },
  },
  {
    name: "tool_call_error_sets_span_error_status",
    input: { messages: [sys("r"), { type: "tool_call", agent_id: "a", run_id: "r", call_id: "c1", name: "Bash", status: "error", result: "boom" }], opts },
    assert: (f) => expect(f.spans.find((s) => s.name === "Bash")?.status?.code).toBe("STATUS_CODE_ERROR"),
  },
  {
    name: "thinking_maps_duration",
    input: { messages: [sys("r"), { type: "thinking", agent_id: "a", run_id: "r", text: "let me think", thinking_duration_ms: 250 }], opts },
    assert: (f) => {
      const t = f.spans.find((s) => s.name === "thinking")!;
      expect(f.attrsOf(t)["loopzero.thinking.duration_ms"]).toBe("250");
      expect(f.attrsOf(t)["output.value"]).toBe("let me think");
    },
  },
  {
    name: "status_error_sets_trace_error",
    input: { messages: [sys("r"), { type: "status", agent_id: "a", run_id: "r", status: "ERROR", message: "failed" }], opts },
    assert: (f) => expect(f.root.status?.code).toBe("STATUS_CODE_ERROR"),
  },
  {
    name: "runresult_usage_maps_tokens_and_cache",
    input: { messages: [sys("r")], result: { usage: { inputTokens: 100, outputTokens: 20, cacheReadInputTokens: 5, cacheCreationInputTokens: 3 } }, opts },
    assert: (f) => {
      const a = f.attrsOf(f.root);
      expect(a["gen_ai.usage.input_tokens"]).toBe("100");
      expect(a["gen_ai.usage.output_tokens"]).toBe("20");
      expect(a["gen_ai.usage.cache_read_input_tokens"]).toBe("5");
      expect(a["gen_ai.usage.cache_creation_input_tokens"]).toBe("3");
    },
  },
  {
    name: "runresult_cost_is_advisory_attribute",
    input: { messages: [sys("r")], result: { cost: { totalUsd: 0.0042 } }, opts },
    assert: (f) => expect(f.attrsOf(f.root)["loopzero.cost.usd"]).toBe("0.0042"),
  },
  {
    name: "aborted_stream_without_runresult_degrades_no_tokens",
    input: { messages: [sys("r"), user("r", "hi")], opts },
    assert: (f) => {
      const a = f.attrsOf(f.root);
      expect(a["gen_ai.usage.input_tokens"]).toBeUndefined(); // never fabricated
      expect(a["gen_ai.usage.output_tokens"]).toBeUndefined();
    },
  },
  {
    name: "object_delta_request_task_are_handled_no_throw",
    input: {
      messages: [
        sys("r"),
        { type: "object_delta", agent_id: "a", run_id: "r", partial: { x: 1 }, attempt: 1 },
        { type: "request", agent_id: "a", run_id: "r", request_id: "q1" },
        { type: "task", agent_id: "a", run_id: "r", status: "working", text: "milestone" },
      ],
      opts,
    },
    // No-throw is proven by the mapper having produced a flat envelope at all; assert the root exists.
    assert: (f) => expect(f.root.traceId).toBe("r"),
  },
  {
    name: "unstable_tool_args_are_capped_and_circular_degrades",
    input: {
      messages: [
        sys("r"),
        { type: "tool_call", agent_id: "a", run_id: "r", call_id: "c", name: "X", status: "completed", args: buildCircular(), result: "x".repeat(20000) },
      ],
      opts,
    },
    assert: (f) => {
      const tool = f.spans.find((s) => s.name === "X")!;
      expect(f.attrsOf(tool)["input.value"]).toBeUndefined(); // circular → degrade, no throw
      const out = tool.events?.[0]?.attributes?.find((a) => a.key === "output");
      const outVal = out && "stringValue" in out.value ? out.value.stringValue : "";
      expect(outVal!.length).toBe(8192); // capped at MAX_ATTR_CHARS
    },
  },
  {
    name: "timestamps_are_valid_ns_and_not_future",
    input: { messages: [sys("r")] },
    assert: (f) => {
      for (const s of f.spans) {
        expect(s.startTimeUnixNano).toMatch(/^\d+$/);
        expect(Number(s.startTimeUnixNano)).toBeLessThan(Date.now() * 1e6);
      }
    },
  },
];

/** Build the self-referential args object (its own vector cannot inline it without a `let`). */
function buildCircular(): Record<string, unknown> {
  const circular: Record<string, unknown> = {};
  circular["self"] = circular;
  return circular;
}
