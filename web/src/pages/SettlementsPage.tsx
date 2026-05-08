import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { Card } from "@tremor/react";
import { api, formatFollowers, type SettlementRow } from "@/lib/api";
import { AppShell } from "@/components/AppShell";
import { cn } from "@/lib/utils";

function formatYuan(n: number): string {
  if (n >= 10_000) return `¥${(n / 10_000).toFixed(1)}万`;
  return `¥${n.toLocaleString()}`;
}

function formatMonth(m: string): string {
  return m.slice(0, 7);
}

export function SettlementsPage() {
  const [month, setMonth] = useState<string | null>(null);

  const q = useQuery({
    queryKey: ["settlements", month],
    queryFn: () => api.listSettlements(month ?? undefined),
  });

  const data = q.data;

  const anomalies = (data?.items ?? []).filter((r) => r.anomaly_score != null);
  const normal = (data?.items ?? []).filter((r) => r.anomaly_score == null);

  return (
    <AppShell active="settlements">
      <section>
        <h1 className="text-2xl font-bold mb-1">月度结算与异常</h1>
        <p className="text-muted-foreground text-sm">
          AI 自动标红 z-score &gt; 1.5 的异常单，财务对账提速一周
        </p>
      </section>

      <section className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs text-muted-foreground">本月结算行数</p>
          <p className="mt-1 text-3xl font-bold">{data?.summary.total ?? "-"}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {month ?? data?.month ? formatMonth(month ?? data!.month!) : ""}
          </p>
        </Card>
        <Card className={cn(anomalies.length > 0 && "ring-1 ring-amber-200")}>
          <p className="text-xs text-muted-foreground">检出异常</p>
          <p
            className={cn(
              "mt-1 text-3xl font-bold",
              anomalies.length > 0 ? "text-amber-600" : "",
            )}
          >
            {data?.summary.anomalies ?? "-"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">需财务核查</p>
        </Card>
        <Card>
          <p className="text-xs text-muted-foreground">本月分成总额</p>
          <p className="mt-1 text-3xl font-bold">
            {data ? formatYuan(data.summary.total_amount) : "-"}
          </p>
          <p className="text-xs text-muted-foreground mt-1">单月汇总</p>
        </Card>
        <Card>
          <p className="text-xs text-muted-foreground">月份</p>
          <select
            className="mt-1 w-full rounded-md border border-input bg-background px-2 py-1 text-sm"
            value={month ?? data?.month ?? ""}
            onChange={(e) => setMonth(e.target.value || null)}
          >
            {(data?.months ?? []).map((m) => (
              <option key={m} value={m}>
                {formatMonth(m)}
              </option>
            ))}
          </select>
        </Card>
      </section>

      {anomalies.length > 0 && (
        <section>
          <h2 className="text-sm font-semibold text-muted-foreground mb-3 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" />
            🚨 异常单（{anomalies.length}）—— 按 z-score 降序
          </h2>
          <div className="rounded-xl border bg-background divide-y">
            {anomalies.map((r) => (
              <SettlementRowDisplay key={r.id} row={r} highlight />
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3">
          常规结算（{normal.length}）
        </h2>
        <div className="rounded-xl border bg-background divide-y">
          {q.isLoading && (
            <p className="p-6 text-center text-sm text-muted-foreground">加载中…</p>
          )}
          {normal.slice(0, 30).map((r) => (
            <SettlementRowDisplay key={r.id} row={r} />
          ))}
          {normal.length > 30 && (
            <p className="p-3 text-center text-xs text-muted-foreground">
              另有 {normal.length - 30} 行未展示
            </p>
          )}
        </div>
      </section>
    </AppShell>
  );
}

function SettlementRowDisplay({
  row,
  highlight = false,
}: {
  row: SettlementRow;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-start gap-4 p-4",
        highlight && "bg-amber-50/40",
      )}
    >
      <div className="text-xs text-muted-foreground tabular-nums shrink-0 w-16">
        {formatMonth(row.month)}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <Link
            to={`/creators/${row.creator_id}`}
            className="font-medium hover:underline truncate"
          >
            {row.handle}
          </Link>
          {row.category && (
            <span className="text-[10px] bg-secondary text-secondary-foreground rounded px-1.5 py-0.5">
              {row.category}
            </span>
          )}
          {row.tier && (
            <span
              className={cn(
                "text-[10px] rounded px-1.5 py-0.5 font-medium",
                row.tier === "red"
                  ? "bg-red-100 text-red-700"
                  : row.tier === "yellow"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-emerald-100 text-emerald-700",
              )}
            >
              {row.tier === "red" ? "红" : row.tier === "yellow" ? "黄" : "绿"}
            </span>
          )}
        </div>
        {row.anomaly_explanation && (
          <p className="text-sm mt-1 text-amber-900 flex items-start gap-1">
            <AlertTriangle className="h-3.5 w-3.5 mt-0.5 text-amber-500 shrink-0" />
            {row.anomaly_explanation}
          </p>
        )}
      </div>
      <div className="text-right">
        <p
          className={cn(
            "font-semibold whitespace-nowrap",
            highlight ? "text-amber-700" : "",
          )}
        >
          {formatYuan(row.amount_yuan)}
        </p>
        {row.anomaly_score != null && (
          <p className="text-[10px] text-muted-foreground tabular-nums">
            z={row.anomaly_score.toFixed(2)}
          </p>
        )}
      </div>
    </div>
  );
}
