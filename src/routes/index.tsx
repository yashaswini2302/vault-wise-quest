import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  ArrowRight, BarChart3, Sparkles, ShieldCheck, TrendingUp, Wallet, Zap,
} from "lucide-react";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Vault — Smart Expense Tracker with AI Insights" },
      { name: "description", content: "A premium expense tracker with budgets, analytics, and AI-powered spending insights. Free to try — no card required." },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { user, isGuest, loading, startGuest } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!loading && (user || isGuest)) navigate({ to: "/dashboard" });
  }, [user, isGuest, loading, navigate]);

  return (
    <div className="min-h-screen relative overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full gradient-primary opacity-30 blur-3xl" />
        <div className="absolute top-1/2 -right-24 h-96 w-96 rounded-full gradient-info opacity-25 blur-3xl" />
      </div>

      <header className="relative z-10 flex items-center justify-between px-6 py-5 md:px-12">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
            <Wallet className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Vault</span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/auth" className="rounded-lg px-4 py-2 text-sm font-medium hover:bg-accent">Sign in</Link>
          <Link to="/auth" search={{ mode: "register" }} className="rounded-lg gradient-primary px-4 py-2 text-sm font-medium text-primary-foreground shadow-elegant hover:opacity-90">
            Get started
          </Link>
        </div>
      </header>

      <main className="relative z-10 mx-auto max-w-6xl px-6 pt-12 md:pt-20 pb-24">
        <div className="text-center animate-fade-in-up">
          <div className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-xs font-medium">
            <Sparkles className="h-3.5 w-3.5 text-primary-glow" />
            <span>AI-powered spending insights</span>
          </div>
          <h1 className="mt-6 font-display text-5xl md:text-7xl font-bold tracking-tight">
            Master your money,<br />
            <span className="text-gradient">effortlessly.</span>
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            A premium expense tracker that turns your spending into clarity. Budgets, analytics, receipt scanning, and personalized insights — all in one calm, beautiful place.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link to="/auth" search={{ mode: "register" }} className="inline-flex items-center gap-2 rounded-xl gradient-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-elegant hover:opacity-90 transition">
              Start free <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              onClick={() => { startGuest(); navigate({ to: "/dashboard" }); }}
              className="inline-flex items-center gap-2 rounded-xl glass px-6 py-3 text-sm font-semibold hover:bg-accent transition"
            >
              <Zap className="h-4 w-4 text-primary-glow" /> Try as guest
            </button>
          </div>
        </div>

        <div className="mt-16 grid grid-cols-1 md:grid-cols-3 gap-5">
          {[
            { icon: BarChart3, title: "Beautiful analytics", desc: "Interactive charts, spending heatmap, and category breakdowns." },
            { icon: Sparkles, title: "AI insights", desc: "Personalized suggestions and pattern detection every month." },
            { icon: ShieldCheck, title: "Private by design", desc: "Row-level security and end-to-end scoped access." },
          ].map(({ icon: Icon, title, desc }) => (
            <div key={title} className="glass rounded-2xl p-6 shadow-md hover:shadow-elegant transition animate-fade-in-up">
              <div className="h-11 w-11 rounded-xl gradient-primary flex items-center justify-center shadow-glow">
                <Icon className="h-5 w-5 text-primary-foreground" />
              </div>
              <h3 className="mt-4 font-semibold text-lg">{title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-16 glass rounded-3xl overflow-hidden shadow-elegant">
          <div className="p-6 md:p-10 grid md:grid-cols-2 gap-8 items-center">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-medium text-primary-glow">
                <TrendingUp className="h-4 w-4" /> Financial Health Score
              </div>
              <h2 className="mt-2 font-display text-3xl md:text-4xl font-bold">Know where you stand — in one number.</h2>
              <p className="mt-3 text-muted-foreground">Every month Vault computes a 0–100 score from your savings rate, budget adherence, and expense volatility so you can tell at a glance whether you're on track.</p>
            </div>
            <div className="relative aspect-square max-w-sm mx-auto">
              <div className="absolute inset-0 rounded-full gradient-primary opacity-25 blur-2xl" />
              <div className="relative h-full w-full rounded-full border-8 border-primary/40 flex items-center justify-center">
                <div className="text-center">
                  <div className="font-display text-6xl font-bold text-gradient">86</div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground">Excellent</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="relative z-10 border-t border-border py-6 text-center text-xs text-muted-foreground">
        Built with Lovable · © {new Date().getFullYear()} Vault
      </footer>
    </div>
  );
}
