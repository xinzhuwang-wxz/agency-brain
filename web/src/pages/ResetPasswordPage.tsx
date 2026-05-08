import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { KeyRound } from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle,
} from "@/components/ui/card";

export function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [status, setStatus] = useState<
    | { kind: "idle" }
    | { kind: "submitting" }
    | { kind: "error"; msg: string }
    | { kind: "done" }
  >({ kind: "idle" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 12) {
      setStatus({ kind: "error", msg: "密码至少 12 位" });
      return;
    }
    if (password !== confirm) {
      setStatus({ kind: "error", msg: "两次输入不一致" });
      return;
    }
    setStatus({ kind: "submitting" });
    try {
      await api.resetPassword(token, password);
      setStatus({ kind: "done" });
      setTimeout(() => navigate("/login"), 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "网络错误";
      const friendly = msg.includes("invalid_or_expired_token")
        ? "链接已失效或被使用过，请重新发送"
        : msg;
      setStatus({ kind: "error", msg: friendly });
    }
  };

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-mesh">
        <p className="text-destructive">缺少 token 参数。</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-mesh px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-5 w-5" /> 重置密码
          </CardTitle>
          <CardDescription>设一个新密码（至少 12 位），登录会被全部踢下线</CardDescription>
        </CardHeader>
        {status.kind === "done" ? (
          <CardContent>
            <p className="text-sm text-emerald-700">密码已更新，正在跳转登录…</p>
          </CardContent>
        ) : (
          <form onSubmit={onSubmit}>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="password">新密码</Label>
                <Input
                  id="password" type="password" required minLength={12}
                  value={password} onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••" autoComplete="new-password"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="confirm">确认新密码</Label>
                <Input
                  id="confirm" type="password" required minLength={12}
                  value={confirm} onChange={(e) => setConfirm(e.target.value)}
                  placeholder="••••••••••••" autoComplete="new-password"
                />
              </div>
              {status.kind === "error" && (
                <p className="text-sm text-destructive">{status.msg}</p>
              )}
            </CardContent>
            <CardFooter className="flex flex-col space-y-3 items-stretch">
              <Button type="submit" disabled={status.kind === "submitting"} className="w-full">
                {status.kind === "submitting" ? "提交中…" : "保存新密码"}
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
