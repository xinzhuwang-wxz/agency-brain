import { useEffect, useRef, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, AlertTriangle, Sparkles, Brain, Quote, FileText } from "lucide-react";
import { api, riskClass, type RiskClause } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/AppShell";
import { ContractTextViewer } from "@/components/ContractTextViewer";
import { cn } from "@/lib/utils";

type ScanStatus =
  | { kind: "idle" }
  | { kind: "thinking"; sinceMs: number }
  | { kind: "streaming"; clauses: RiskClause[]; sinceMs: number }
  | { kind: "done"; clauses: RiskClause[]; overall: "low" | "medium" | "high"; model: string }
  | { kind: "error"; message: string };

export function ContractDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [params, setParams] = useSearchParams();
  const autoScan = params.get("autoScan") === "1";

  const docQ = useQuery({
    queryKey: ["contract", id],
    queryFn: () => api.getContract(id),
    enabled: !!id,
    refetchOnWindowFocus: false,
  });

  const [status, setStatus] = useState<ScanStatus>({ kind: "idle" });
  const [activeId, setActiveId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const triggeredRef = useRef(false);

  // Hydrate from latest_scan if it already exists
  useEffect(() => {
    if (status.kind !== "idle") return;
    const ls = docQ.data?.latest_scan;
    if (ls && ls.clauses?.length) {
      setStatus({
        kind: "done",
        clauses: ls.clauses,
        overall: ls.overall_risk,
        model: ls.model,
      });
    }
  }, [docQ.data, status.kind]);

  // Auto-scan on first load if ?autoScan=1
  useEffect(() => {
    if (!autoScan || triggeredRef.current) return;
    if (!docQ.data) return;
    if (docQ.data.latest_scan?.clauses?.length) return;
    triggeredRef.current = true;
    void startScan();
    setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoScan, docQ.data]);

  const startScan = async () => {
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const t0 = Date.now();
    setStatus({ kind: "thinking", sinceMs: 0 });

    // Poll wall clock for the thinking timer
    const tick = setInterval(() => {
      setStatus((cur) => {
        const ms = Date.now() - t0;
        if (cur.kind === "thinking") return { kind: "thinking", sinceMs: ms };
        if (cur.kind === "streaming")
          return { kind: "streaming", clauses: cur.clauses, sinceMs: ms };
        return cur;
      });
    }, 200);

    try {
      const res = await fetch(`/api/contract-docs/${id}/scan`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({}),
        signal: ctrl.signal,
      });
      if (!res.ok || !res.body) {
        throw new Error(`scan failed (${res.status})`);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      const clauses: RiskClause[] = [];
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        while (true) {
          const idx = buf.indexOf("\n\n");
          if (idx < 0) break;
          const chunk = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          let event = "message";
          let data = "";
          for (const line of chunk.split("\n")) {
            if (line.startsWith("event: ")) event = line.slice(7).trim();
            else if (line.startsWith("data: ")) data += line.slice(6);
          }
          if (event === "clause" && data) {
            try {
              const c = JSON.parse(data) as RiskClause;
              clauses.push(c);
              setStatus({
                kind: "streaming",
                clauses: [...clauses],
                sinceMs: Date.now() - t0,
              });
            } catch {}
          } else if (event === "summary" && data) {
            try {
              const sum = JSON.parse(data) as {
                overall_risk: "low" | "medium" | "high";
                model: string;
              };
              setStatus({
                kind: "done",
                clauses,
                overall: sum.overall_risk,
                model: sum.model,
              });
            } catch {}
          } else if (event === "error" && data) {
            const msg = (() => {
              try { return (JSON.parse(data) as { message?: string }).message ?? data; }
              catch { return data; }
            })();
            setStatus({ kind: "error", message: msg });
            return;
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string }).name === "AbortError") return;
      setStatus({
        kind: "error",
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      clearInterval(tick);
    }
  };

  useEffect(() => () => abortRef.current?.abort(), []);

  if (docQ.isLoading) {
    return (
      <AppShell active="contracts">
        <p className="text-muted-foreground text-sm">加载中…</p>
      </AppShell>
    );
  }
  if (docQ.error || !docQ.data) {
    return (
      <AppShell active="contracts">
        <p className="text-destructive text-sm">
          加载失败：{(docQ.error as Error)?.message ?? "未知"}
        </p>
      </AppShell>
    );
  }

  const { doc } = docQ.data;
  const clauses =
    status.kind === "streaming" || status.kind === "done"
      ? status.clauses
      : status.kind === "idle" && docQ.data.latest_scan?.clauses
        ? docQ.data.latest_scan.clauses
        : [];
  const overallTier =
    status.kind === "done"
      ? status.overall
      : docQ.data.latest_scan?.overall_risk ?? null;

  return (
    <AppShell active="contracts">
      <div className="flex items-center justify-between">
        <Button asChild variant="ghost" size="sm">
          <Link to="/contracts">
            <ArrowLeft className="h-4 w-4 mr-1" />
            返回合同列表
          </Link>
        </Button>
      </div>

      <motion.section
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="rounded-xl border bg-background p-5 shadow-sm"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-500" />
              {doc.title ?? "未命名合同"}
            </h1>
            <p className="text-xs text-muted-foreground mt-1">
              {doc.page_count ?? 0} 页 ·{" "}
              {doc.file_size_bytes ? `${(doc.file_size_bytes / 1024).toFixed(0)} KB` : ""}
              {" · 上传 "}
              {new Date(doc.created_at).toLocaleString()}
            </p>
          </div>
          {overallTier && (
            <motion.span
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: "spring", stiffness: 220, damping: 18 }}
              className={cn(
                "text-sm font-semibold px-3 py-1.5 rounded",
                riskClass(overallTier),
                overallTier === "high"
                  ? "glow-red"
                  : overallTier === "medium"
                    ? "glow-yellow"
                    : "glow-green",
              )}
            >
              整体{overallTier === "high" ? "高风险" : overallTier === "medium" ? "中风险" : "低风险"}
            </motion.span>
          )}
        </div>

        {status.kind === "idle" && clauses.length === 0 && (
          <Button onClick={startScan} className="mt-4 shadow-lg shadow-indigo-600/20">
            <Sparkles className="h-4 w-4 mr-1" />
            开始 AI 扫描
          </Button>
        )}
        {(status.kind === "idle" || status.kind === "done") && clauses.length > 0 && (
          <div className="flex items-center gap-3 mt-4 text-xs text-muted-foreground">
            <span>
              <span className="font-medium text-foreground">{clauses.length}</span>{" "}
              条风险条款
            </span>
            <span>·</span>
            <span>
              模型：
              <span className="text-[10px] bg-gradient-to-r from-indigo-500 to-fuchsia-500 text-white rounded px-1.5 py-0.5 ml-1">
                {status.kind === "done"
                  ? status.model
                  : docQ.data.latest_scan?.model ?? "?"}
              </span>
            </span>
            <Button onClick={startScan} variant="outline" size="sm">
              重新扫描
            </Button>
          </div>
        )}
      </motion.section>

      <AnimatePresence>
        {(status.kind === "thinking" || status.kind === "streaming") && (
          <motion.section
            key="thinking"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="rounded-xl border bg-gradient-to-r from-blue-50 via-indigo-50 to-violet-50 border-blue-200 p-5 flex items-center gap-3 shadow-sm"
          >
            <Brain className="h-5 w-5 text-blue-600 animate-pulse" />
            <div className="flex-1">
              <p className="text-sm font-medium text-blue-900">
                {status.kind === "thinking"
                  ? "AI 正在通读合同全文…"
                  : `已识别 ${status.clauses.length} 条风险，继续扫描中…`}
              </p>
              <p className="text-xs text-blue-700 mt-0.5">
                {(status.sinceMs / 1000).toFixed(1)} 秒
                {status.kind === "thinking" &&
                  " · Doubao Pro reasoning 模型先通读全文再 emit，约 50-60 秒"}
              </p>
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {status.kind === "error" && (
        <section className="rounded-xl border border-destructive/30 bg-destructive/5 p-5">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-5 w-5 text-destructive mt-0.5" />
            <div>
              <p className="text-sm font-medium text-destructive">
                扫描失败
              </p>
              <p className="text-xs text-destructive/80 mt-1">
                {status.message}
              </p>
            </div>
          </div>
        </section>
      )}

      {clauses.length > 0 && (
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-4">
          <div className="lg:col-span-3">
            <div className="text-xs font-semibold text-muted-foreground mb-2 px-1">
              📄 合同原文（颜色深浅 = 风险等级）
            </div>
            <ContractTextViewer
              text={doc.extracted_text ?? ""}
              clauses={clauses}
              activeId={activeId}
              onSnippetClick={(id) => setActiveId(id)}
            />
          </div>
          <div className="lg:col-span-2">
            <div className="text-xs font-semibold text-muted-foreground mb-2 px-1">
              ⚠️ 风险条款（点击 → 原文定位）
            </div>
            <div className="space-y-3 max-h-[calc(100vh-200px)] overflow-y-auto pr-1 [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:bg-slate-300 [&::-webkit-scrollbar-thumb]:rounded">
              {clauses.map((c, i) => (
                <ClauseCard
                  key={c.id ?? i}
                  c={c}
                  active={activeId === c.id}
                  onActivate={() => setActiveId(c.id)}
                  index={i}
                />
              ))}
            </div>
          </div>
        </section>
      )}
    </AppShell>
  );
}

function ClauseCard({
  c,
  active,
  onActivate,
  index,
}: {
  c: RiskClause;
  active: boolean;
  onActivate: () => void;
  index: number;
}) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: Math.min(index * 0.04, 0.4), duration: 0.35 }}
      onMouseEnter={onActivate}
      onClick={onActivate}
      className={cn(
        "rounded-xl border bg-background p-4 space-y-2.5 cursor-pointer transition-all",
        active
          ? "ring-2 ring-amber-400 shadow-md scale-[1.01]"
          : "hover:border-amber-300 hover:shadow-sm",
      )}
    >
      <div className="flex items-center gap-2 flex-wrap">
        <span
          className={cn(
            "text-[10px] font-semibold px-2 py-0.5 rounded uppercase tracking-wider",
            riskClass(c.risk_level),
            c.risk_level === "high"
              ? "glow-red"
              : c.risk_level === "medium"
                ? "glow-yellow"
                : "glow-green",
          )}
        >
          {c.risk_level === "high" ? "HIGH" : c.risk_level === "medium" ? "MED" : "LOW"}
        </span>
        <span className="text-xs font-medium">{c.category_label}</span>
        {c.id && (
          <span className="text-[10px] text-muted-foreground tabular-nums ml-auto">
            #{c.id}
          </span>
        )}
      </div>
      <blockquote className="text-xs pl-3 border-l-2 border-amber-400 bg-amber-50/40 py-1.5 pr-2 rounded-r line-clamp-3">
        <Quote className="h-3 w-3 text-amber-500 inline mr-1 mb-0.5" />
        {c.snippet}
      </blockquote>
      <p className="text-xs leading-relaxed">{c.explanation}</p>
      {c.suggestion && (
        <div className="rounded-md bg-emerald-50/60 border border-emerald-200 p-2 text-xs text-emerald-900 leading-relaxed">
          <span className="font-semibold text-emerald-700">谈判建议：</span>
          {c.suggestion}
        </div>
      )}
    </motion.div>
  );
}
