import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import {
  api,
  getCachedSession,
  getToken,
  setCachedSession,
  type SessionInfo,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type TabKey = "ops" | "brand" | "contracts" | "settlements";

export function AppShell({
  active,
  children,
}: {
  active: TabKey;
  children: React.ReactNode;
}) {
  const navigate = useNavigate();
  const [session, setSession] = useState<SessionInfo | null>(getCachedSession());

  useEffect(() => {
    if (!getToken()) return; // demo mode — no need to fetch /auth/me
    api
      .me()
      .then((s) => {
        setSession(s);
        setCachedSession(s);
      })
      .catch(() => {
        // token invalid — already cleared by api client
        setSession(null);
        setCachedSession(null);
      });
  }, []);

  const onLogout = () => {
    api.logout();
    setSession(null);
    navigate("/");
  };

  return (
    <div className="min-h-screen bg-muted/20">
      <header className="border-b bg-background sticky top-0 z-30 backdrop-blur supports-[backdrop-filter]:bg-background/85">
        <div className="max-w-7xl mx-auto px-6 py-3 flex items-center justify-between gap-4">
          <Link to="/" className="font-semibold whitespace-nowrap">
            经纪大脑 · Agency Brain
          </Link>
          <nav className="flex items-center gap-1 flex-wrap">
            <Tab to="/dashboard" current={active === "ops"}>
              运营总监视角
            </Tab>
            <Tab to="/brand" current={active === "brand"}>
              品牌部门视角
            </Tab>
            <Tab to="/contracts" current={active === "contracts"}>
              合同
            </Tab>
            <Tab to="/settlements" current={active === "settlements"}>
              结算
            </Tab>
          </nav>
          <div className="flex items-center gap-2">
            {session ? (
              <>
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-medium leading-tight">
                    {session.org.name}
                  </p>
                  <p className="text-[10px] text-muted-foreground leading-tight">
                    {session.user.name ?? session.user.email}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onLogout}
                  title="退出登录"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              </>
            ) : (
              <>
                <span className="text-xs text-muted-foreground border rounded px-2 py-0.5">
                  Demo · 璀璨星河 MCN
                </span>
                <Button asChild size="sm" variant="outline">
                  <Link to="/login">登录</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-6 py-8 space-y-8">{children}</main>
    </div>
  );
}

function Tab({
  to,
  current,
  children,
}: {
  to: string;
  current: boolean;
  children: React.ReactNode;
}) {
  return (
    <NavLink
      to={to}
      className={cn(
        "px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
        current
          ? "bg-primary text-primary-foreground"
          : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {children}
    </NavLink>
  );
}
