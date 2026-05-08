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

type FormState = {
  name: string;
  email: string;
  password: string;
  org_name: string;
};

type RegisterStatus =
  | { kind: "idle" }
  | { kind: "submitting" }
  | { kind: "success"; userId: string; orgId: string }
  | { kind: "error"; message: string };

export function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    password: "",
    org_name: "",
  });
  const [status, setStatus] = useState<RegisterStatus>({ kind: "idle" });

  const onChange = (k: keyof FormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password.length < 12) {
      setStatus({ kind: "error", message: "密码至少 12 位" });
      return;
    }
    setStatus({ kind: "submitting" });
    try {
      const data = await api.register({
        name: form.name,
        email: form.email,
        password: form.password,
        org_name: form.org_name,
      });
      setStatus({ kind: "success", userId: data.user.id, orgId: data.org.id });
      setTimeout(() => navigate("/dashboard"), 800);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "网络错误";
      const friendly =
        msg.includes("email_taken")
          ? "该邮箱已注册，请直接登录"
          : msg.includes("invalid_input")
            ? "输入有误，密码至少 12 位"
            : msg;
      setStatus({ kind: "error", message: friendly });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-muted/30 px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>注册经纪大脑</CardTitle>
          <CardDescription>
            创建机构账号，开始管理你的创作者矩阵
          </CardDescription>
        </CardHeader>
        <form onSubmit={onSubmit}>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">你的姓名</Label>
              <Input
                id="name"
                required
                value={form.name}
                onChange={onChange("name")}
                placeholder="张运营"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">邮箱</Label>
              <Input
                id="email"
                type="email"
                required
                value={form.email}
                onChange={onChange("email")}
                placeholder="you@agency.com"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">密码（至少 12 位）</Label>
              <Input
                id="password"
                type="password"
                required
                minLength={12}
                value={form.password}
                onChange={onChange("password")}
                placeholder="••••••••••••"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org_name">机构名称</Label>
              <Input
                id="org_name"
                required
                value={form.org_name}
                onChange={onChange("org_name")}
                placeholder="璀璨星河 MCN"
              />
            </div>
            {status.kind === "error" && (
              <p className="text-sm text-destructive">{status.message}</p>
            )}
            {status.kind === "success" && (
              <p className="text-sm text-emerald-600">
                注册成功，正在进入控制台…
              </p>
            )}
          </CardContent>
          <CardFooter className="flex flex-col space-y-3 items-stretch">
            <Button
              type="submit"
              disabled={status.kind === "submitting"}
              className="w-full"
            >
              {status.kind === "submitting" ? "提交中…" : "创建账号"}
            </Button>
            <p className="text-xs text-muted-foreground text-center">
              已有账号？
              <Link to="/login" className="text-primary hover:underline ml-1">
                登录
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
}
