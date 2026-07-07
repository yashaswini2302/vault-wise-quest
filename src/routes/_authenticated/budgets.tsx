import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData, useMutations } from "@/lib/data";
import { firstOfMonth } from "@/lib/format";
import { useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/budgets")({
  head: () => ({ meta: [{ title: "Budgets — Vault" }] }),
  component: BudgetsPage,
});

function BudgetsPage() {
  const { categories, budgets, expenses, loading } = useAppData();
  const { upsertBudget, deleteBudget } = useMutations();
  const { format: formatCurrency } = useCurrency();
  const [month] = useState<string>(firstOfMonth());
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const expenseCats = useMemo(() => categories.filter((c) => c.kind === "expense"), [categories]);
  const monthExpenses = useMemo(() => expenses.filter((e) => e.occurred_on >= month), [expenses, month]);
  const monthBudgets = useMemo(() => budgets.filter((b) => b.month === month), [budgets, month]);

  const overall = monthBudgets.find((b) => b.category_id === null);
  const totalSpent = monthExpenses.reduce((s, e) => s + Number(e.amount), 0);
  const overallAmount = Number(overall?.amount ?? 0);
  const overallPct = overallAmount > 0 ? Math.min(1, totalSpent / overallAmount) : 0;

  async function save(categoryId: string | null, amount: number) {
    try {
      if (!amount || amount <= 0) {
        if (categoryId) {
          const ex = monthBudgets.find((b) => b.category_id === categoryId);
          if (ex) await deleteBudget(ex.id);
        }
        toast.success("Budget cleared");
        return;
      }
      await upsertBudget({ category_id: categoryId, amount, month });
      toast.success("Budget saved");
    } catch (e: any) { toast.error(e.message ?? "Save failed"); }
  }

  function getValue(catId: string | null) {
    const key = catId ?? "__overall";
    if (drafts[key] !== undefined) return drafts[key];
    const b = monthBudgets.find((b) => b.category_id === catId);
    return b ? String(b.amount) : "";
  }

  function setValue(catId: string | null, v: string) {
    setDrafts((d) => ({ ...d, [catId ?? "__overall"]: v }));
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Budgets</h1>
        <p className="text-sm text-muted-foreground">Set limits for {new Date(month).toLocaleDateString(undefined, { month: "long", year: "numeric" })}</p>
      </div>

      {/* Overall */}
      <div className="glass rounded-3xl p-6 shadow-md">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted-foreground">This month</p>
            <h3 className="font-display text-xl font-bold">Overall budget</h3>
          </div>
          <div className="flex items-center gap-2">
            <input type="number" step="0.01" placeholder="e.g. 2500"
              value={getValue(null)} onChange={(e) => setValue(null, e.target.value)}
              className="w-40 rounded-xl border border-input bg-background/50 px-4 py-2 text-sm" />
            <button onClick={() => save(null, Number(getValue(null)) || 0)}
              className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
              <Save className="h-4 w-4" /> Save
            </button>
          </div>
        </div>
        {overallAmount > 0 && (
          <div className="mt-4">
            <ProgressBar pct={overallPct} label={`${formatCurrency(totalSpent)} of ${formatCurrency(overallAmount)}`}
              danger={totalSpent > overallAmount} />
            {totalSpent > overallAmount && (
              <p className="mt-2 text-sm text-destructive flex items-center gap-2">
                <AlertTriangle className="h-4 w-4" /> You've exceeded your monthly budget by {formatCurrency(totalSpent - overallAmount)}.
              </p>
            )}
          </div>
        )}
      </div>

      {/* Per-category */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {loading ? [0,1,2,3].map((i) => <div key={i} className="glass rounded-2xl h-32 animate-shimmer" />) :
          expenseCats.map((c) => {
            const spent = monthExpenses.filter((e) => e.category_id === c.id).reduce((s, e) => s + Number(e.amount), 0);
            const b = monthBudgets.find((b) => b.category_id === c.id);
            const amt = Number(b?.amount ?? 0);
            const pct = amt > 0 ? Math.min(1, spent / amt) : 0;
            return (
              <div key={c.id} className="glass rounded-2xl p-5 shadow-md">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />
                    <span className="font-semibold">{c.name}</span>
                  </div>
                  <span className="text-xs text-muted-foreground">Spent {formatCurrency(spent)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <input type="number" step="0.01" placeholder="Set limit"
                    value={getValue(c.id)} onChange={(e) => setValue(c.id, e.target.value)}
                    className="flex-1 rounded-xl border border-input bg-background/50 px-3 py-2 text-sm" />
                  <button onClick={() => save(c.id, Number(getValue(c.id)) || 0)}
                    className="rounded-xl px-3 py-2 text-sm bg-accent hover:bg-accent/80">Save</button>
                </div>
                {amt > 0 && (
                  <div className="mt-3">
                    <ProgressBar pct={pct} label={`${formatCurrency(spent)} of ${formatCurrency(amt)}`} danger={spent > amt} />
                  </div>
                )}
              </div>
            );
          })}
      </div>
    </div>
  );
}

function ProgressBar({ pct, label, danger }: { pct: number; label: string; danger?: boolean }) {
  return (
    <div>
      <div className="flex justify-between text-xs mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span className={danger ? "text-destructive font-semibold" : "font-semibold"}>{Math.round(pct * 100)}%</span>
      </div>
      <div className="h-2 w-full rounded-full bg-accent overflow-hidden">
        <div className={`h-full rounded-full transition-all ${danger ? "gradient-danger" : pct > 0.8 ? "gradient-warning" : "gradient-primary"}`}
          style={{ width: `${Math.min(100, Math.round(pct * 100))}%` }} />
      </div>
    </div>
  );
}
