import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Sparkles, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import { useAppData } from "@/lib/data";
import { useAuth } from "@/lib/auth-context";
import { firstOfMonth } from "@/lib/format";
import { useCurrency } from "@/lib/currency";
import { generateInsights } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/insights")({
  head: () => ({ meta: [{ title: "AI Insights — Vault" }] }),
  component: InsightsPage,
});

type Insight = { headline: string; summary: string; tips: string[]; pattern: string; savings_suggestion: string; health_note: string };

function InsightsPage() {
  const { expenses, incomes, categories } = useAppData();
  const { format: formatCurrency } = useCurrency();
  const { isGuest } = useAuth();
  const [insight, setInsight] = useState<Insight | null>(null);
  const [loading, setLoading] = useState(false);

  const now = new Date();
  const startMonth = firstOfMonth(now);
  const monthExpenses = expenses.filter((e) => e.occurred_on >= startMonth);
  const monthIncomes = incomes.filter((i) => i.occurred_on >= startMonth);
  const totalIncome = monthIncomes.reduce((s, i) => s + Number(i.amount), 0);
  const totalExpense = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    monthExpenses.forEach((e) => {
      const cat = categories.find((c) => c.id === e.category_id);
      const name = cat?.name ?? "Uncategorized";
      map.set(name, (map.get(name) ?? 0) + Number(e.amount));
    });
    return Array.from(map.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [monthExpenses, categories]);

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
  }, [expenses, incomes]);

  async function run() {
    if (isGuest) return toast.info("Sign in to unlock AI insights.");
    setLoading(true);
    try {
      const res = await generateInsights({
        data: {
          currency: "USD",
          totals: { income: totalIncome, expense: totalExpense, savings: totalIncome - totalExpense },
          byCategory: byCategory.slice(0, 8),
          monthly,
        },
      });
      setInsight(res);
    } catch (e: any) { toast.error(e.message ?? "AI failed"); }
    finally { setLoading(false); }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">AI Spending Insights</h1>
        <p className="text-sm text-muted-foreground">Personalized analysis of your money habits.</p>
      </div>

      <div className="glass rounded-3xl p-8 relative overflow-hidden shadow-elegant">
        <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full gradient-primary opacity-30 blur-3xl" />
        <div className="relative">
          <div className="inline-flex items-center gap-2 rounded-full glass px-3 py-1 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5 text-primary-glow" /> Powered by Lovable AI
          </div>
          <h2 className="mt-4 font-display text-2xl md:text-3xl font-bold">
            {insight?.headline ?? "Generate this month's report"}
          </h2>
          {insight ? (
            <>
              <p className="mt-3 text-muted-foreground max-w-3xl">{insight.summary}</p>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
                <InsightCard title="Pattern detected" body={insight.pattern} />
                <InsightCard title="Savings suggestion" body={insight.savings_suggestion} />
                <InsightCard title="Financial health note" body={insight.health_note} />
              </div>
              <div className="mt-6">
                <h3 className="font-display text-lg font-bold flex items-center gap-2"><TrendingUp className="h-5 w-5 text-primary-glow" /> Personalized tips</h3>
                <ul className="mt-3 space-y-2">
                  {insight.tips.map((t, i) => (
                    <li key={i} className="glass rounded-xl p-4 text-sm flex gap-3">
                      <span className="h-6 w-6 rounded-full gradient-primary text-primary-foreground text-xs font-bold flex items-center justify-center flex-shrink-0">{i + 1}</span>
                      <span>{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <Stat label="Monthly income" value={formatCurrency(totalIncome)} />
              <Stat label="Monthly expense" value={formatCurrency(totalExpense)} />
              <Stat label="Categories" value={String(byCategory.length)} />
            </div>
          )}
          <button onClick={run} disabled={loading}
            className="mt-6 inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            {insight ? "Regenerate" : "Generate insights"}
          </button>
        </div>
      </div>
    </div>
  );
}

function InsightCard({ title, body }: { title: string; body: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-xs uppercase tracking-widest text-primary-glow">{title}</div>
      <p className="mt-2 text-sm">{body}</p>
    </div>
  );
}
function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="glass rounded-2xl p-4">
      <div className="text-xs uppercase tracking-widest text-muted-foreground">{label}</div>
      <div className="mt-1 font-display text-2xl font-bold">{value}</div>
    </div>
  );
}
