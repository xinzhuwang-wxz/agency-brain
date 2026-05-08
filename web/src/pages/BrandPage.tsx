import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Wand2, Sparkles, ExternalLink, Brain } from "lucide-react";
import { StaggerList, StaggerItem } from "@/components/StaggerList";
import {
  api,
  formatFollowers,
  sourceBadge,
  tierClass,
  type Brand,
  type BriefExtraction,
  type MatchCandidate,
  type MatchResult,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppShell } from "@/components/AppShell";
import { cn } from "@/lib/utils";

const SAMPLE_BRIEFS: Record<string, string> = {
  美妆: `玖月香水 6 月新品「锦鲤」上市。需要 5-10 个 18-30 岁一二线城市女性创作者。预算中等（10 万左右），偏好国风、新中式风格。希望以短视频为主，配 1 场直播种草。受众：对国货美妆有粘性。`,
  数码: `晨光数码新一代相机配件，需要专业测评类创作者，受众为 20-35 岁男性 3C 极客。预算 30 万。希望测评向的口播 + 横评内容，2 周内交付。`,
  食品饮料: `好麦多新品燕麦碗 6 月上线。目标：22-35 岁白领女性，注重健康早餐。预算 10 万左右。希望生活类 vlog 与美食教程切入，可配图文笔记。`,
  母婴: `贝贝佳新品婴幼儿辅食推广，目标 25-38 岁宝妈，二三线城市为主。预算偏低（3-5 万），需要实拍试吃 + 育儿场景。`,
  汽车: `极行者新能源轿车上市种草。受众：30-45 岁男性城市新中产，关注新能源。预算高端（百万级），希望专业车评 + 户外自驾内容。`,
};

