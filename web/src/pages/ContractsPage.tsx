import { useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Upload, FileText, AlertTriangle } from "lucide-react";
import { api, riskClass } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/AppShell";
import { cn } from "@/lib/utils";

export function ContractsPage() {
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const listQ = useQuery({
    queryKey: ["contracts"],
    queryFn: () => api.listContracts(),
    refetchOnWindowFocus: false,
  });

  const onPick = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const r = await api.uploadContract(file, file.name.replace(/\.pdf$/i, ""));
      navigate(`/contracts/${r.id}?autoScan=1`);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUploading(false);
    }
  };

  return (
    <AppShell active="contracts">
      <section>
        <h1 className="text-2xl font-bold mb-1">合同风险扫描</h1>
        <p className="text-muted-foreground text-sm">
          上传 PDF → AI 流式标注风险条款 + 谈判建议
        </p>
      </section>

      <section className="rounded-xl border-2 border-dashed bg-background p-10 text-center">
        <input
          ref={inputRef}
          type="file"
          accept="application/pdf,.pdf"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onPick(f);
            e.target.value = "";
          }}
        />
        <div className="flex flex-col items-center gap-3">
          <Upload className="h-10 w-10 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">
            选择一份创作者-机构合同 PDF（≤ 10 MB，文本型 PDF）
          </p>
          <Button
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? "上传中…" : "选择 PDF 文件"}
          </Button>
          {error && (
            <p className="text-xs text-destructive max-w-md">{error}</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-sm font-semibold text-muted-foreground mb-3">
          已扫描合同
        </h2>
        <div className="rounded-xl border bg-background divide-y">
          {listQ.isLoading && (
            <p className="text-sm text-muted-foreground p-6 text-center">
              加载中…
            </p>
          )}
          {listQ.data?.items.length === 0 && (
            <p className="text-sm text-muted-foreground p-6 text-center">
              还没有上传过合同
            </p>
          )}
          {listQ.data?.items.map((c) => (
            <Link
              key={c.id}
              to={`/contracts/${c.id}`}
              className="flex items-center gap-4 p-4 hover:bg-accent transition-colors"
            >
              <FileText className="h-8 w-8 text-muted-foreground shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="font-medium truncate">{c.title ?? "未命名合同"}</p>
                <p className="text-xs text-muted-foreground mt-1">
                  {c.page_count ?? 0} 页 ·{" "}
                  {c.file_size_bytes ? `${(c.file_size_bytes / 1024).toFixed(0)} KB · ` : ""}
                  {new Date(c.created_at).toLocaleString()}
                </p>
              </div>
              <div className="text-right">
                {c.overall_risk ? (
                  <span
                    className={cn(
                      "text-xs px-2 py-1 rounded font-medium",
                      riskClass(c.overall_risk),
                    )}
                  >
                    {c.overall_risk === "high"
                      ? "高风险"
                      : c.overall_risk === "medium"
                        ? "中风险"
                        : "低风险"}
                    {c.clause_count != null ? ` · ${c.clause_count} 条` : ""}
                  </span>
                ) : c.status === "scanning" ? (
                  <span className="text-xs px-2 py-1 rounded bg-muted">
                    扫描中…
                  </span>
                ) : (
                  <span className="text-xs px-2 py-1 rounded bg-muted text-muted-foreground">
                    未扫描
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </section>
    </AppShell>
  );
}
