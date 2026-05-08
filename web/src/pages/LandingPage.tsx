import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Sparkles, ArrowRight, FileWarning, Zap, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CountUp } from "@/components/CountUp";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-mesh relative overflow-x-hidden">
      {/* Animated blobs in background */}
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 -left-24 h-96 w-96 rounded-full bg-indigo-300/30 blur-3xl animate-blob" />
        <div className="absolute top-1/2 -right-32 h-[28rem] w-[28rem] rounded-full bg-pink-300/30 blur-3xl animate-blob animation-delay-2" />
        <div className="absolute bottom-0 left-1/3 h-[26rem] w-[26rem] rounded-full bg-cyan-300/25 blur-3xl animate-blob animation-delay-4" />
      </div>

      <header className="relative">
        <div className="max-w-6xl mx-auto px-6 py-5 flex items-center justify-between">
          <Link to="/" className="font-semibold flex items-center gap-2">
            <span className="h-7 w-7 rounded-md bg-gradient-to-br from-indigo-500 via-fuchsia-500 to-cyan-500 flex items-center justify-center text-white text-sm">
              脑
            </span>
            经纪大脑 · Agency Brain
          </Link>
          <nav className="flex items-center gap-1">
            <Button asChild variant="ghost" size="sm">
              <Link to="/login">登录</Link>
            </Button>
            <Button asChild size="sm">
              <Link to="/register">注册</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="relative">
        {/* Hero */}
        <section className="max-w-6xl mx-auto px-6 pt-12 pb-20 md:pt-20 md:pb-28">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            className="max-w-3xl"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white/70 backdrop-blur border border-indigo-200 text-indigo-700 mb-6">
              <Sparkles className="h-3 w-3" />
              抖音 AI 创变者计划 2026 · 赛道二参赛项目
            </span>
            <h1 className="text-4xl md:text-6xl font-bold tracking-tight leading-[1.1]">
              MCN 机构的{" "}
              <span className="bg-gradient-to-r from-indigo-600 via-fuchsia-600 to-cyan-600 bg-clip-text text-transparent">
                AI 经纪大脑
              </span>
            </h1>
            <p className="mt-6 text-lg md:text-xl text-slate-600 leading-relaxed max-w-2xl">
              把运营总监每周{" "}
              <span className="font-semibold text-slate-900">20 小时</span> 的报表会，
              压缩成{" "}
              <span className="font-semibold text-slate-900">30 秒</span>
              一目了然。
              <br />
              基于字节自家 Doubao Seed 2.0 + 真实抖音创作者数据。
            </p>
            <div className="mt-10 flex flex-wrap items-center gap-3">
              <Button asChild size="lg" className="shadow-lg shadow-indigo-600/30 group">
                <Link to="/dashboard">
                  看 Demo Dashboard
                  <ArrowRight className="h-4 w-4 ml-1 group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline" className="bg-white/70 backdrop-blur">
                <Link to="/register">注册自己的机构</Link>
              </Button>
            </div>
            <p className="mt-4 text-xs text-slate-500">
              演示数据：5 hero · 50 真实公开 KOL（TikHub API 实拉） · 145 合成填充
            </p>
          </motion.div>
        </section>

        {/* Stat strip */}
        <section className="max-w-6xl mx-auto px-6 -mt-8 pb-12">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
            className="rounded-2xl border bg-white/70 backdrop-blur shadow-xl shadow-indigo-100/50 p-6 md:p-8 grid grid-cols-2 md:grid-cols-4 gap-6"
          >
            <Stat label="管理创作者" value={200} suffix="+" tone="indigo" />
            <Stat label="真实 Douyin KOL" value={50} tone="cyan" />
            <Stat label="月度结算异常" value={4} tone="amber" />
            <Stat
              label="合同风险条款"
              value={11}
              suffix=" 条 / 单"
              tone="fuchsia"
            />
          </motion.div>
        </section>

        {/* Feature grid */}
        <section className="max-w-6xl mx-auto px-6 pb-24">
          <motion.h2
            className="text-2xl md:text-3xl font-bold mb-3 text-center"
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
          >
            经纪老板每天要问的 3 个问题
          </motion.h2>
          <p className="text-center text-slate-600 mb-12">
            过去靠 Excel 加直觉。现在 AI 给答案 + 解释 + 行动建议。
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <FeatureCard
              tone="red"
              icon={<ShieldAlert className="h-5 w-5" />}
              title="谁要重点保？谁要砍？"
              body="Risk Score 把粉丝/互动/广告占比/活跃度合成 0-1 分。Doubao 给出三农、美妆等品类专属建议——不是规则告警，是真理解。"
              bullets={["红榜 22 个", "黄榜 41 个", "绿榜 137 个"]}
            />
            <FeatureCard
              tone="indigo"
              icon={<Zap className="h-5 w-5" />}
              title="品牌 brief 来了，谁最匹配？"
              body="自由文本 brief → Doubao 抽取结构化要素 → 32 维向量召回 → 加权重排 → Top 20 + GMV 区间 + 谈判理由。从 brief 到榜单 < 30 秒。"
              bullets={["5 个 demo 品牌", "10 个品类", "GMV 预测 [60% – 160%]"]}
            />
            <FeatureCard
              tone="amber"
              icon={<FileWarning className="h-5 w-5" />}
              title="合同有没有坑？"
              body="上传 PDF → pdf-parse → Doubao Pro 流式 SSE → 12 类风险条款 + 谈判建议。独家期 36 月、违约金 500 万、知产全归机构……"
              bullets={["12 类风险类目", "实时流式标注", "每条带建议谈判方向"]}
            />
          </div>
        </section>

        {/* CTA */}
        <section className="max-w-6xl mx-auto px-6 pb-24">
          <div className="rounded-3xl bg-gradient-to-br from-indigo-600 via-fuchsia-600 to-cyan-600 p-10 md:p-14 text-white text-center shadow-2xl shadow-fuchsia-200">
            <h2 className="text-3xl md:text-4xl font-bold mb-4">
              MCN 机构的 Cursor
            </h2>
            <p className="text-white/90 text-lg max-w-2xl mx-auto mb-8">
              ¥1,980/月起步 × 全国 5,000 家中型 MCN
              ＝¥10 亿 ARR 天花板
            </p>
            <Button
              asChild
              size="lg"
              variant="secondary"
              className="bg-white text-indigo-700 hover:bg-white/90 shadow-lg"
            >
              <Link to="/dashboard">
                进入演示
                <ArrowRight className="h-4 w-4 ml-1" />
              </Link>
            </Button>
          </div>
        </section>
      </main>

      <footer className="relative border-t border-slate-200/60 backdrop-blur py-6 text-center text-xs text-slate-500">
        © 2026 Agency Brain · 抖音 AI 创变者计划 2026 黑客松联赛 · 赛道二
      </footer>
    </div>
  );
}

