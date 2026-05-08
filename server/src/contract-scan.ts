/**
 * Contract risk scanner — Doubao Pro stream → incrementally-parsed
 * RiskClause events.
 *
 * Output strategy: we ask the model to emit JSON Lines (one object per
 * line, no array wrapping, no markdown), so the streaming parser only
 * has to split chunks on newlines and JSON.parse each line. Robust
 * enough for the M4 demo; richer streaming-array parsing is M5+.
 *
 * If LLM is not configured, the caller can still hit the rule-based
 * fallback in `scanContractRule()` to get reasonable demo coverage.
 */

import { streamPro, completePro, isConfigured as doubaoConfigured } from "./doubao.js";
import { randomUUID } from "node:crypto";

export type RiskCategory =
  | "exclusivity"
  | "penalty"
  | "revenue_floor"
  | "exclusive_category"
  | "auto_renewal"
  | "ip_ownership"
  | "termination"
  | "confidentiality"
  | "non_compete"
  | "liability_cap"
  | "dispute_jurisdiction"
  | "other";

const CATEGORY_LABEL: Record<RiskCategory, string> = {
  exclusivity: "独家期",
  penalty: "违约金",
  revenue_floor: "保底 GMV",
  exclusive_category: "排他品类",
  auto_renewal: "续约自动",
  ip_ownership: "知产归属",
  termination: "解约条件",
  confidentiality: "保密义务",
  non_compete: "竞业限制",
  liability_cap: "责任上限",
  dispute_jurisdiction: "争议管辖",
  other: "其他",
};

export type RiskClause = {
  id: string;
  category: RiskCategory;
  category_label: string;
  risk_level: "low" | "medium" | "high";
  snippet: string;
  page?: number;
  explanation: string;
  suggestion?: string;
};

export type ScanEvent =
  | { type: "info"; message: string }
  | { type: "clause"; clause: RiskClause }
  | { type: "done"; model: string };

const SYSTEM_PROMPT = `你是中国 MCN 机构的 AI 法务，专门审阅创作者-机构 / 创作者-品牌签约合同。

任务：扫描合同全文，逐条标出对**创作者方/MCN 方**不利的风险条款。

输出格式（严格遵守）：
- 每条风险一个 JSON 对象，**逐行输出**（NDJSON，每行一个对象）
- 行间不要逗号、不要数组括号、不要 markdown、不要 \`\`\` 代码块
- 对象 schema：
  {
    "id": "<短编号 r1/r2/...>",
    "category": "<以下之一: exclusivity penalty revenue_floor exclusive_category auto_renewal ip_ownership termination confidentiality non_compete liability_cap dispute_jurisdiction other>",
    "risk_level": "<low|medium|high>",
    "snippet": "<合同里逐字摘录的原句，不要改写>",
    "explanation": "<中文解释为什么风险，要点不超过 80 字>",
    "suggestion": "<可选 中文谈判建议，不超过 60 字>"
  }
- 完成后单独一行写 "DONE"

风险判断要点：
- 独家期 > 1 年 / 违约金 > 月度收益 5 倍 / 保底无对等保护 / 排他品类范围过宽 / 自动续约无主动权 / 创作者所有原创内容知产归属机构 / 单方面解约权 / 终身保密无除外 / 竞业限制无补偿 / 责任上限对创作者过严 = 全部 high
- 标准合理条款不输出
- 至少输出 5 条，最多 15 条`;

const USER_PROMPT = (text: string) =>
  `合同全文（已 OCR 抽取，可能含格式残留）：\n\n${text}\n\n请按 NDJSON 格式逐行输出风险条款。最后单独一行 DONE。`;

