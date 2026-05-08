# Agency Brain

抖音生态下面向 MCN / 品牌 / 创作者经纪公司的 AI 风险与匹配运营平台。

围绕五个核心模块：

1. **创作者风险榜** — 30 天指标合成 + 规则引擎打分，红/黄/绿三色榜单
2. **创作者详情** — 风险分构成、可操作建议、30 天趋势图
3. **品牌-达人 AI 匹配** — 粘贴 brief，Doubao 抽取要素 + pgvector 召回 + GMV 预估
4. **合同风险扫描** — 上传 PDF，Doubao reasoning 模型流式输出（SSE）高/中/低风险条款
5. **结算异常检测** — 周期对账，标红异常订单

---

## 技术栈

| 层 | 选型 |
|---|---|
| 前端 | React 18 · Vite · React Router · TanStack Query · Tailwind v4 · shadcn/ui · Tremor · Framer Motion |
| 后端 | Node 20 · Hono · TypeScript · `pg` · `jsonwebtoken` · `pdf-parse` |
| 数据库 | Postgres 16 + **pgvector** |
| AI | 火山方舟 Doubao Seed 2.0 (OpenAI 兼容接口)，pro / lite / reasoning 三档 |
| 数据源 | TikHub.io (公开 KOL 数据) — 可选 |
| 鉴权 | 自建 JWT + bcrypt（多租户 org_id 作用域） |

---

## 本地启动

```bash
# 1) Postgres + pgvector（端口 5433 避开本地常用 5432）
docker run -d --name agency-brain-postgres -p 5433:5432 \
  -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=agency_brain \
  pgvector/pgvector:pg16

# 2) 拷贝环境变量样例并填值
cp .env.example .env
# 编辑 .env，至少填 DATABASE_URL、JWT_SECRET、OPENAI_API_KEY（火山方舟）

# 3) 安装依赖
npm install

# 4) 迁移 + 灌种子数据
npm run db:migrate --workspace=server
npm run db:seed --workspace=server          # 200 个创作者
npm run db:seed-brands --workspace=server   # 5 个 demo 品牌
npm run db:synth-history --workspace=server # 合成 30 天指标
npm run db:score --workspace=server         # 规则引擎打风险分
npm run db:seed-settlements --workspace=server

# 5) 启动 dev
npm run dev   # web → http://localhost:5173, server → http://localhost:4000
```

可选：`npm run db:enrich-real --workspace=server` 用 TikHub 真实数据替换 50 个公开 KOL 桩。

---

## 5 分钟 Demo 路径

```
/                     落地页
  → 看 Demo Dashboard
/dashboard            4 个 KPI + 红/黄/绿三榜
  → 点红榜 #1
/creators/<id>        风险分、扣分原因、操作建议、30 天趋势
/brand                选品牌 → 粘 brief → AI 匹配 → top 20 + GMV 预估
/contracts            上传合同 PDF → SSE 流式风险条款（reasoning 模型 ~75s）
/settlements          异常订单红色标记
```

---

## 目录结构

```
agency-brain/
├── server/                  # Hono API
│   ├── src/
│   │   ├── index.ts         # 入口 + 路由挂载
│   │   ├── routes-*.ts      # creators / campaigns / contracts / auth / settlements
│   │   ├── auth.ts          # JWT + bcrypt
│   │   ├── doubao.ts        # 火山方舟客户端（含 reasoning 支持）
│   │   ├── tikhub.ts        # TikHub 抓数
│   │   ├── risk-score.ts    # 规则引擎
│   │   ├── match-engine.ts  # pgvector 召回 + GMV 估算
│   │   ├── contract-scan.ts # PDF → SSE 风险条款
│   │   └── brief-extract.ts # Brief LLM 抽取
│   └── scripts/             # migrate / seed / score / enrich
├── web/                     # Vite + React 前端
│   └── src/
│       ├── pages/           # Landing / Dashboard / Creator / Brand / Contracts / Settlements / Auth
│       ├── components/      # shadcn 组件
│       └── lib/             # api client / utils
├── migrations/              # 016 个 SQL 迁移（包含 pgvector 扩展、auth、多租户、业务表）
├── contracts/               # OpenAPI YAML 合约（每个 pack 一份）
├── src/                     # 11 个 pack 的可复用代码（auth / billing / multitenancy / files / 等）
├── .env.example
└── DEPLOY.md                # Vercel + Railway 部署详细步骤
```

---

## 部署

参见 [DEPLOY.md](./DEPLOY.md)：Vercel（web）+ Railway（server + Postgres-pgvector）。

---

## 已知 gap（hackathon 后续）

- pdfkit OCR 兜底（扫描件 PDF）
- 多组织切换器（schema 已支持多对多）
- 合同字节走 S3 presign（files-pack 已就位但未接线）
- Refresh token 轮换（当前 access token 7 天不轮换）
- 邮箱验证 / 找回密码邮件实际发送
- 公共接口 rate-limit（pack 已装但未挂到路由）

---

## License

私有项目，未授权请勿用于商业用途。
