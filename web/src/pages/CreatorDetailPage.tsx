import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { AreaChart, BarChart } from "@tremor/react";
import { ArrowLeft, ExternalLink, Sparkles, AlertCircle } from "lucide-react";
import { StaggerList, StaggerItem } from "@/components/StaggerList";
import {
  api,
  formatFollowers,
  sourceBadge,
  tierClass,
  tierLabel,
  type Tier,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function CreatorDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const detailQ = useQuery({
    queryKey: ["creator", id],
    queryFn: () => api.getCreator(id),
    enabled: !!id,
  });
  const metricsQ = useQuery({
    queryKey: ["creator", id, "metrics"],
    queryFn: () => api.getMetrics(id),
    enabled: !!id,
  });

  if (detailQ.isLoading) {
    return (
      <Shell>
        <p className="text-muted-foreground text-sm">加载创作者数据…</p>
      </Shell>
    );
  }
  if (detailQ.error || !detailQ.data) {
    return (
      <Shell>
        <p className="text-destructive text-sm">
          加载失败：{(detailQ.error as Error)?.message ?? "unknown"}
        </p>
      </Shell>
    );
  }

  const { creator, latest_score } = detailQ.data;
  const metrics = metricsQ.data?.items ?? [];

  const tier: Tier | null = latest_score?.tier ?? null;
  const score = latest_score?.score ?? 0;

  // Build chart series
  const followerSeries = metrics.map((m) => ({
    date: m.captured_at.slice(5, 10),
    粉丝数: m.followers,
  }));
  const engagementSeries = metrics.map((m) => ({
    date: m.captured_at.slice(5, 10),
    互动率: Number((m.engagement_rate * 100).toFixed(2)),
  }));
  const adSeries = metrics.map((m) => ({
    date: m.captured_at.slice(5, 10),
    总贴: m.posts_30d,
    广告贴: m.ad_posts_30d ?? 0,
  }));

  return (
    <Shell>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Button asChild variant="ghost" size="sm">
            <Link to="/dashboard">
              <ArrowLeft className="h-4 w-4 mr-1" />
              返回 Dashboard
            </Link>
          </Button>
          {creator.douyin_url && (
            <Button asChild variant="outline" size="sm">
              <a
                href={creator.douyin_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center"
              >
                抖音主页
                <ExternalLink className="h-3 w-3 ml-1" />
              </a>
            </Button>
          )}
        </div>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="rounded-xl border bg-background p-6 flex items-start gap-6 shadow-sm"
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ delay: 0.1, type: "spring", stiffness: 200, damping: 18 }}
            className={cn(
              "h-24 w-24 rounded-xl flex flex-col items-center justify-center shrink-0",
              tier ? tierClass(tier) : "bg-slate-200 text-slate-700",
              tier === "red"
                ? "glow-red"
                : tier === "yellow"
                  ? "glow-yellow"
                  : tier === "green"
                    ? "glow-green"
                    : "",
            )}
          >
            <span className="text-3xl font-bold">
              {tier ? tierLabel(tier) : "?"}
            </span>
            <span className="text-xs mt-1 opacity-90">
              {score.toFixed(2)}
            </span>
          </motion.div>
          <div className="flex-1 space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-2xl font-bold">{creator.handle}</h1>
              <span className="text-xs border rounded px-2 py-0.5 text-muted-foreground">
                {sourceBadge(creator.source)}
              </span>
              {creator.category && (
                <span className="text-xs bg-secondary text-secondary-foreground rounded px-2 py-0.5">
                  {creator.category}
                </span>
              )}
            </div>
            {creator.notes && (
              <p className="text-sm text-muted-foreground line-clamp-2">
                {creator.notes}
              </p>
            )}
            <div className="flex items-center gap-6 pt-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">粉丝</p>
                <p className="font-semibold">
                  {formatFollowers(creator.followers)}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">平均互动率</p>
                <p className="font-semibold">
                  {(creator.avg_engagement_rate ?? 0) > 0
                    ? `${((creator.avg_engagement_rate ?? 0) * 100).toFixed(2)}%`
                    : "-"}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">模型</p>
                <p className="font-semibold text-xs">
                  {latest_score?.model ?? "-"}
                </p>
              </div>
            </div>
          </div>
        </motion.section>

        {latest_score && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="rounded-xl border bg-background p-5 shadow-sm">
              <h2 className="font-semibold mb-3 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-amber-500" />
                风险解释
                {latest_score.model?.startsWith("doubao") && (
                  <span className="text-[10px] bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white rounded px-1.5 py-0.5">
                    Doubao
                  </span>
                )}
              </h2>
              <StaggerList className="space-y-2">
                {latest_score.reasons.map((r, i) => (
                  <StaggerItem
                    key={i}
                    className="flex items-start gap-2 text-sm"
                  >
                    <span className="text-amber-500 mt-1 shrink-0">●</span>
                    <span>{r.text}</span>
                  </StaggerItem>
                ))}
              </StaggerList>
            </div>
            <div className="rounded-xl border bg-background p-5 shadow-sm">
              <h2 className="font-semibold mb-3 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-emerald-500" />
                建议行动
              </h2>
              <StaggerList className="space-y-2">
                {latest_score.actions.map((a, i) => (
                  <StaggerItem
                    key={i}
                    className="flex items-start gap-2 text-sm"
                  >
                    <span
                      className={cn(
                        "mt-1.5 inline-block h-2 w-2 rounded-full shrink-0",
                        a.priority === "high"
                          ? "bg-red-500 ring-2 ring-red-200"
                          : a.priority === "medium"
                            ? "bg-amber-500 ring-2 ring-amber-200"
                            : "bg-slate-400",
                      )}
                    />
                    <span>{a.text}</span>
                  </StaggerItem>
                ))}
              </StaggerList>
            </div>
          </section>
        )}

        <section className="rounded-xl border bg-background p-5 space-y-6 shadow-sm">
          <div>
            <h2 className="font-semibold mb-3">30 天粉丝趋势</h2>
            <AreaChart
              data={followerSeries}
              index="date"
              categories={["粉丝数"]}
              colors={["indigo"]}
              valueFormatter={(v) => formatFollowers(v)}
              showLegend={false}
              className="h-56"
            />
          </div>
          <div>
            <h2 className="font-semibold mb-3">30 天互动率（%）</h2>
            <AreaChart
              data={engagementSeries}
              index="date"
              categories={["互动率"]}
              colors={["amber"]}
              valueFormatter={(v) => `${v}%`}
              showLegend={false}
              className="h-44"
            />
          </div>
          <div>
            <h2 className="font-semibold mb-3">30 天发布与广告占比</h2>
            <BarChart
              data={adSeries}
              index="date"
              categories={["总贴", "广告贴"]}
              colors={["slate", "red"]}
              stack={false}
              showLegend
              className="h-44"
            />
          </div>
        </section>

        {latest_score?.feature_snapshot && (
          <section className="rounded-xl border bg-background p-5">
            <h2 className="font-semibold mb-3">特征快照（Risk Engine 输入）</h2>
            <FeatureGrid f={latest_score.feature_snapshot} />
          </section>
        )}
      </div>
    </Shell>
  );
}