export async function* scanContractStream(
  text: string,
): AsyncGenerator<ScanEvent, void, void> {
  if (!doubaoConfigured()) {
    yield { type: "info", message: "Doubao 未配置，使用规则兜底扫描" };
    yield* scanContractRule(text);
    yield { type: "done", model: "rule-only:no-llm-key" };
    return;
  }

  yield { type: "info", message: "调用 Doubao 流式扫描…" };
  // Truncate aggressive: contract PDFs can be long, but Doubao Pro context is plenty.
  // Keep first 60k chars to be safe.
  const trimmed = text.length > 60_000 ? text.slice(0, 60_000) : text;

  const seenIds = new Set<string>();
  let buffer = "";
  let emitted = 0;
  let done = false;
  let modelTag = process.env.OPENAI_MODEL ?? "doubao-seed-2-0-pro-260215";

  try {
    for await (const delta of streamPro({
      system: SYSTEM_PROMPT,
      user: USER_PROMPT(trimmed),
      temperature: 0.2,
    })) {
      buffer += delta;
      // Process all complete lines in the buffer
      let nl = buffer.indexOf("\n");
      while (nl >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        nl = buffer.indexOf("\n");
        if (!line) continue;
        if (/^DONE\b/i.test(line)) { done = true; break; }
        const parsed = parseClauseLine(line);
        if (parsed) {
          // De-dup by id
          if (parsed.id && seenIds.has(parsed.id)) continue;
          if (parsed.id) seenIds.add(parsed.id);
          else parsed.id = `r${++emitted}`;
          yield { type: "clause", clause: parsed };
        }
      }
      if (done) break;
    }
    // Flush any final unbuffered content as one more attempt
    const tail = buffer.trim();
    if (tail && !/^DONE\b/i.test(tail)) {
      const parsed = parseClauseLine(tail);
      if (parsed) {
        if (!parsed.id) parsed.id = `r${++emitted}`;
        if (!seenIds.has(parsed.id)) yield { type: "clause", clause: parsed };
      }
    }
  } catch (err) {
    yield {
      type: "info",
      message: `LLM 流式失败，降级规则模式：${err instanceof Error ? err.message : err}`,
    };
    yield* scanContractRule(text);
    modelTag = "rule-fallback-after-llm-error";
  }

  yield { type: "done", model: modelTag };
}