export function BrandPage() {
  const brandsQ = useQuery({
    queryKey: ["brands"],
    queryFn: () => api.listBrands(),
  });
  const [selectedBrandId, setSelectedBrandId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [briefText, setBriefText] = useState("");
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [extracted, setExtracted] = useState<BriefExtraction | null>(null);

  const matchMut = useMutation({
    mutationFn: async () => {
      if (!selectedBrandId) throw new Error("请选择品牌");
      if (briefText.trim().length < 10) throw new Error("brief 太短");
      const created = await api.createCampaign({
        brand_id: selectedBrandId,
        title: title.trim() || null,
        brief_text: briefText,
      });
      setExtracted(created.extracted);
      const m = await api.matchCampaign(created.id, { top_k: 20 });
      return m;
    },
    onSuccess: (m) => setMatchResult(m),
  });

  const selectedBrand = brandsQ.data?.items.find(
    (b) => b.id === selectedBrandId,
  );

  return (
    <AppShell active="brand">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="text-2xl md:text-3xl font-bold mb-1 tracking-tight">
          品牌匹配
        </h1>
        <p className="text-muted-foreground text-sm">
          粘一份 brand brief → 30 秒出 top 20 匹配创作者 + 预测 GMV
        </p>
      </motion.section>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3">
          1. 选择品牌
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {brandsQ.isLoading && (
            <p className="text-sm text-muted-foreground">加载品牌中…</p>
          )}
          {brandsQ.data?.items.map((b) => (
            <BrandPill
              key={b.id}
              brand={b}
              active={b.id === selectedBrandId}
              onClick={() => {
                setSelectedBrandId(b.id);
                if (b.industry && SAMPLE_BRIEFS[b.industry]) {
                  setBriefText(SAMPLE_BRIEFS[b.industry]!);
                }
                setMatchResult(null);
                setExtracted(null);
              }}
            />
          ))}
        </div>
      </section>

      {selectedBrand && (
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">
            2. 输入 Brief
          </h2>
          <div className="rounded-xl border bg-background p-5 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="title">投放主题（可选）</Label>
              <Input
                id="title"
                placeholder="6 月新品锦鲤上新"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="brief">Brief 文本（自由格式中文）</Label>
                <span className="text-xs text-muted-foreground">
                  {briefText.length} 字
                </span>
              </div>
              <textarea
                id="brief"
                rows={6}
                value={briefText}
                onChange={(e) => setBriefText(e.target.value)}
                placeholder="例：6 月新品上市，预算 10 万，目标 18-30 岁女性，希望国风风格…"
                className="w-full rounded-md border border-input bg-background p-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setBriefText("");
                  setTitle("");
                  setMatchResult(null);
                  setExtracted(null);
                }}
              >
                清空
              </Button>
              <Button
                onClick={() => matchMut.mutate()}
                disabled={matchMut.isPending || briefText.trim().length < 10}
              >
                <Wand2 className="h-4 w-4 mr-1" />
                {matchMut.isPending ? "匹配中…" : "AI 匹配 Top 20"}
              </Button>
            </div>
            {matchMut.error && (
              <p className="text-sm text-destructive">
                {(matchMut.error as Error).message}
              </p>
            )}
          </div>
        </section>
      )}

      {extracted && (
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3">
            3. AI 抽取的结构化要素
            <span className="text-xs ml-2 px-1.5 py-0.5 border rounded">
              {extracted.source === "llm" ? "Doubao" : "规则兜底"}
            </span>
          </h2>
          <ExtractionGrid e={extracted} />
        </section>
      )}

      <AnimatePresence>
        {matchMut.isPending && (
          <motion.section
            key="matching"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-xl border bg-gradient-to-r from-indigo-50 via-violet-50 to-fuchsia-50 border-indigo-200 p-5 flex items-center gap-3 shadow-sm"
          >
            <Brain className="h-5 w-5 text-indigo-600 animate-pulse" />
            <div className="flex-1">
              <p className="text-sm font-medium text-indigo-900">
                AI 在抽取 brief 结构化要素…
              </p>
              <p className="text-xs text-indigo-700 mt-0.5">
                Doubao 解析 → 32 维向量召回 → 加权重排（约 15-25 秒）
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {matchResult && (
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-muted-foreground">
              4. 匹配结果（Top {matchResult.candidates.length}）
              <span className="ml-2 text-xs">
                · {matchResult.cached ? "缓存" : "实时计算"}
              </span>
            </h2>
            <span className="text-xs text-muted-foreground">
              排序：score 降序（audience 0.4 + style 0.3 + history 0.3）
            </span>
          </div>
          <StaggerList className="rounded-xl border bg-background divide-y overflow-hidden shadow-sm">
            {matchResult.candidates.map((c) => (
              <StaggerItem key={c.creator_id}>
                <CandidateRow c={c} />
              </StaggerItem>
            ))}
          </StaggerList>
        </section>
      )}
    </AppShell>
  );
}

function BrandPill({
  brand,
  active,
  onClick,
}: {
  brand: Brand;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <motion.button
      onClick={onClick}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      className={cn(
        "rounded-lg border bg-card p-3 text-left transition-all",
        active
          ? "ring-2 ring-primary border-primary shadow-md glow-indigo"
          : "hover:bg-accent hover:shadow-sm",
      )}
    >
      <div className="flex items-center gap-1.5">
        <span className="font-medium text-sm truncate">{brand.name}</span>
      </div>
      <div className="text-xs text-muted-foreground mt-1">
        {brand.industry ?? "未分类"} · {brand.budget_band ?? "?"}
      </div>
    </motion.button>
  );
}

function ExtractionGrid({ e }: { e: BriefExtraction }) {
  const cells: { label: string; value: React.ReactNode }[] = [
    { label: "品类", value: e.category ?? "-" },
    { label: "受众", value: e.target_audience ?? "-" },
    { label: "预算档位", value: e.budget_band ?? "-" },
    {
      label: "风格关键词",
      value: e.style_keywords.length
        ? e.style_keywords.join(" · ")
        : "-",
    },
    {
      label: "交付形式",
      value: e.deliverables.length ? e.deliverables.join(" · ") : "-",
    },
  ];
  return (
    <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {cells.map((c) => (
        <div key={c.label} className="rounded-lg border bg-background p-3">
          <dt className="text-xs text-muted-foreground">{c.label}</dt>
          <dd className="mt-1 font-medium text-sm">{c.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function CandidateRow({ c }: { c: MatchCandidate }) {
  return (
    <div className="flex items-start gap-4 p-4 hover:bg-accent/40 transition-colors">
      <div className="text-2xl font-bold text-muted-foreground tabular-nums w-8 text-center">
        {c.rank}
      </div>
      <div
        className={cn(
          "h-10 w-10 rounded-md flex items-center justify-center text-xs font-semibold shrink-0",
          c.tier ? tierClass(c.tier) : "bg-slate-200 text-slate-700",
        )}
        title={`risk score ${c.score.toFixed(2)}`}
      >
        {c.score.toFixed(2)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <Link
            to={`/creators/${c.creator_id}`}
            className="font-medium hover:underline truncate"
          >
            {c.handle}
          </Link>
          <span className="text-[10px] text-muted-foreground border rounded px-1.5 py-0.5">
            {sourceBadge(c.source)}
          </span>
          {c.category && (
            <span className="text-[10px] bg-secondary text-secondary-foreground rounded px-1.5 py-0.5">
              {c.category}
            </span>
          )}
        </div>
        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-2 flex-wrap">
          <span>{formatFollowers(c.followers)}</span>
          <span>·</span>
          <span>
            互动 {((c.avg_engagement_rate ?? 0) * 100).toFixed(2)}%
          </span>
          <span>·</span>
          <span>
            audience {(c.score_breakdown.audience_fit * 100).toFixed(0)}% / style{" "}
            {(c.score_breakdown.style_fit * 100).toFixed(0)}% / history{" "}
            {(c.score_breakdown.history_fit * 100).toFixed(0)}%
          </span>
        </div>
        <p className="text-sm mt-2 inline-flex items-start gap-1">
          <Sparkles className="h-3.5 w-3.5 mt-0.5 text-amber-500 shrink-0" />
          {c.rationale}
        </p>
      </div>
      <div className="text-right shrink-0 hidden sm:block">
        <p className="text-xs text-muted-foreground">预测 GMV</p>
        <p className="font-semibold text-sm whitespace-nowrap">
          ¥{formatYuan(c.gmv_estimate_range.low)} – {formatYuan(c.gmv_estimate_range.high)}
        </p>
        <Link
          to={`/creators/${c.creator_id}`}
          className="text-xs text-muted-foreground hover:text-primary inline-flex items-center mt-1"
        >
          查看详情 <ExternalLink className="h-3 w-3 ml-0.5" />
        </Link>
      </div>
    </div>
  );
}

function formatYuan(n: number): string {
  if (n >= 10_000) return `${(n / 10_000).toFixed(1)}万`;
  return n.toLocaleString();
}
