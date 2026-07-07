import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";
import { useRobot } from "@/components/robot-context";

export const Route = createFileRoute("/_authenticated/profile/financial")({
  head: () => ({ meta: [{ title: "Financial Settings — Vault" }] }),
  component: FinancialSettings,
});

const CURRENCIES = ["USD","EUR","GBP","INR","JPY","CAD","AUD","CHF","CNY","BRL"];
const GOALS = ["Emergency Fund","Travel","Education","Home","Car","Retirement","Debt-free","Other"];

function FinancialSettings() {
  const { user, isGuest } = useAuth();
  const { happy } = useRobot();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState({
    monthly_income: 0, monthly_budget: 0, fixed_expenses: 0, variable_expenses: 0,
    monthly_savings_goal: 0, current_savings: 0, emergency_fund_goal: 0,
    salary_date: 1, currency: "USD", financial_goal: "Emergency Fund",
  });

  useEffect(() => {
    (async () => {
      if (isGuest) {
        const p = guestStore.readProfile();
        setF({ ...f, ...p });
      } else if (user) {
        const { data } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
        if (data) setF({
          monthly_income: Number(data.monthly_income ?? 0),
          monthly_budget: Number(data.monthly_budget ?? 0),
          fixed_expenses: Number(data.fixed_expenses ?? 0),
          variable_expenses: Number(data.variable_expenses ?? 0),
          monthly_savings_goal: Number(data.monthly_savings_goal ?? 0),
          current_savings: Number(data.current_savings ?? 0),
          emergency_fund_goal: Number(data.emergency_fund_goal ?? 0),
          salary_date: Number(data.salary_date ?? 1),
          currency: data.currency ?? "USD",
          financial_goal: data.financial_goal ?? "Emergency Fund",
        });
      }
      setLoading(false);
    })();
    // eslint-disable-next-line
  }, [user, isGuest]);

  async function save() {
    setSaving(true);
    try {
      if (isGuest) guestStore.setProfile(f);
      else if (user) {
        const { error } = await supabase.from("profiles").upsert({ id: user.id, ...f }, { onConflict: "id" });
        if (error) throw error;
        window.dispatchEvent(new CustomEvent("currency-changed"));
      }
      happy("Financial settings saved ✨");
      toast.success("Settings saved");
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally { setSaving(false); }
  }

  if (loading) return <div className="glass rounded-3xl p-10"><Loader2 className="h-6 w-6 animate-spin mx-auto" /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="font-display text-3xl font-bold">Financial Settings</h1>
        <p className="text-sm text-muted-foreground">Keep these in sync with your real numbers — the dashboard updates instantly.</p>
      </div>
      <div className="glass rounded-3xl p-6 shadow-md grid grid-cols-1 sm:grid-cols-2 gap-4">
        <N label="Monthly income" value={f.monthly_income} onChange={(v) => setF({ ...f, monthly_income: v })} />
        <N label="Monthly budget" value={f.monthly_budget} onChange={(v) => setF({ ...f, monthly_budget: v })} />
        <N label="Fixed expenses" value={f.fixed_expenses} onChange={(v) => setF({ ...f, fixed_expenses: v })} />
        <N label="Variable expenses" value={f.variable_expenses} onChange={(v) => setF({ ...f, variable_expenses: v })} />
        <N label="Monthly savings goal" value={f.monthly_savings_goal} onChange={(v) => setF({ ...f, monthly_savings_goal: v })} />
        <N label="Current savings" value={f.current_savings} onChange={(v) => setF({ ...f, current_savings: v })} />
        <N label="Emergency fund goal" value={f.emergency_fund_goal} onChange={(v) => setF({ ...f, emergency_fund_goal: v })} />
        <div>
          <label className="text-xs font-medium text-muted-foreground">Salary date</label>
          <input type="number" min={1} max={31} value={f.salary_date}
            onChange={(e) => setF({ ...f, salary_date: Math.max(1, Math.min(31, Number(e.target.value) || 1)) })}
            className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" />
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Currency</label>
          <select value={f.currency} onChange={(e) => setF({ ...f, currency: e.target.value })}
            className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm">
            {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-muted-foreground">Financial goal</label>
          <select value={f.financial_goal} onChange={(e) => setF({ ...f, financial_goal: e.target.value })}
            className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm">
            {GOALS.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
        </div>
      </div>
      <button onClick={save} disabled={saving}
        className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save changes
      </button>
    </div>
  );
}

function N({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <input type="number" min={0} step="0.01" value={value === 0 ? "" : value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" />
    </div>
  );
}