/** Parse a single NDJSON line into a RiskClause. Tolerates whitespace, trailing commas. */
function parseClauseLine(line: string): RiskClause | null {
  let s = line.trim();
  // Strip trailing commas
  if (s.endsWith(",")) s = s.slice(0, -1);
  // Strip array brackets if model used them
  if (s.startsWith("[")) s = s.slice(1).trim();
  if (s.endsWith("]")) s = s.slice(0, -1).trim();
  if (!s.startsWith("{") || !s.endsWith("}")) return null;

  let raw: Record<string, unknown>;
  try {
    raw = JSON.parse(s);
  } catch {
    return null;
  }

  const cat = String(raw.category ?? "other") as RiskCategory;
  const validCat = (CATEGORY_LABEL as Record<string, string>)[cat]
    ? cat
    : ("other" as RiskCategory);
  const risk = String(raw.risk_level ?? "medium");
  const validRisk = ["low", "medium", "high"].includes(risk)
    ? (risk as "low" | "medium" | "high")
    : "medium";

  return {
    id: String(raw.id ?? ""),
    category: validCat,
    category_label: CATEGORY_LABEL[validCat],
    risk_level: validRisk,
    snippet: String(raw.snippet ?? "").slice(0, 600),
    page: typeof raw.page === "number" ? raw.page : undefined,
    explanation: String(raw.explanation ?? "").slice(0, 400),
    suggestion: raw.suggestion ? String(raw.suggestion).slice(0, 280) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Rule-based fallback
// ---------------------------------------------------------------------------

const RULE_PATTERNS: {
  category: RiskCategory;
  pattern: RegExp;
  risk_level: "low" | "medium" | "high";
  template: (snippet: string) => { explanation: string; suggestion?: string };
}[] = [
  {
    category: "exclusivity",
    pattern: /独家(期|合作|签约)(?:为)?\s*(\d+)\s*(年|月)/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `独家期条款：${s.slice(0, 60)}。绑定时长过长会限制创作者发展机会。`,
      suggestion: "争取上限 12 个月，加退出窗口（每 6 月一次）",
    }),
  },
  {
    category: "penalty",
    pattern: /违约金[：:]?\s*(?:¥|￥)?\s*[\d,]+\s*(?:元|万)?/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `违约金条款：${s.slice(0, 60)}。需评估是否高于月度收益 5 倍。`,
      suggestion: "封顶为 3 个月分成额；分情形限定（重大违约才适用）",
    }),
  },
  {
    category: "revenue_floor",
    pattern: /(保底|保证)\s*(GMV|流水|收益|分成)\s*[\d,]+\s*(?:万|元)?/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `保底条款：${s.slice(0, 60)}。无对等保护时风险全在创作者身上。`,
      suggestion: "增加机构资源保底（流量扶持位、内部资源池）",
    }),
  },
  {
    category: "ip_ownership",
    pattern: /(知识产权|版权|著作权).{0,20}(归属|归).{0,10}(甲方|公司|机构|平台)/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `知产归属条款：${s.slice(0, 60)}。所有原创素材归机构会限制创作者带走作品。`,
      suggestion: "改为合作期间知产共有，期满归创作者；机构保留宣传使用权",
    }),
  },
  {
    category: "auto_renewal",
    pattern: /自动续(约|签|展期)|默认续约|未提前.{0,15}通知.{0,15}(续|延)/g,
    risk_level: "medium",
    template: (s) => ({
      explanation: `自动续约条款：${s.slice(0, 60)}。被动续签会让退出成本变高。`,
      suggestion: "改为期满需双方书面续签；增加 30 天异议窗口",
    }),
  },
  {
    category: "non_compete",
    pattern: /竞业(禁止|限制).{0,30}(无|不予|不支付)/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `竞业限制无补偿：${s.slice(0, 60)}。法律上一般要求支付补偿金。`,
      suggestion: "若坚持竞业，争取至少月薪 30% 补偿；不接受需删除",
    }),
  },
  {
    category: "termination",
    pattern: /(乙方|创作者).{0,10}(单方|不得|无权).{0,10}(解约|终止)/g,
    risk_level: "high",
    template: (s) => ({
      explanation: `单方解约权倾斜：${s.slice(0, 60)}。机构方有权单解、创作者无对等。`,
      suggestion: "对等化：双方均可在重大违约 / 30 日通知后解约",
    }),
  },
  {
    category: "exclusive_category",
    pattern: /(排他|独家)\s*(品类|品牌|行业).{0,30}/g,
    risk_level: "medium",
    template: (s) => ({
      explanation: `排他品类条款：${s.slice(0, 60)}。范围过宽会拒掉本可接的合作。`,
      suggestion: "把排他范围缩到具体竞品 SKU 而非整个品类",
    }),
  },
];

export async function* scanContractRule(
  text: string,
): AsyncGenerator<ScanEvent, void, void> {
  let counter = 0;
  for (const rule of RULE_PATTERNS) {
    const matches = [...text.matchAll(rule.pattern)];
    for (const m of matches.slice(0, 3)) {
      const snippet = m[0];
      const t = rule.template(snippet);
      counter++;
      yield {
        type: "clause",
        clause: {
          id: `r${counter}`,
          category: rule.category,
          category_label: CATEGORY_LABEL[rule.category],
          risk_level: rule.risk_level,
          snippet,
          explanation: t.explanation,
          suggestion: t.suggestion,
        },
      };
    }
  }
  if (counter === 0) {
    yield {
      type: "info",
      message: "规则模式未匹配任何风险条款；建议人工再读",
    };
  }
}

/** One-shot non-streaming variant for environments without SSE. */
export async function scanContract(text: string): Promise<{
  model: string;
  clauses: RiskClause[];
}> {
  const clauses: RiskClause[] = [];
  let model = "rule-only";
  for await (const evt of scanContractStream(text)) {
    if (evt.type === "clause") clauses.push(evt.clause);
    if (evt.type === "done") model = evt.model;
  }
  return { model, clauses };
}

/** Make TS aware that completePro is referenced for tree-shaking warnings. */
export const _doubaoConfiguredForTypeOnly = (): boolean =>
  typeof completePro === "function";
