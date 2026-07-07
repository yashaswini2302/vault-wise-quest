import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check, PiggyBank, Target, Wallet, Calendar, Trophy, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";
import { useRobot } from "@/components/robot-context";

export const Route = createFileRoute("/_authenticated/onboarding")({
  head: () => ({ meta: [{ title: "Welcome — Vault" }] }),
  component: OnboardingPage,
});

const CURRENCIES = ["USD","EUR","GBP","INR","JPY","CAD","AUD","CHF","CNY","BRL"];
const GOALS = ["Emergency Fund","Travel","Education","Home","Car","Retirement","Debt-free","Other"];

type Form = {
  monthly_income: number;
  fixed_expenses: number;
  variable_expenses: number;
  monthly_savings_goal: number;
  current_savings: number;
  salary_date: number;
  currency: string;
  financial_goal: string;
  emergency_fund_goal: number;
};

const STEPS = [
  { key: "income", title: "Your monthly income", icon: Wallet },
  { key: "expenses", title: "Monthly expenses", icon: PiggyBank },
  { key: "savings", title: "Savings & safety net", icon: Target },
  { key: "salary", title: "Salary date & currency", icon: Calendar },
  { key: "goal", title: "Your financial goal", icon: Trophy },
] as const;

function OnboardingPage() {
  const { user, isGuest } = useAuth();
  const navigate = useNavigate();
  const { celebrate } = useRobot();
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [f, setF] = useState<Form>({
    monthly_income: 0,
    fixed_expenses: 0,
    variable_expenses: 0,
    monthly_savings_goal: 0,
    current_savings: 0,
    salary_date: 1,
    currency: "USD",
    financial_goal: "Emergency Fund",
    emergency_fund_goal: 0,
  });

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));

  async function finish(skipped = false) {
    setSaving(true);
    try {
      if (isGuest) {
        guestStore.setProfile({ ...f, onboarding_completed: true, skipped });
      } else if (user) {
        const payload = skipped
          ? { onboarding_completed: true }
          : {
              monthly_income: f.monthly_income,
              fixed_expenses: f.fixed_expenses,
              variable_expenses: f.variable_expenses,
              monthly_savings_goal: f.monthly_savings_goal,
              current_savings: f.current_savings,
              salary_date: f.salary_date,
              currency: f.currency,
              financial_goal: f.financial_goal,
              emergency_fund_goal: f.emergency_fund_goal,
              monthly_budget: f.fixed_expenses + f.variable_expenses,
              onboarding_completed: true,
            };
        const { error } = await supabase.from("profiles").upsert({ id: user.id, ...payload }, { onConflict: "id" });
        if (error) throw error;
      }
      if (!skipped) celebrate("You're all set! Let's go 🎉");
      toast.success(skipped ? "You can complete setup later in Profile." : "Welcome aboard!");
      navigate({ to: "/dashboard" });
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const progress = ((step + 1) / STEPS.length) * 100;
  const Icon = STEPS[step].icon;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="mx-auto h-14 w-14 rounded-2xl gradient-primary flex items-center justify-center shadow-glow">
          <Icon className="h-7 w-7 text-primary-foreground" />
        </div>
        <h1 className="font-display text-3xl font-bold">{STEPS[step].title}</h1>
        <p className="text-sm text-muted-foreground">Step {step + 1} of {STEPS.length}</p>
      </div>

      <div className="h-2 rounded-full bg-accent/50 overflow-hidden">
        <div className="h-full gradient-primary transition-all duration-500" style={{ width: `${progress}%` }} />
      </div>

      <div className="glass rounded-3xl p-6 shadow-md animate-fade-in-up">
        {step === 0 && (
          <div className="space-y-4">
            <NumField label="Monthly income" value={f.monthly_income} onChange={(v) => set("monthly_income", v)} placeholder="5000" />
            <p className="text-xs text-muted-foreground">Include salary, freelance, side hustles — everything that lands in your account monthly.</p>
          </div>
        )}
        {step === 1 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NumField label="Fixed expenses (rent, EMI, utilities, insurance)" value={f.fixed_expenses} onChange={(v) => set("fixed_expenses", v)} />
            <NumField label="Variable expenses (food, shopping, fun)" value={f.variable_expenses} onChange={(v) => set("variable_expenses", v)} />
          </div>
        )}
        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <NumField label="Monthly savings goal" value={f.monthly_savings_goal} onChange={(v) => set("monthly_savings_goal", v)} />
            <NumField label="Current savings" value={f.current_savings} onChange={(v) => set("current_savings", v)} />
            <NumField label="Emergency fund target" value={f.emergency_fund_goal} onChange={(v) => set("emergency_fund_goal", v)} />
          </div>
        )}
        {step === 3 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Salary credit date</label>
              <input type="number" min={1} max={31} value={f.salary_date}
                onChange={(e) => set("salary_date", Math.max(1, Math.min(31, Number(e.target.value) || 1)))}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Preferred currency</label>
              <select value={f.currency} onChange={(e) => set("currency", e.target.value)}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm">
                {CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
        )}
        {step === 4 && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {GOALS.map((g) => (
              <button key={g} onClick={() => set("financial_goal", g)}
                className={`rounded-2xl border p-4 text-sm font-medium transition ${
                  f.financial_goal === g ? "border-primary bg-accent shadow-glow" : "border-border hover:bg-accent/50"
                }`}>{g}</button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => (step === 0 ? finish(true) : setStep(step - 1))}
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-accent disabled:opacity-50"
        >
          {step === 0 ? "Skip for now" : (<><ArrowLeft className="h-4 w-4" /> Back</>)}
        </button>
        {step < STEPS.length - 1 ? (
          <button onClick={() => setStep(step + 1)}
            className="inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-elegant">
            Next <ArrowRight className="h-4 w-4" />
          </button>
        ) : (
          <button onClick={() => finish(false)} disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Finish
          </button>
        )}
      </div>
    </div>
  );
}

function NumField({ label, value, onChange, placeholder }: { label: string; value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <div>
      <label className="text-xs font-medium text-muted-foreground">{label}</label>
      <input
        type="number" min={0} step="0.01" placeholder={placeholder}
        value={value === 0 ? "" : value}
        onChange={(e) => onChange(Number(e.target.value) || 0)}
        className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
      />
    </div>
  );
}
