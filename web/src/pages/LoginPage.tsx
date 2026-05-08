import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Status =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "error"; message: string };

export function LoginPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [status, setStatus] = useState<Status>({ kind: "idle" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus({ kind: "submitting" });
    try {
      await api.login({ email, password });
      navigate("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "网络错误";
      const friendly =
        msg.includes("invalid_credentials")
          ? "邮箱或密码错误"
          : msg.includes("no_org_membership")
            ? "账号下没有机构，请联系管理员"
            : msg;
      setStatus({ kind: "error", message: friendly });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>登录经纪大脑</CardTitle>
          <CardDescription>用注册时的邮箱+密码登录</CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@agency.com"
                autoComplete="email"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">密码</Label>
              <Input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
              />
            </div>
            {status.kind === "error" && (
              <p className="text-sm text-destructive">{status.message}</p>
            )}
          </CardContent>
          <CardFooter className="flex flex-col space-y-3 items-stretch">
            <Button
              type="submit"
              disabled={status.kind === "submitting"}
              className="w-full"
            >
              {status.kind === "submitting" ? "登录中…" : "登录"}
            </Button>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <Link to="/register" className="hover:text-primary">
                没有账号？注册
              </Link>
              <Link to="/forgot-password" className="hover:text-primary">
                忘记密码？
              </Link>
              <Link to="/dashboard" className="hover:text-primary">
                先看 demo →
              </Link>
            </div>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
