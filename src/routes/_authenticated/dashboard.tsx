import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownRight, ArrowUpRight, Calendar, PiggyBank, Sparkles, Target,
  Wallet, Loader2, RefreshCw, Gauge,
} from "lucide-react";
import {
  Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Legend,
} from "recharts";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useAppData } from "@/lib/data";
import { firstOfMonth, formatCurrency, formatCompact, greetingFor } from "@/lib/format";
import { useCurrency } from "@/lib/currency";
import { generateInsights } from "@/lib/ai.functions";
import { AnimatedNumber } from "@/components/animated-number";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — Vault" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user, isGuest, guestUser } = useAuth();
  const { expenses, incomes, budgets, bills, categories, loading } = useAppData();
  const { currency } = useCurrency();
  const [profile, setProfile] = useState<{ monthly_income: number; monthly_budget: number; monthly_savings_goal: number; current_savings: number; currency: string }>({
    monthly_income: 0, monthly_budget: 0, monthly_savings_goal: 0, current_savings: 0, currency: "USD",
  });

  useEffect(() => {
    (async () => {
      if (isGuest) {
        const p = guestStore.readProfile();
        setProfile({ monthly_income: p.monthly_income, monthly_budget: p.monthly_budget, monthly_savings_goal: p.monthly_savings_goal, current_savings: p.current_savings, currency: p.currency });
      } else if (user) {
        const { data } = await supabase.from("profiles").select("monthly_income, monthly_budget, monthly_savings_goal, current_savings, currency").eq("id", user.id).maybeSingle();
        if (data) setProfile({
          monthly_income: Number(data.monthly_income ?? 0),
          monthly_budget: Number(data.monthly_budget ?? 0),
          monthly_savings_goal: Number(data.monthly_savings_goal ?? 0),
          current_savings: Number(data.current_savings ?? 0),
          currency: data.currency ?? "USD",
        });
      }
    })();
  }, [user, isGuest]);

  const name = user?.user_metadata?.display_name || user?.email?.split("@")[0] || guestUser?.display_name || "there";
  const currency = profile.currency || "USD";

  const now = new Date();
  const startMonth = firstOfMonth(now);

  const monthExpenses = expenses.filter((e) => e.occurred_on >= startMonth);
  const monthIncomes = incomes.filter((i) => i.occurred_on >= startMonth);
  const totalIncome = Math.max(profile.monthly_income, monthIncomes.reduce((s, i) => s + Number(i.amount), 0));
  const trackedIncome = monthIncomes.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpense = monthExpenses.reduce((s, i) => s + Number(i.amount), 0);
  const savings = totalIncome - totalExpense;
  const categoryBudget = budgets.filter((b) => b.month === startMonth).reduce((s, b) => s + Number(b.amount), 0);
  const totalBudget = profile.monthly_budget > 0 ? profile.monthly_budget : categoryBudget;
  const budgetRemaining = Math.max(0, totalBudget - totalExpense);
  const budgetPct = totalBudget > 0 ? (totalExpense / totalBudget) * 100 : 0;
  const overBudget = budgetPct > 100;
  const savingsProgress = profile.monthly_savings_goal > 0 ? Math.min(100, (Math.max(0, savings) / profile.monthly_savings_goal) * 100) : 0;
  const balance = profile.current_savings + trackedIncome - expenses.reduce((s, e) => s + Number(e.amount), 0);


  // Financial Health Score (0–100)
  const savingsRate = totalIncome > 0 ? Math.max(0, savings) / totalIncome : 0;
  const budgetAdherence = totalBudget > 0 ? Math.min(1, Math.max(0, 1 - Math.max(0, totalExpense - totalBudget) / totalBudget)) : 0.5;
  const activity = Math.min(1, monthExpenses.length / 15);
  const healthScore = Math.round((savingsRate * 55 + budgetAdherence * 30 + activity * 15) * 100) / 1;
  const healthLabel = healthScore >= 80 ? "Excellent" : healthScore >= 60 ? "Great" : healthScore >= 40 ? "Fair" : "Needs work";

  // Monthly trend (last 6 months)
  const monthly = useMemo(() => {
    const out: Array<{ month: string; income: number; expense: number }> = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleString(undefined, { month: "short" });
      const income = incomes.filter((x) => x.occurred_on.startsWith(key)).reduce((s, x) => s + Number(x.amount), 0);
      const expense = expenses.filter((x) => x.occurred_on.startsWith(key)).reduce((s, x) => s + Number(x.amount), 0);
      out.push({ month: label, income, expense });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomes, expenses]);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    monthExpenses.forEach((e) => {
      const cat = categories.find((c) => c.id === e.category_id);
      const name = cat?.name ?? "Uncategorized";
      map.set(name, (map.get(name) ?? 0) + Number(e.amount));
    });
    return Array.from(map.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [monthExpenses, categories]);

  const pieColors = ["oklch(0.75 0.22 285)","oklch(0.75 0.18 155)","oklch(0.8 0.17 80)","oklch(0.72 0.22 25)","oklch(0.72 0.17 235)","oklch(0.78 0.2 335)"];

  const upcomingBills = bills.filter((b) => !b.is_paid && b.due_date >= new Date().toISOString().slice(0, 10)).slice(0, 4);
  const recent = expenses.slice(0, 6);

  // AI Insight
  const [insight, setInsight] = useState<{ headline: string; summary: string; tips: string[] } | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  async function loadInsight() {
    if (isGuest) { toast.info("Sign in to unlock AI insights."); return; }
    setAiLoading(true);
    try {
      const res = await generateInsights({
        data: {
          currency, totals: { income: totalIncome, expense: totalExpense, savings },
          byCategory: byCategory.slice(0, 6),
          monthly,
        },
      });
      setInsight({ headline: res.headline, summary: res.summary, tips: res.tips });
    } catch (err: any) { toast.error(err.message ?? "Insight failed"); }
    finally { setAiLoading(false); }
  }

  if (loading) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{greetingFor(name)}</p>
          <h1 className="font-display text-3xl md:text-4xl font-bold">Your financial pulse</h1>
        </div>
        <div className="text-sm text-muted-foreground flex items-center gap-2">
          <Calendar className="h-4 w-4" />
          {new Date().toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        <StatCard title="Monthly Income" value={totalIncome} currency={currency} icon={ArrowUpRight} gradient="gradient-success" emoji="💰" />
        <StatCard title="Total Expenses" value={totalExpense} currency={currency} icon={ArrowDownRight} gradient="gradient-danger" emoji="💸" />
        <StatCard title="Remaining Balance" value={balance} currency={currency} icon={Wallet} gradient="gradient-primary" emoji="🏦" />
        <StatCard title="Savings Progress" value={Math.max(0, savings)} currency={currency} icon={PiggyBank} gradient={savings >= 0 ? "gradient-info" : "gradient-warning"} emoji="📈" hint={profile.monthly_savings_goal > 0 ? `${savingsProgress.toFixed(0)}% of goal` : undefined} />
        <StatCard title="Budget Remaining" value={budgetRemaining} currency={currency} icon={Target} gradient={overBudget ? "gradient-danger" : "gradient-success"} emoji="🎯" hint={totalBudget > 0 ? `${budgetPct.toFixed(0)}% used` : "Set a budget"} />
        <StatCard title="Health Score" value={healthScore} format={(n) => `${Math.round(n)}`} icon={Gauge} gradient="gradient-primary" emoji="⭐" hint={healthLabel} />
      </div>

      {/* Budget tracker */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass rounded-3xl p-6 shadow-md">
          <div className="flex items-center justify-between mb-2">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Monthly Budget</p>
              <h3 className="font-display text-xl font-bold">Tracker</h3>
            </div>
            <Target className={`h-5 w-5 ${overBudget ? "text-destructive" : "text-primary-glow"}`} />
          </div>
          <div className="flex items-center justify-center py-2">
            <BudgetRing pct={budgetPct} over={overBudget} />
          </div>
          <div className="grid grid-cols-2 gap-2 text-center mt-2">
            <MetricPill label="Used" value={formatCurrency(totalExpense, currency)} />
            <MetricPill label="Remaining" value={formatCurrency(budgetRemaining, currency)} />
          </div>
          {totalBudget === 0 && (
            <p className="text-xs text-muted-foreground text-center mt-3">Set a monthly budget in <span className="text-primary-glow">Financial Settings</span>.</p>
          )}
        </div>

        {/* Health Score */}
        <div className="glass rounded-3xl p-6 shadow-md lg:col-span-1">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Financial Health</p>
              <h3 className="font-display text-xl font-bold">Score</h3>
            </div>
            <Target className="h-5 w-5 text-primary-glow" />
          </div>
          <div className="mt-4 flex items-center justify-center">
            <HealthRing value={healthScore} />
          </div>
          <p className="mt-3 text-center text-sm font-medium text-primary-glow">{healthLabel}</p>
          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <MetricPill label="Savings" value={`${(savingsRate * 100).toFixed(0)}%`} />
            <MetricPill label="Budget" value={`${(budgetAdherence * 100).toFixed(0)}%`} />
            <MetricPill label="Activity" value={`${(activity * 100).toFixed(0)}%`} />
          </div>
        </div>

        {/* Income vs Expense Chart */}
        <div className="glass rounded-3xl p-6 shadow-md lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Trend</p>
              <h3 className="font-display text-xl font-bold">Income vs Expense</h3>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthly} margin={{ top: 10, right: 10, bottom: 0, left: -10 }}>
                <defs>
                  <linearGradient id="gInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.7 0.18 155)" stopOpacity={0.6}/>
                    <stop offset="100%" stopColor="oklch(0.7 0.18 155)" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="gExp" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="oklch(0.7 0.22 285)" stopOpacity={0.6}/>
                    <stop offset="100%" stopColor="oklch(0.7 0.22 285)" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0.02 265 / 0.15)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" tickFormatter={(v) => formatCompact(v, currency)} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatCurrency(v, currency)} />
                <Area type="monotone" dataKey="income" stroke="oklch(0.7 0.18 155)" fill="url(#gInc)" strokeWidth={2} />
                <Area type="monotone" dataKey="expense" stroke="oklch(0.75 0.22 285)" fill="url(#gExp)" strokeWidth={2} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Category Pie */}
        <div className="glass rounded-3xl p-6 shadow-md lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">This month</p>
              <h3 className="font-display text-xl font-bold">Spending by category</h3>
            </div>
          </div>
          {byCategory.length === 0 ? (
            <EmptyState title="No expenses yet" subtitle="Add your first expense to see the breakdown." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={byCategory.slice(0, 6)} dataKey="amount" nameKey="name" innerRadius={60} outerRadius={90} paddingAngle={3}>
                      {byCategory.slice(0, 6).map((_, i) => (<Cell key={i} fill={pieColors[i % pieColors.length]} />))}
                    </Pie>
                    <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatCurrency(v, currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2">
                {byCategory.slice(0, 6).map((c, i) => (
                  <div key={c.name} className="flex items-center gap-3 text-sm">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: pieColors[i % pieColors.length] }} />
                    <span className="flex-1 truncate">{c.name}</span>
                    <span className="font-semibold">{formatCurrency(c.amount, currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* AI Insight */}
        <div className="glass rounded-3xl p-6 shadow-md relative overflow-hidden">
          <div className="absolute -top-10 -right-10 h-32 w-32 rounded-full gradient-primary opacity-30 blur-2xl" />
          <div className="relative">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-primary-glow">
              <Sparkles className="h-4 w-4" /> AI Insight
            </div>
            <h3 className="mt-1 font-display text-xl font-bold">{insight?.headline ?? "Generate this month's insight"}</h3>
            {insight ? (
              <>
                <p className="mt-2 text-sm text-muted-foreground">{insight.summary}</p>
                <ul className="mt-3 space-y-2 text-sm">
                  {insight.tips.map((t, i) => (
                    <li key={i} className="flex gap-2"><span className="text-primary-glow">•</span><span>{t}</span></li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Get personalized advice, pattern detection, and savings tips based on your data.</p>
            )}
            <button onClick={loadInsight} disabled={aiLoading}
              className="mt-4 inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
              {aiLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
              {insight ? "Refresh" : "Generate"}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent transactions */}
        <div className="glass rounded-3xl p-6 shadow-md lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-display text-xl font-bold">Recent transactions</h3>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No transactions yet" subtitle="Use the + button to log your first expense." />
          ) : (
            <ul className="divide-y divide-border">
              {recent.map((e) => {
                const cat = categories.find((c) => c.id === e.category_id);
                return (
                  <li key={e.id} className="flex items-center gap-3 py-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center text-white font-semibold text-sm shadow-sm"
                      style={{ background: cat?.color ?? "oklch(0.5 0.05 265)" }}>
                      {(cat?.name ?? "?").charAt(0)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-semibold truncate">{e.merchant || cat?.name || "Expense"}</div>
                      <div className="text-xs text-muted-foreground">{new Date(e.occurred_on).toLocaleDateString()} · {cat?.name ?? "—"}</div>
                    </div>
                    <div className="text-sm font-semibold text-destructive">-{formatCurrency(Number(e.amount), currency)}</div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Upcoming bills */}
        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-xl font-bold mb-3">Upcoming bills</h3>
          {upcomingBills.length === 0 ? (
            <EmptyState title="Nothing due" subtitle="Add bills to see reminders here." small />
          ) : (
            <ul className="space-y-2">
              {upcomingBills.map((b) => (
                <li key={b.id} className="flex items-center justify-between rounded-xl border border-border p-3">
                  <div>
                    <div className="text-sm font-semibold">{b.name}</div>
                    <div className="text-xs text-muted-foreground">Due {new Date(b.due_date).toLocaleDateString()}</div>
                  </div>
                  <div className="text-sm font-semibold">{formatCurrency(Number(b.amount), currency)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title, value, currency, icon: Icon, gradient, hint, emoji, format,
}: {
  title: string; value: number; currency?: string; icon: typeof Wallet;
  gradient: string; hint?: string; emoji?: string;
  format?: (n: number) => string;
}) {
  const fmt = format ?? ((n: number) => formatCurrency(n, currency ?? "USD"));
  return (
    <div className="glass rounded-2xl p-4 shadow-md hover:shadow-elegant transition group animate-fade-in-up">
      <div className="flex items-center justify-between">
        <span className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
          {emoji && <span>{emoji}</span>}{title}
        </span>
        <div className={`h-8 w-8 rounded-lg ${gradient} flex items-center justify-center shadow-sm group-hover:scale-110 transition`}>
          <Icon className="h-4 w-4 text-primary-foreground" />
        </div>
      </div>
      <div className="mt-3 font-display text-2xl font-bold">
        <AnimatedNumber value={value} format={fmt} />
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

function BudgetRing({ pct, over }: { pct: number; over: boolean }) {
  const size = 180;
  const stroke = 14;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, pct));
  const dash = (clamped / 100) * c;
  const color = over ? "oklch(0.66 0.22 25)" : "oklch(0.72 0.18 155)";
  return (
    <svg width={size} height={size} className="animate-fade-in-up">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="oklch(0.5 0.02 265 / 0.15)" strokeWidth={stroke} fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r}
        stroke={color} strokeWidth={stroke} fill="none"
        strokeDasharray={`${dash} ${c - dash}`} strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: "stroke-dasharray 0.7s ease" }}
      />
      <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" fill="currentColor"
        className="font-display font-bold" style={{ fontSize: 30 }}>
        {Math.round(pct)}%
      </text>
      <text x="50%" y="62%" textAnchor="middle" dominantBaseline="central" fill="currentColor"
        className="text-muted-foreground" style={{ fontSize: 11, opacity: 0.7 }}>
        {over ? "over budget" : "of budget used"}
      </text>
    </svg>
  );
}

function MetricPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-accent/40 p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-sm font-semibold">{value}</div>
    </div>
  );
}

function HealthRing({ value }: { value: number }) {
  const size = 160;
  const stroke = 12;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const dash = (clamped / 100) * c;
  return (
    <svg width={size} height={size} className="animate-fade-in-up">
      <defs>
        <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="oklch(0.72 0.2 285)" />
          <stop offset="100%" stopColor="oklch(0.78 0.22 315)" />
        </linearGradient>
      </defs>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="oklch(0.5 0.02 265 / 0.15)" strokeWidth={stroke} fill="none" />
      <circle
        cx={size / 2} cy={size / 2} r={r}
        stroke="url(#ringGrad)" strokeWidth={stroke} fill="none"
        strokeDasharray={`${dash} ${c - dash}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="currentColor"
        className="font-display font-bold" style={{ fontSize: 32 }}>
        {Math.round(clamped)}
      </text>
    </svg>
  );
}

function EmptyState({ title, subtitle, small }: { title: string; subtitle: string; small?: boolean }) {
  return (
    <div className={`text-center ${small ? "py-6" : "py-10"}`}>
      <div className="mx-auto h-10 w-10 rounded-2xl gradient-primary opacity-70 mb-3" />
      <p className="font-medium">{title}</p>
      <p className="text-xs text-muted-foreground mt-1">{subtitle}</p>
    </div>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <div className="h-8 w-64 rounded-lg animate-shimmer" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0,1,2,3].map((i) => (<div key={i} className="glass rounded-2xl h-28 animate-shimmer" />))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="glass rounded-3xl h-80 animate-shimmer" />
        <div className="glass rounded-3xl h-80 lg:col-span-2 animate-shimmer" />
      </div>
    </div>
  );
}