function FeatureGrid({
  f,
}: {
  f: import("@/lib/api").RiskFeatureSnapshot;
}) {
  const cells: { label: string; value: string; tone?: "ok" | "warn" | "bad" }[] = [
    {
      label: "互动率趋势",
      value: `${f.engagement_trend_pct.toFixed(1)}%`,
      tone:
        f.engagement_trend_pct < -15
          ? "bad"
          : f.engagement_trend_pct < -5
            ? "warn"
            : "ok",
    },
    {
      label: "粉丝趋势",
      value: `${f.followers_trend_pct.toFixed(1)}%`,
      tone:
        f.followers_trend_pct < -5
          ? "bad"
          : f.followers_trend_pct < -2
            ? "warn"
            : "ok",
    },
    {
      label: "广告占比",
      value: `${(f.ad_density * 100).toFixed(0)}%`,
      tone: f.ad_density > 0.5 ? "bad" : f.ad_density > 0.3 ? "warn" : "ok",
    },
    {
      label: "发布频次",
      value: `${f.post_frequency.toFixed(2)} 条/天`,
      tone: f.post_frequency < 0.2 ? "bad" : f.post_frequency < 0.5 ? "warn" : "ok",
    },
    {
      label: "当前互动率",
      value: `${(f.engagement_level * 100).toFixed(2)}%`,
      tone:
        f.engagement_level < 0.01
          ? "bad"
          : f.engagement_level < 0.03
            ? "warn"
            : "ok",
    },
  ];
  return (
    <dl className="grid grid-cols-2 md:grid-cols-5 gap-3">
      {cells.map((c) => (
        <div key={c.label} className="rounded-lg border p-3">
          <dt className="text-xs text-muted-foreground">{c.label}</dt>
          <dd
            className={cn(
              "mt-1 font-semibold",
              c.tone === "bad" && "text-red-600",
              c.tone === "warn" && "text-amber-600",
              c.tone === "ok" && "text-emerald-600",
            )}
          >
            {c.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-background">
        <div className="max-w-5xl mx-auto px-6 py-4 flex items-center">
          <Link to="/" className="font-semibold text-lg">
            经纪大脑
          </Link>
        </div>
      </header>
      <main className="max-w-5xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
