import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Card, CardContent, CardHeader, CardTitle,
} from "@/components/ui/card";

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [status, setStatus] = useState<
    | { kind: "loading" }
    | { kind: "ok" }
    | { kind: "fail"; msg: string }
  >({ kind: "loading" });

  useEffect(() => {
    if (!token) {
      setStatus({ kind: "fail", msg: "链接缺少 token 参数" });
      return;
    }
    api
      .verifyEmail(token)
      .then((r) => {
        if (r.verified) setStatus({ kind: "ok" });
        else setStatus({ kind: "fail", msg: "验证未通过" });
      })
      .catch((err) =>
        setStatus({
          kind: "fail",
          msg:
            err instanceof Error && err.message.includes("invalid_or_expired_token")
              ? "链接已失效或被使用过"
              : err instanceof Error ? err.message : "未知错误",
        }),
      );
  }, [token]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-mesh px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>邮箱验证</CardTitle>
        </CardHeader>
        <CardContent>
          {status.kind === "loading" && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              正在校验链接…
            </div>
          )}
          {status.kind === "ok" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-5 w-5" />
                <p className="text-sm font-medium">邮箱已验证</p>
              </div>
              <Button asChild className="w-full">
                <Link to="/dashboard">进入控制台</Link>
              </Button>
            </div>
          )}
          {status.kind === "fail" && (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-red-600">
                <XCircle className="h-5 w-5" />
                <p className="text-sm">{status.msg}</p>
              </div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/login">返回登录</Link>
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
