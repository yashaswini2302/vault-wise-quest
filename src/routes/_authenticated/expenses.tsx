import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Filter, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useAppData, useMutations, type Expense } from "@/lib/data";
import { ExpenseFormDialog } from "@/components/expense-form";
import { useCurrency } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated/expenses")({
  head: () => ({ meta: [{ title: "Expenses — Vault" }] }),
  component: ExpensesPage,
});

function ExpensesPage() {
  const { expenses, categories, loading } = useAppData();
  const { deleteExpense, bulkDeleteExpenses } = useMutations();
  const { format: formatCurrency } = useCurrency();
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<string>("all");
  const [sort, setSort] = useState<"date_desc" | "date_asc" | "amount_desc" | "amount_asc">("date_desc");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<Expense | null>(null);
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    let list = expenses;
    if (q) {
      const t = q.toLowerCase();
      list = list.filter((e) => (e.merchant ?? "").toLowerCase().includes(t) || (e.notes ?? "").toLowerCase().includes(t) || e.tags.join(" ").toLowerCase().includes(t));
    }
    if (category !== "all") list = list.filter((e) => e.category_id === category);
    list = [...list].sort((a, b) => {
      switch (sort) {
        case "date_asc": return a.occurred_on.localeCompare(b.occurred_on);
        case "amount_desc": return Number(b.amount) - Number(a.amount);
        case "amount_asc": return Number(a.amount) - Number(b.amount);
        default: return b.occurred_on.localeCompare(a.occurred_on);
      }
    });
    return list;
  }, [expenses, q, category, sort]);

  const total = filtered.reduce((s, e) => s + Number(e.amount), 0);

  function toggle(id: string) {
    setSelected((s) => { const n = new Set(s); n.has(id) ? n.delete(id) : n.add(id); return n; });
  }

  async function onBulkDelete() {
    if (!selected.size) return;
    if (!confirm(`Delete ${selected.size} expense${selected.size > 1 ? "s" : ""}?`)) return;
    try { await bulkDeleteExpenses(Array.from(selected)); setSelected(new Set()); toast.success("Deleted"); }
    catch (e: any) { toast.error(e.message ?? "Delete failed"); }
  }

  function exportCsv() {
    const rows = [
      ["Date","Category","Merchant","Amount","Tags","Notes"],
      ...filtered.map((e) => [
        e.occurred_on,
        categories.find((c) => c.id === e.category_id)?.name ?? "",
        e.merchant ?? "",
        String(e.amount),
        e.tags.join("|"),
        (e.notes ?? "").replace(/\n/g, " "),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a"); a.href = url; a.download = `expenses-${Date.now()}.csv`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-bold">Expenses</h1>
          <p className="text-sm text-muted-foreground">{filtered.length} shown · Total {formatCurrency(total)}</p>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={exportCsv} className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-accent">
            <Download className="h-4 w-4" /> Export
          </button>
          <button onClick={() => { setEditing(null); setOpen(true); }}
            className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
            <Plus className="h-4 w-4" /> Add expense
          </button>
        </div>
      </div>

      <div className="glass rounded-2xl p-4 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search merchant, notes, tags..."
            className="w-full rounded-xl border border-input bg-background/50 pl-10 pr-4 py-2 text-sm outline-none focus:ring-2 focus:ring-ring" />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-input bg-background/50 px-3 py-2 text-sm">
          <option value="all">All categories</option>
          {categories.filter((c) => c.kind === "expense").map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
        </select>
        <select value={sort} onChange={(e) => setSort(e.target.value as any)}
          className="rounded-xl border border-input bg-background/50 px-3 py-2 text-sm">
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="amount_desc">Highest amount</option>
          <option value="amount_asc">Lowest amount</option>
        </select>
        {selected.size > 0 && (
          <button onClick={onBulkDelete}
            className="inline-flex items-center gap-2 rounded-xl bg-destructive/10 text-destructive px-3 py-2 text-sm">
            <Trash2 className="h-4 w-4" /> Delete {selected.size}
          </button>
        )}
      </div>

      <div className="glass rounded-2xl overflow-hidden shadow-md">
        {loading ? (
          <div className="p-6 space-y-3">
            {[0,1,2,3,4].map((i) => (<div key={i} className="h-12 rounded-xl animate-shimmer" />))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-16">
            <div className="mx-auto h-14 w-14 rounded-2xl gradient-primary opacity-70 mb-3" />
            <p className="font-semibold">No expenses match</p>
            <p className="text-sm text-muted-foreground mt-1">Try adjusting filters or add a new one.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground border-b border-border">
              <tr>
                <th className="px-4 py-3 w-8"><input type="checkbox"
                  checked={selected.size === filtered.length}
                  onChange={(e) => setSelected(e.target.checked ? new Set(filtered.map((x) => x.id)) : new Set())} /></th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Merchant / Notes</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Tags</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 w-24"></th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((e) => {
                const c = categories.find((c) => c.id === e.category_id);
                return (
                  <tr key={e.id} className="border-b border-border/50 hover:bg-accent/30 transition">
                    <td className="px-4 py-3"><input type="checkbox" checked={selected.has(e.id)} onChange={() => toggle(e.id)} /></td>
                    <td className="px-4 py-3 whitespace-nowrap">{new Date(e.occurred_on).toLocaleDateString()}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium">{e.merchant || "—"}</div>
                      {e.notes && <div className="text-xs text-muted-foreground truncate max-w-xs">{e.notes}</div>}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs" style={{ background: `${c?.color ?? "#64748b"}22`, color: c?.color ?? "inherit" }}>
                        {c?.name ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {e.tags.map((t) => (<span key={t} className="rounded-full bg-accent px-2 py-0.5 text-xs">{t}</span>))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{formatCurrency(Number(e.amount))}</td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1">
                        <button onClick={() => { setEditing(e); setOpen(true); }} className="p-2 rounded-lg hover:bg-accent"><Pencil className="h-4 w-4" /></button>
                        <button onClick={async () => {
                          if (!confirm("Delete this expense?")) return;
                          try { await deleteExpense(e.id); toast.success("Deleted"); }
                          catch (er: any) { toast.error(er.message ?? "Delete failed"); }
                        }} className="p-2 rounded-lg hover:bg-destructive/10 text-destructive"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      <ExpenseFormDialog open={open} onOpenChange={setOpen} initial={editing} />
    </div>
  );
}
