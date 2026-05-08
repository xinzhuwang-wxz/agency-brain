/**
 * Brand brief → structured extraction.
 *
 * Two layers:
 *   1. Doubao Lite — when OPENAI_API_KEY is configured. JSON-schema
 *      response_format ensures we get parseable output. Lite model
 *      keeps cost ≤ $0.001 per call.
 *   2. Rule-based fallback — Chinese keyword dictionaries over the
 *      same 13-category taxonomy used by creators, with budget heuristics
 *      from currency / scale tokens. Always works, no API needed.
 *
 * Both paths produce the same shape so the matching engine doesn't care.
 */

import { completeLite, isConfigured as doubaoConfigured } from "./doubao.js";

export type BudgetBand = "low" | "mid" | "high" | "premium";

export type BriefExtraction = {
  category: string | null;
  target_audience: string | null;
  style_keywords: string[];
  budget_band: BudgetBand | null;
  deliverables: string[];
  source: "llm" | "rule";
};

// ---------------------------------------------------------------------------
// Rule-based fallback
// ---------------------------------------------------------------------------

const CATEGORY_DICT: Record<string, RegExp> = {
  美妆: /(美妆|彩妆|护肤|口红|香水|腮红|唇釉|底妆|防晒|面膜|精华|爽肤水)/,
  时尚: /(穿搭|时尚|潮流|搭配|包包|球鞋|首饰|项链|手表|服装|国风|汉服)/,
  美食: /(美食|餐饮|食品|燕麦|早餐|烘焙|火锅|奶茶|零食|饮料|生鲜)/,
  数码: /(数码|3c|测评|装机|手机|相机|配件|耳机|音响|摄影|笔记本|平板)/i,
  vlog: /(vlog|生活|日常|城市|打卡|周末|博主|生活方式)/i,
  健身: /(健身|瑜伽|跑步|运动|减脂|增肌|户外|攀岩|登山)/,
  教育: /(教育|考研|学习|英语|口语|课程|知识|财商|历史)/,
  母婴: /(母婴|育儿|宝宝|奶粉|辅食|尿不湿|孕妈|孩子|幼儿|早教)/,
  旅行: /(旅行|旅游|穷游|自驾|户外|目的地|海岛|国际|景点|攻略)/,
  三农: /(三农|农村|果园|乡村|田园|种植|养殖|农产品)/,
  剧情: /(剧情|搞笑|段子|短剧|短片|演员|演绎)/,
  汽车: /(汽车|新能源|车评|改装|电车|燃油|轿车|SUV)/,
};

const BUDGET_HEURISTICS: { regex: RegExp; band: BudgetBand }[] = [
  { regex: /(高端|premium|顶级|奢侈|百万)/i, band: "premium" },
  { regex: /(高预算|大预算|品牌大单|高客单)/, band: "high" },
  { regex: /(中预算|中等|中端|百万|十万)/, band: "mid" },
  { regex: /(实惠|低预算|入门|学生党|小单)/, band: "low" },
];

const STYLE_DICT: { word: string; aliases: RegExp }[] = [
  { word: "国风", aliases: /(国风|国潮|汉服|新中式)/ },
  { word: "极简", aliases: /(极简|性冷淡|高级感)/ },
  { word: "测评", aliases: /(测评|拆机|横评|对比)/ },
  { word: "vlog", aliases: /(vlog|日常|生活记录)/i },
  { word: "教程", aliases: /(教程|教学|攻略|手把手)/ },
  { word: "种草", aliases: /(种草|安利|推荐|好物)/ },
  { word: "测试", aliases: /(测试|实验|对比)/ },
  { word: "户外", aliases: /(户外|自驾|露营|徒步)/ },
  { word: "情感", aliases: /(情感|故事|治愈|温暖)/ },
];

const DELIVERABLE_DICT: { word: string; aliases: RegExp }[] = [
  { word: "短视频", aliases: /(短视频|视频)/ },
  { word: "直播", aliases: /(直播|开播|场观)/ },
  { word: "图文", aliases: /(图文|笔记|图集)/ },
  { word: "口播", aliases: /(口播|讲解|开箱)/ },
  { word: "种草贴", aliases: /(种草贴|种草|测评帖)/ },
];

