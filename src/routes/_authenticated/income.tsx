import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData, useMutations, type Income } from "@/lib/data";
import { IncomeFormDialog } from "@/components/income-form";
import { useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/income")({
  head: () => ({ meta: [{ title: "Income — Vault" }] }),
  component: IncomePage,
});

const SOURCE_LABEL: Record<Income["source"], string> = {
  salary: "Salary", freelance: "Freelance", investment: "Investments", business: "Business", other: "Other",
};
const SOURCE_COLOR: Record<Income["source"], string> = {
  salary: "#10b981", freelance: "#3b82f6", investment: "#8b5cf6", business: "#f59e0b", other: "#64748b",
};

function IncomePage() {
  const { incomes, loading } = useAppData();
  const { deleteIncome } = useMutations();
  const { format: formatCurrency } = useCurrency();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Income | null>(null);

  const total = useMemo(() => incomes.reduce((s, i) => s + Number(i.amount), 0), [incomes]);
  const bySource = useMemo(() => {
    const m = new Map<Income["source"], number>();
    incomes.forEach((i) => m.set(i.source, (m.get(i.source) ?? 0) + Number(i.amount)));
    return Array.from(m.entries());
  }, [incomes]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Income</h1>
          <p className="text-sm text-muted-foreground">All-time total {formatCurrency(total)}</p>
        </div>
        <button onClick={() => { setEditing(null); setOpen(true); }}
          className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
          <Plus className="h-4 w-4" /> Add income
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
        {(["salary","freelance","investment","business","other"] as const).map((s) => {
          const amt = bySource.find(([k]) => k === s)?.[1] ?? 0;
          return (
            <div key={s} className="glass rounded-2xl p-4 shadow-md">
              <div className="h-2 w-full rounded-full mb-3" style={{ background: SOURCE_COLOR[s] }} />
              <div className="text-xs uppercase tracking-widest text-muted-foreground">{SOURCE_LABEL[s]}</div>
              <div className="mt-1 font-display text-xl font-bold">{formatCurrency(amt)}</div>
            </div>
          );
        })}
      </div>

      <div className="glass rounded-2xl overflow-hidden shadow-md">
        {loading ? (
          <div className="p-6 space-y-3">{[0,1,2].map((i) => (<div key={i} className="h-12 rounded-xl animate-shimmer" />))}</div>
        ) : incomes.length === 0 ? (
          <div className="text-center py-16">
            <div className="mx-auto h-14 w-14 rounded-2xl gradient-success opacity-70 mb-3" />
            <p className="font-semibold">No income yet</p>
            <p className="text-sm text-muted-foreground mt-1">Track your income to see your true financial picture.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Source</th>
                <th className="px-4 py-3">Notes</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 w-24"></th>
              </tr>
            </thead>
            <tbody>
              {incomes.map((i) => (
                <tr key={i.id} className="border-b border-border/50 hover:bg-accent/30 transition">
                  <td className="px-4 py-3 whitespace-nowrap">{new Date(i.occurred_on).toLocaleDateString()}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs" style={{ background: `${SOURCE_COLOR[i.source]}22`, color: SOURCE_COLOR[i.source] }}>
                      {SOURCE_LABEL[i.source]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground truncate max-w-md">{i.notes ?? "—"}</td>
                  <td className="px-4 py-3 text-right font-semibold text-success">+{formatCurrency(Number(i.amount))}</td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <button onClick={() => { setEditing(i); setOpen(true); }} className="p-2 rounded-lg hover:bg-accent"><Pencil className="h-4 w-4" /></button>
                      <button onClick={async () => {
                        if (!confirm("Delete this income?")) return;
                        try { await deleteIncome(i.id); toast.success("Deleted"); }
                        catch (e: any) { toast.error(e.message ?? "Delete failed"); }
                      }} className="p-2 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <IncomeFormDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
