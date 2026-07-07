import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import {
  Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, ResponsiveContainer,
  Tooltip, XAxis, YAxis, Legend,
} from "recharts";
import { useAppData } from "@/lib/data";
import { useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/analytics")({
  head: () => ({ meta: [{ title: "Analytics — Vault" }] }),
  component: AnalyticsPage,
});

const COLORS = ["oklch(0.75 0.22 285)","oklch(0.75 0.18 155)","oklch(0.8 0.17 80)","oklch(0.72 0.22 25)","oklch(0.72 0.17 235)","oklch(0.78 0.2 335)","oklch(0.7 0.15 195)"];

function AnalyticsPage() {
  const { expenses, incomes, categories } = useAppData();
  const { format: formatCurrency, formatCompact } = useCurrency();
  const [range, setRange] = useState<"3m" | "6m" | "12m">("6m");

  const months = range === "3m" ? 3 : range === "6m" ? 6 : 12;

  const monthly = useMemo(() => {
    const now = new Date();
    const out: Array<{ month: string; income: number; expense: number; net: number }> = [];
    for (let i = months - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toISOString().slice(0, 7);
      const label = d.toLocaleString(undefined, { month: "short" });
      const income = incomes.filter((x) => x.occurred_on.startsWith(key)).reduce((s, x) => s + Number(x.amount), 0);
      const expense = expenses.filter((x) => x.occurred_on.startsWith(key)).reduce((s, x) => s + Number(x.amount), 0);
      out.push({ month: label, income, expense, net: income - expense });
    }
    return out;
  }, [months, incomes, expenses]);

  const byCategory = useMemo(() => {
    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - months);
    const cutoffStr = cutoff.toISOString().slice(0, 10);
    const map = new Map<string, number>();
    expenses.filter((e) => e.occurred_on >= cutoffStr).forEach((e) => {
      const cat = categories.find((c) => c.id === e.category_id);
      const key = cat?.name ?? "Uncategorized";
      map.set(key, (map.get(key) ?? 0) + Number(e.amount));
    });
    return Array.from(map.entries()).map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount);
  }, [expenses, categories, months]);

  // Heatmap: last 12 weeks
  const heatmap = useMemo(() => {
    const now = new Date();
    const start = new Date(now); start.setDate(now.getDate() - 12 * 7 + 1);
    const days: Array<{ date: string; amount: number }> = [];
    for (let i = 0; i < 12 * 7; i++) {
      const d = new Date(start); d.setDate(start.getDate() + i);
      const key = d.toISOString().slice(0, 10);
      const amount = expenses.filter((e) => e.occurred_on === key).reduce((s, e) => s + Number(e.amount), 0);
      days.push({ date: key, amount });
    }
    const max = Math.max(1, ...days.map((d) => d.amount));
    return { days, max };
  }, [expenses]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Analytics</h1>
          <p className="text-sm text-muted-foreground">Deep dive into your money over time.</p>
        </div>
        <div className="flex rounded-xl border border-border overflow-hidden">
          {(["3m","6m","12m"] as const).map((r) => (
            <button key={r} onClick={() => setRange(r)}
              className={`px-3 py-2 text-sm ${range === r ? "bg-accent" : "hover:bg-accent/50"}`}>
              {r === "3m" ? "3 months" : r === "6m" ? "6 months" : "12 months"}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold">Income vs Expense</h3>
          <div className="h-72 mt-3">
            <ResponsiveContainer>
              <BarChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0.02 265 / 0.15)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" tickFormatter={(v) => formatCompact(v)} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatCurrency(v)} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="income" fill="oklch(0.72 0.18 155)" radius={[8,8,0,0]} />
                <Bar dataKey="expense" fill="oklch(0.75 0.22 285)" radius={[8,8,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold">Net savings trend</h3>
          <div className="h-72 mt-3">
            <ResponsiveContainer>
              <LineChart data={monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="oklch(0.5 0.02 265 / 0.15)" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" />
                <YAxis tick={{ fontSize: 11, fill: "oklch(0.6 0.02 265)" }} stroke="transparent" tickFormatter={(v) => formatCompact(v)} />
                <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatCurrency(v)} />
                <Line type="monotone" dataKey="net" stroke="oklch(0.78 0.22 315)" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold">Category breakdown</h3>
          {byCategory.length === 0 ? (
            <div className="h-72 flex items-center justify-center text-muted-foreground text-sm">No data yet</div>
          ) : (
            <div className="h-72 mt-3">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={byCategory.slice(0, 7)} dataKey="amount" nameKey="name" innerRadius={50} outerRadius={100} paddingAngle={3}>
                    {byCategory.slice(0, 7).map((_, i) => (<Cell key={i} fill={COLORS[i % COLORS.length]} />))}
                  </Pie>
                  <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 12 }} formatter={(v: number) => formatCurrency(v)} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold">Spending heatmap</h3>
          <p className="text-xs text-muted-foreground">Last 12 weeks</p>
          <div className="mt-4 grid grid-cols-12 gap-1">
            {heatmap.days.map((d) => {
              const intensity = d.amount / heatmap.max;
              const bg = d.amount === 0
                ? "oklch(0.5 0.02 265 / 0.1)"
                : `color-mix(in oklab, oklch(0.72 0.22 285), transparent ${Math.round((1 - intensity) * 85)}%)`;
              return (
                <div key={d.date} title={`${d.date}: ${formatCurrency(d.amount)}`}
                  className="aspect-square rounded-sm" style={{ background: bg }} />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
