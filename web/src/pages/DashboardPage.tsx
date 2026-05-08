import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Card } from "@tremor/react";
import { Activity, AlertTriangle, ShieldCheck, TrendingUp } from "lucide-react";
import { api } from "@/lib/api";
import { CreatorListItem } from "@/components/CreatorListItem";
import { AppShell } from "@/components/AppShell";
import { CountUp } from "@/components/CountUp";
import { StaggerList, StaggerItem } from "@/components/StaggerList";
import { cn } from "@/lib/utils";

export function DashboardPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["leaderboard"],
    queryFn: () => api.leaderboard({ red: 3, yellow: 5, green: 5 }),
    refetchOnWindowFocus: false,
    staleTime: 60_000,
  });

  const totals = data?.totals ?? {};
  const total =
    (totals.red ?? 0) + (totals.yellow ?? 0) + (totals.green ?? 0);

  return (
    <AppShell active="ops">
      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
      >
        <h1 className="text-2xl md:text-3xl font-bold mb-1 tracking-tight">
          本月风险全景
        </h1>
        <p className="text-muted-foreground text-sm">
          扫一眼就知道下月该重点投谁、保谁、约谁谈话
        </p>
      </motion.section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <KpiCard
          label="创作者总数"
          value={total}
          note="活跃中"
          icon={<Activity className="h-4 w-4" />}
          tone="indigo"
          delay={0}
        />
        <KpiCard
          label="红榜（高风险）"
          value={totals.red ?? 0}
          note="需 1 周内介入"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone="red"
          delay={0.05}
        />
        <KpiCard
          label="黄榜（需观察）"
          value={totals.yellow ?? 0}
          note="2-4 周内复评"
          icon={<TrendingUp className="h-4 w-4" />}
          tone="yellow"
          delay={0.1}
        />
        <KpiCard
          label="绿榜（健康）"
          value={totals.green ?? 0}
          note="可加投"
          icon={<ShieldCheck className="h-4 w-4" />}
          tone="green"
          delay={0.15}
        />
      </section>

      {error && (
        <div className="text-sm text-destructive border border-destructive/30 rounded p-3">
          数据加载失败：{(error as Error).message}
        </div>
      )}

      {isLoading && <SkeletonLeaderboard />}

      {data && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <LeaderColumn
            title="🔴 红榜 · 高风险 Top 3"
            tone="red"
            hint="按风险分降序"
            items={data.red}
          />
          <LeaderColumn
            title="🟡 黄榜 · 需观察 Top 5"
            tone="yellow"
            hint="按风险分降序"
            items={data.yellow}
          />
          <LeaderColumn
            title="🟢 绿榜 · 本月增长前 5"
            tone="green"
            hint="按 7 日新增粉丝降序"
            items={data.green}
            className="lg:col-span-2"
          />
        </section>
      )}

      <footer className="pt-8 text-center text-xs text-muted-foreground">
        数据组合：5 hero (CSV 接入) · 50 真实公开 KOL (TikHub API 实拉) · 145 合成填充。
        <span className="text-amber-600 ml-1">UI 已标注 Demo 来源。</span>
      </footer>
    </AppShell>
  );
}

function KpiCard({
  label,
  value,
  note,
  icon,
  tone,
  delay,
}: {
  label: string;
  value: number;
  note: string;
  icon: React.ReactNode;
  tone: "indigo" | "red" | "yellow" | "green";
  delay: number;
}) {
  const styles = {
    indigo: { ring: "ring-indigo-200/70", text: "text-indigo-600", iconBg: "bg-indigo-100/70 text-indigo-600", glow: "glow-indigo" },
    red: { ring: "ring-red-200/70", text: "text-red-600", iconBg: "bg-red-100/70 text-red-600", glow: "glow-red" },
    yellow: { ring: "ring-amber-200/70", text: "text-amber-600", iconBg: "bg-amber-100/70 text-amber-600", glow: "glow-yellow" },
    green: { ring: "ring-emerald-200/70", text: "text-emerald-600", iconBg: "bg-emerald-100/70 text-emerald-600", glow: "glow-green" },
  }[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay }}
    >
      <Card className={`ring-1 ${styles.ring} relative overflow-hidden`}>
        <div className="flex items-start justify-between">
          <p className="text-xs text-muted-foreground">{label}</p>
          <span
            className={`h-7 w-7 rounded-md ${styles.iconBg} flex items-center justify-center`}
          >
            {icon}
          </span>
        </div>
        <p className={`mt-2 text-3xl md:text-4xl font-bold ${styles.text} tabular-nums`}>
          <CountUp value={value} />
        </p>
        <p className="text-xs text-muted-foreground mt-1">{note}</p>
      </Card>
    </motion.div>
  );
}

function LeaderColumn({
  title,
  tone,
  hint,
  items,
  className = "",
}: {
  title: string;
  tone: "red" | "yellow" | "green";
  hint: string;
  items: import("@/lib/api").LeaderboardItem[];
  className?: string;
}) {
  const border =
    tone === "red"
      ? "border-red-100"
      : tone === "yellow"
        ? "border-amber-100"
        : "border-emerald-100";
  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.2 }}
      className={cn(`rounded-xl border ${border} bg-background p-5 shadow-sm`, className)}
    >
      <div className="flex items-baseline justify-between mb-3">
        <h2 className="font-semibold">{title}</h2>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">
          该榜单本周暂无创作者
        </p>
      ) : (
        <StaggerList className="space-y-2">
          {items.map((it) => (
            <StaggerItem key={it.creator_id}>
              <CreatorListItem item={it} />
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </motion.div>
  );
}

function SkeletonLeaderboard() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className={cn(
            "rounded-xl border bg-background p-5 space-y-3",
            i === 2 && "lg:col-span-2",
          )}
        >
          <div className="h-4 w-1/3 bg-muted rounded animate-pulse" />
          {[0, 1, 2].map((j) => (
            <div
              key={j}
              className="flex items-center gap-3 p-2"
            >
              <div className="h-10 w-10 rounded-md bg-muted animate-pulse" />
              <div className="flex-1 space-y-2">
                <div className="h-3 w-1/2 bg-muted rounded animate-pulse" />
                <div className="h-3 w-1/3 bg-muted/70 rounded animate-pulse" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