function Stat({
  label,
  value,
  suffix,
  tone,
}: {
  label: string;
  value: number;
  suffix?: string;
  tone: "indigo" | "cyan" | "amber" | "fuchsia";
}) {
  const colorMap = {
    indigo: "text-indigo-600",
    cyan: "text-cyan-600",
    amber: "text-amber-600",
    fuchsia: "text-fuchsia-600",
  };
  return (
    <div>
      <p className={`text-3xl md:text-4xl font-bold ${colorMap[tone]}`}>
        <CountUp value={value} />
        {suffix && <span className="text-base ml-1 font-medium opacity-80">{suffix}</span>}
      </p>
      <p className="text-xs text-slate-500 mt-1">{label}</p>
    </div>
  );
}

function FeatureCard({
  tone,
  icon,
  title,
  body,
  bullets,
}: {
  tone: "red" | "indigo" | "amber";
  icon: React.ReactNode;
  title: string;
  body: string;
  bullets: string[];
}) {
  const styles = {
    red: { ring: "ring-red-100", iconBg: "bg-red-100 text-red-600", dot: "bg-red-500" },
    indigo: { ring: "ring-indigo-100", iconBg: "bg-indigo-100 text-indigo-600", dot: "bg-indigo-500" },
    amber: { ring: "ring-amber-100", iconBg: "bg-amber-100 text-amber-600", dot: "bg-amber-500" },
  }[tone];
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-10%" }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      className={`rounded-2xl bg-white/80 backdrop-blur p-6 ring-1 ${styles.ring} shadow-sm hover:shadow-xl transition-shadow`}
    >
      <div
        className={`h-10 w-10 rounded-lg ${styles.iconBg} flex items-center justify-center mb-4`}
      >
        {icon}
      </div>
      <h3 className="font-semibold text-lg mb-2">{title}</h3>
      <p className="text-sm text-slate-600 leading-relaxed mb-4">{body}</p>
      <ul className="space-y-1.5">
        {bullets.map((b) => (
          <li key={b} className="flex items-center gap-2 text-xs text-slate-700">
            <span className={`h-1.5 w-1.5 rounded-full ${styles.dot}`} />
            {b}
          </li>
        ))}
      </ul>
    </motion.div>
  );
}
