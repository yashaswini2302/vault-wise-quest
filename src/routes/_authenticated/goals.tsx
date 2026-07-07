import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Plus, Target, Trash2, Trophy, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import confetti from "canvas-confetti";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { guestStore, type GuestSavingsGoal } from "@/lib/guest-store";
import { useCurrency } from "@/lib/currency";
import { useRobot } from "@/components/robot-context";

export const Route = createFileRoute("/_authenticated/goals")({
  head: () => ({ meta: [{ title: "Goals — Vault" }] }),
  component: GoalsPage,
});

function GoalsPage() {
  const { user, isGuest } = useAuth();
  const { celebrate } = useRobot();
  const { format: formatCurrency } = useCurrency();
  const [goals, setGoals] = useState<GuestSavingsGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  async function load() {
    setLoading(true);
    if (isGuest) {
      setGoals(guestStore.readGoals());
    } else if (user) {
      const { data } = await supabase.from("savings_goals").select("*").order("created_at", { ascending: false });
      setGoals((data ?? []) as GuestSavingsGoal[]);
    }
    setLoading(false);
  }

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user, isGuest]);
  useEffect(() => {
    if (!isGuest) return;
    const h = () => load();
    window.addEventListener("guest-store-changed", h);
    return () => window.removeEventListener("guest-store-changed", h);
    // eslint-disable-next-line
  }, [isGuest]);

  async function addContribution(g: GuestSavingsGoal, delta: number) {
    const newAmount = Math.max(0, Number(g.saved_amount) + delta);
    const completed = newAmount >= Number(g.target_amount) && !g.completed_at;
    const patch = {
      saved_amount: newAmount,
      completed_at: completed ? new Date().toISOString() : g.completed_at,
    };
    if (isGuest) guestStore.updateGoal(g.id, patch);
    else {
      const { error } = await supabase.from("savings_goals").update(patch).eq("id", g.id);
      if (error) return toast.error(error.message);
    }
    if (completed) {
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
      celebrate(`You reached "${g.name}"! 🎉`);
      toast.success(`Goal achieved: ${g.name}`);
    } else if (delta > 0) {
      celebrate("Nice contribution! 💰");
    }
    load();
  }

  async function removeGoal(id: string) {
    if (!confirm("Delete this goal?")) return;
    if (isGuest) guestStore.deleteGoal(id);
    else await supabase.from("savings_goals").delete().eq("id", id);
    load();
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Savings Goals</h1>
          <p className="text-sm text-muted-foreground">Set targets and watch progress grow.</p>
        </div>
        <button onClick={() => setShowForm(true)}
          className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
          <Plus className="h-4 w-4" /> New goal
        </button>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[0,1,2].map((i) => <div key={i} className="glass rounded-3xl h-48 animate-shimmer" />)}
        </div>
      ) : goals.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center">
          <Target className="h-10 w-10 mx-auto text-primary-glow mb-2" />
          <p className="font-medium">No goals yet</p>
          <p className="text-sm text-muted-foreground">Create your first savings goal to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {goals.map((g) => {
            const pct = Math.min(100, (Number(g.saved_amount) / Number(g.target_amount)) * 100);
            const done = !!g.completed_at;
            return (
              <div key={g.id} className="glass rounded-3xl p-5 shadow-md relative overflow-hidden">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-xl flex items-center justify-center text-white" style={{ background: g.color }}>
                      {done ? <Trophy className="h-5 w-5" /> : <Target className="h-5 w-5" />}
                    </div>
                    <div>
                      <div className="font-semibold">{g.name}</div>
                      {g.target_date && <div className="text-xs text-muted-foreground">By {new Date(g.target_date).toLocaleDateString()}</div>}
                    </div>
                  </div>
                  <button onClick={() => removeGoal(g.id)} className="p-1.5 rounded-lg hover:bg-accent"><Trash2 className="h-3.5 w-3.5" /></button>
                </div>
                <div className="text-2xl font-display font-bold">{formatCurrency(Number(g.saved_amount), "USD")}</div>
                <div className="text-xs text-muted-foreground">of {formatCurrency(Number(g.target_amount), "USD")} · {pct.toFixed(0)}%</div>
                <div className="mt-3 h-2.5 rounded-full bg-accent/60 overflow-hidden">
                  <div className={`h-full transition-all duration-700 ${done ? "gradient-success" : "gradient-primary"}`} style={{ width: `${pct}%` }} />
                </div>
                <div className="mt-4 flex gap-2">
                  <button onClick={() => addContribution(g, 100)} className="flex-1 rounded-xl border border-border py-1.5 text-xs hover:bg-accent">+$100</button>
                  <button onClick={() => addContribution(g, 500)} className="flex-1 rounded-xl border border-border py-1.5 text-xs hover:bg-accent">+$500</button>
                  <button onClick={() => {
                    const v = prompt("Contribution amount");
                    if (v) addContribution(g, Number(v) || 0);
                  }} className="flex-1 rounded-xl gradient-primary py-1.5 text-xs font-semibold text-primary-foreground">Custom</button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showForm && <GoalForm onClose={() => setShowForm(false)} onSaved={load} />}
    </div>
  );
}

function GoalForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { user, isGuest } = useAuth();
  const [name, setName] = useState("");
  const [target, setTarget] = useState(0);
  const [saved, setSaved] = useState(0);
  const [date, setDate] = useState("");
  const [color, setColor] = useState("#7c3aed");
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name || target <= 0) return toast.error("Name and target required");
    setSaving(true);
    try {
      const payload = { name, target_amount: target, saved_amount: saved, target_date: date || null, color, icon: "Target" };
      if (isGuest) guestStore.addGoal(payload);
      else if (user) {
        const { error } = await supabase.from("savings_goals").insert({ ...payload, user_id: user.id });
        if (error) throw error;
      }
      toast.success("Goal created");
      onSaved();
      onClose();
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Failed");
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-background/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="glass rounded-3xl p-6 shadow-elegant w-full max-w-md space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold">New savings goal</h3>
          <button type="button" onClick={onClose} className="p-2 rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Emergency fund" className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target"><input type="number" min={0} value={target || ""} onChange={(e) => setTarget(Number(e.target.value) || 0)} className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" /></Field>
          <Field label="Already saved"><input type="number" min={0} value={saved || ""} onChange={(e) => setSaved(Number(e.target.value) || 0)} className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" /></Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Target date (optional)"><input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" /></Field>
          <Field label="Color"><input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="w-full h-10 rounded-xl border border-input bg-background/50" /></Field>
        </div>
        <button type="submit" disabled={saving} className="w-full rounded-xl gradient-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
          {saving ? <Loader2 className="h-4 w-4 animate-spin mx-auto" /> : "Create goal"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <div className="mt-1">{children}</div>
    </div>
  );
}
