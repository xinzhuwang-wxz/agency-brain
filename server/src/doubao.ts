/**
 * Doubao Seed 2.0 client — uses 火山方舟 OpenAI-compatible endpoint.
 *
 * ENV (read on every call so dotenv can load before the first request):
 *   OPENAI_API_KEY      ark-xxx
 *   OPENAI_BASE_URL     https://ark.cn-beijing.volces.com/api/v3
 *   OPENAI_MODEL        doubao-seed-2-0-pro-260215  (versioned form)
 *   OPENAI_MODEL_LITE   doubao-seed-2-0-pro-260215  (or a smaller model)
 *
 * NOTE: ark expects the dated/versioned model id like
 * `doubao-seed-2-0-pro-260215`. The friendly name `doubao-seed-2.0-pro`
 * returns 404. Get the right id from the 火山方舟 console.
 */
import OpenAI from "openai";

const getKey = () => process.env.OPENAI_API_KEY ?? "";
const getBase = () =>
  process.env.OPENAI_BASE_URL ?? "https://ark.cn-beijing.volces.com/api/v3";
const getModelPro = () =>
  process.env.OPENAI_MODEL ?? "doubao-seed-2-0-pro-260215";
const getModelLite = () =>
  process.env.OPENAI_MODEL_LITE ?? getModelPro();

export const isConfigured = () => {
  const k = getKey();
  return k.length > 0 && !k.startsWith("ark-replace");
};

/** Cached client constructed on first use, after dotenv has loaded. */
let _client: OpenAI | null = null;
function client(): OpenAI {
  if (_client) return _client;
  _client = new OpenAI({ apiKey: getKey(), baseURL: getBase() });
  return _client;
}

/**
 * Lite完成 — 便宜路径，用于结构化抽取、批量分类。
 * (Currently routed to the same Pro model id since 2.0 Lite isn't deployed
 * on this account; switch via OPENAI_MODEL_LITE when a lite endpoint is set up.)
 */
export async function completeLite(opts: {
  system?: string;
  user: string;
  json?: boolean;
  temperature?: number;
}): Promise<string> {
  if (!isConfigured()) {
    throw new Error("Doubao not configured: set OPENAI_API_KEY (ark-xxx)");
  }
  const res = await client().chat.completions.create({
    model: getModelLite(),
    messages: buildMessages(opts),
    temperature: opts.temperature ?? 0.3,
  });
  return cleanJsonIfNeeded(opts.json, res.choices[0]?.message?.content ?? "");
}

/** Pro完成 — 风险解释、合同抽取等高质量任务。 */
export async function completePro(opts: {
  system?: string;
  user: string;
  json?: boolean;
  temperature?: number;
}): Promise<string> {
  if (!isConfigured()) {
    throw new Error("Doubao not configured: set OPENAI_API_KEY (ark-xxx)");
  }
  const res = await client().chat.completions.create({
    model: getModelPro(),
    messages: buildMessages(opts),
    temperature: opts.temperature ?? 0.3,
  });
  return cleanJsonIfNeeded(opts.json, res.choices[0]?.message?.content ?? "");
}

/** Streaming Pro 完成 — 用于合同扫描的 SSE 路径。 */
export async function* streamPro(opts: {
  system?: string;
  user: string;
  json?: boolean;
  temperature?: number;
}): AsyncGenerator<string, void, void> {
  if (!isConfigured()) {
    throw new Error("Doubao not configured: set OPENAI_API_KEY (ark-xxx)");
  }
  const res = await client().chat.completions.create({
    model: getModelPro(),
    messages: buildMessages(opts),
    temperature: opts.temperature ?? 0.3,
    stream: true,
  });
  for await (const chunk of res) {
    const delta = chunk.choices[0]?.delta?.content;
    if (delta) yield delta;
  }
}

// ---------------------------------------------------------------------------
// Prompt-side JSON enforcement.
//
// Doubao Seed 2.0 Pro is a reasoning model and rejects
// response_format=json_object. We instead append an explicit "JSON only"
// directive to the system message and strip any code fences before
// returning, so consumers can JSON.parse() the result.
// ---------------------------------------------------------------------------

const JSON_DIRECTIVE = `
Important formatting rule: respond with raw JSON only — no markdown,
no \`\`\` fences, no commentary, no leading/trailing whitespace.`;

function buildMessages(opts: {
  system?: string;
  user: string;
  json?: boolean;
}): { role: "system" | "user"; content: string }[] {
  const sys = opts.json
    ? (opts.system ?? "") + JSON_DIRECTIVE
    : opts.system ?? "";
  return [
    ...(sys ? [{ role: "system" as const, content: sys }] : []),
    { role: "user" as const, content: opts.user },
  ];
}

function cleanJsonIfNeeded(json: boolean | undefined, raw: string): string {
  if (!json) return raw;
  let s = raw.trim();
  // Strip ```json ... ``` or ``` ... ``` fences if the model added them anyway.
  const fence = s.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
  if (fence) s = fence[1]!.trim();
  // If the model returned prose around a JSON block, take the first {...}.
  if (!s.startsWith("{") && !s.startsWith("[")) {
    const m = s.match(/[{[][\s\S]*[}\]]/);
    if (m) s = m[0];
  }
  return s;
}
