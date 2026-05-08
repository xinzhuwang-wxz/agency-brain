import { useState } from "react";
import { Link } from "react-router-dom";
import { Mail } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/components/ui/card";

export function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<
    | { kind: "idle" }
    | { kind: "submitting" }
    | { kind: "sent" }
    | { kind: "error"; msg: string }
  >({ kind: "idle" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: "submitting" });
    try {
      await api.forgotPassword(email);
      setStatus({ kind: "sent" });
    } catch (err) {
      setStatus({ kind: "error", msg: err instanceof Error ? err.message : "网络错误" });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-mesh px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" /> 忘记密码
          </CardTitle>
          <CardDescription>
            填入注册邮箱，我们生成一条重置链接（demo 模式：链接会出现在 server 控制台）
          </CardDescription>
        </CardHeader>
        {status.kind === "sent" ? (
          <CardContent className="space-y-4">
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm">
              <p className="font-medium text-emerald-900 mb-1">已发送重置链接</p>
              <p className="text-emerald-800 text-xs">
                如果该邮箱已注册，<strong>server 控制台</strong>会打印一条
                <code className="px-1">/reset-password?token=…</code> 链接。
                复制链接打开即可重置密码。
              </p>
            </div>
            <Button asChild variant="outline" className="w-full">
              <Link to="/login">返回登录</Link>
            </Button>
          </CardContent>
        ) : (
          <form onSubmit={onSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">注册邮箱</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@agency.com"
                />
              </div>
              {status.kind === "error" && (
                <p className="text-sm text-destructive">{status.msg}</p>
              )}
            </CardContent>
            <CardFooter className="flex flex-col space-y-3 items-stretch">
              <Button type="submit" disabled={status.kind === "submitting"} className="w-full">
                {status.kind === "submitting" ? "发送中…" : "发送重置链接"}
              </Button>
              <Link to="/login" className="text-xs text-muted-foreground text-center hover:text-primary">
                返回登录
              </Link>
            </CardFooter>
          </form>
        )}
      </Card>
    </div>
  );
}