export function extractByRule(briefText: string): BriefExtraction {
  let category: string | null = null;
  let bestHits = 0;
  for (const [cat, re] of Object.entries(CATEGORY_DICT)) {
    const matches = briefText.match(new RegExp(re.source, "g" + (re.flags.includes("i") ? "i" : "")));
    const n = matches?.length ?? 0;
    if (n > bestHits) {
      bestHits = n;
      category = cat;
    }
  }

  let budget_band: BudgetBand | null = null;
  for (const h of BUDGET_HEURISTICS) {
    if (h.regex.test(briefText)) { budget_band = h.band; break; }
  }
  if (!budget_band) {
    // Numerical heuristic: ¥xxx or xx 万
    const yuan = briefText.match(/(\d+(?:\.\d+)?)\s*(万|w)/i);
    if (yuan) {
      const v = parseFloat(yuan[1]!);
      budget_band =
        v < 5 ? "low" : v < 30 ? "mid" : v < 200 ? "high" : "premium";
    }
  }

  const style_keywords: string[] = [];
  for (const s of STYLE_DICT) {
    if (s.aliases.test(briefText)) style_keywords.push(s.word);
  }
  const deliverables: string[] = [];
  for (const d of DELIVERABLE_DICT) {
    if (d.aliases.test(briefText)) deliverables.push(d.word);
  }

  // Take up to first sentence/clause as audience proxy
  const audience =
    briefText.match(/受众[:：]\s*([^\n。]{4,80})/)?.[1] ??
    briefText.match(/目标人群[:：]\s*([^\n。]{4,80})/)?.[1] ??
    briefText.match(/(?:[一-龥]{2,8}女性|[一-龥]{2,8}男性|宝妈|白领|学生党|新中产|中产)/)?.[0] ??
    null;

  return {
    category,
    target_audience: audience,
    style_keywords,
    budget_band,
    deliverables,
    source: "rule",
  };
}

// ---------------------------------------------------------------------------
// LLM path
// ---------------------------------------------------------------------------

const LLM_SYSTEM = `你是中国 MCN 机构的 AI 项目经理。读取下面这份品牌投放 brief，输出 JSON：
{
  "category": "美妆|时尚|美食|数码|vlog|健身|教育|母婴|旅行|三农|剧情|汽车|其他",
  "target_audience": "<不超过 60 字的人群描述>",
  "style_keywords": ["...", "..."],   // 3-6 个，例如：国风、极简、测评、vlog、教程
  "budget_band": "low|mid|high|premium",
  "deliverables": ["短视频", "直播", "图文", ...]   // 出现的交付形式
}
- 严格 JSON，无 markdown
- 字段缺失则填 null（数组填空数组）`;

export async function extractByLLM(briefText: string): Promise<BriefExtraction | null> {
  if (!doubaoConfigured()) return null;
  try {
    const raw = await completeLite({
      system: LLM_SYSTEM,
      user: briefText,
      json: true,
      temperature: 0.2,
    });
    const parsed = JSON.parse(raw) as Partial<BriefExtraction>;
    return {
      category: parsed.category ?? null,
      target_audience: parsed.target_audience ?? null,
      style_keywords: Array.isArray(parsed.style_keywords) ? parsed.style_keywords : [],
      budget_band: (parsed.budget_band as BudgetBand) ?? null,
      deliverables: Array.isArray(parsed.deliverables) ? parsed.deliverables : [],
      source: "llm",
    };
  } catch (err) {
    console.warn(
      `[brief-extract] LLM extraction failed: ${err instanceof Error ? err.message : err}`,
    );
    return null;
  }
}

export async function extractBrief(briefText: string): Promise<BriefExtraction> {
  const llm = await extractByLLM(briefText);
  if (llm) return llm;
  return extractByRule(briefText);
}
