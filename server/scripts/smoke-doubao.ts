#!/usr/bin/env tsx
/**
 * One-off smoke test: hit Doubao via our brief-extract.ts code path.
 * Useful sanity check whenever the key or model id changes.
 */
import { config as dotenvConfig } from "dotenv";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const __dirname = dirname(fileURLToPath(import.meta.url));
dotenvConfig({ path: join(__dirname, "..", "..", ".env") });

import { extractBrief } from "../src/brief-extract.js";
import { isConfigured } from "../src/doubao.js";

const TEST_BRIEF = `玖月香水 6 月新品「锦鲤」上市。需要 5-10 个 18-30 岁一二线城市女性创作者。预算中等（10 万左右），偏好国风、新中式风格。希望以短视频为主，配 1 场直播种草。受众：对国货美妆有粘性。`;

async function main() {
  console.log("OPENAI_API_KEY present:", isConfigured());
  console.log("OPENAI_MODEL:", process.env.OPENAI_MODEL);
  console.log("OPENAI_MODEL_LITE:", process.env.OPENAI_MODEL_LITE);
  console.log("");
  console.log("Brief:");
  console.log(TEST_BRIEF);
  console.log("");
  const t0 = Date.now();
  const r = await extractBrief(TEST_BRIEF);
  const ms = Date.now() - t0;
  console.log(`Extracted in ${ms}ms (source=${r.source}):`);
  console.log(JSON.stringify(r, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
