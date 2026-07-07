import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { useAuth } from "@/lib/auth-context";
import { ArrowLeft, Eye, EyeOff, Loader2, Sparkles, Wallet, Zap } from "lucide-react";

const searchSchema = z.object({
  mode: z.enum(["login", "register", "forgot"]).catch("login"),
});

export const Route = createFileRoute("/auth")({
  validateSearch: searchSchema,
  head: () => ({ meta: [{ title: "Sign in — Vault" }] }),
  component: AuthPage,
});

function AuthPage() {
  const { mode } = Route.useSearch();
  const navigate = useNavigate();
  const { user, isGuest, loading, signIn, signUp, requestPasswordReset, startGuest } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [remember, setRemember] = useState(true);
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && (user || isGuest)) navigate({ to: "/dashboard" });
  }, [user, isGuest, loading, navigate]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      if (mode === "login") {
        const { error } = await signIn(email, password, remember);
        if (error) toast.error(error);
        else { toast.success("Welcome back!"); navigate({ to: "/dashboard" }); }
      } else if (mode === "register") {
        if (password.length < 8) { toast.error("Password must be at least 8 characters"); return; }
        const { error } = await signUp(email, password, displayName || email.split("@")[0]);
        if (error) toast.error(error);
        else { toast.success("Account created!"); navigate({ to: "/dashboard" }); }
      } else {
        const { error } = await requestPasswordReset(email);
        if (error) toast.error(error);
        else toast.success("Check your email for a reset link.");
      }
    } finally { setSubmitting(false); }
  }

  const title = mode === "register" ? "Create your account" : mode === "forgot" ? "Reset password" : "Welcome back";
  const subtitle = mode === "register"
    ? "Start tracking in under a minute."
    : mode === "forgot"
      ? "We'll email you a reset link."
      : "Sign in to continue.";

  return (
    <div className="min-h-screen relative overflow-hidden bg-background flex">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -top-24 -left-24 h-96 w-96 rounded-full gradient-primary opacity-30 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full gradient-info opacity-25 blur-3xl" />
      </div>

      <div className="relative z-10 hidden md:flex flex-1 flex-col justify-between p-12">
        <Link to="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" /> Back
        </Link>
        <div>
          <div className="flex items-center gap-2 mb-6">
            <div className="h-10 w-10 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
              <Wallet className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-display text-2xl font-bold">Vault</span>
          </div>
          <h1 className="font-display text-4xl font-bold leading-tight max-w-md">
            Financial clarity, <span className="text-gradient">without the spreadsheet.</span>
          </h1>
          <p className="mt-3 text-muted-foreground max-w-md">
            AI-powered insights, beautiful charts, and effortless budgeting.
          </p>
          <div className="mt-8 space-y-3 max-w-sm">
            {[
              "Automatic category tracking",
              "Monthly AI spending summary",
              "Receipt scanner with OCR",
            ].map((t) => (
              <div key={t} className="flex items-center gap-3 glass rounded-xl px-4 py-3">
                <Sparkles className="h-4 w-4 text-primary-glow" />
                <span className="text-sm">{t}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="text-xs text-muted-foreground">© {new Date().getFullYear()} Vault</div>
      </div>

      <div className="relative z-10 flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md glass rounded-3xl p-8 shadow-elegant animate-fade-in-up">
          <div className="md:hidden mb-6 flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl gradient-primary flex items-center justify-center">
              <Wallet className="h-5 w-5 text-primary-foreground" />
            </div>
            <span className="font-display text-xl font-bold">Vault</span>
          </div>
          <h2 className="font-display text-2xl font-bold">{title}</h2>
          <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Name</label>
                <input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Jane Doe"
                  className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring transition"
                />
              </div>
            )}
            <div>
              <label className="text-xs font-medium text-muted-foreground">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring transition"
              />
            </div>
            {mode !== "forgot" && (
              <div>
                <label className="text-xs font-medium text-muted-foreground">Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 pr-11 text-sm outline-none focus:ring-2 focus:ring-ring transition"
                  />
                  <button type="button" onClick={() => setShowPass((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground">
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}
            {mode === "login" && (
              <div className="flex items-center justify-between text-xs">
                <label className="flex items-center gap-2 text-muted-foreground cursor-pointer">
                  <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="rounded border-input" />
                  Remember me
                </label>
                <Link to="/auth" search={{ mode: "forgot" }} className="text-primary-glow hover:underline">Forgot password?</Link>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl gradient-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-elegant hover:opacity-90 disabled:opacity-60 transition"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Sign in"}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
            <div className="h-px flex-1 bg-border" /> or <div className="h-px flex-1 bg-border" />
          </div>

          <button
            onClick={() => { startGuest(); navigate({ to: "/dashboard" }); }}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl glass px-5 py-3 text-sm font-semibold hover:bg-accent transition"
          >
            <Zap className="h-4 w-4 text-primary-glow" /> Continue as guest
          </button>

          <div className="mt-6 text-center text-xs text-muted-foreground">
            {mode === "login" ? (
              <>Don't have an account? <Link to="/auth" search={{ mode: "register" }} className="text-primary-glow hover:underline">Sign up</Link></>
            ) : mode === "register" ? (
              <>Have an account? <Link to="/auth" search={{ mode: "login" }} className="text-primary-glow hover:underline">Sign in</Link></>
            ) : (
              <Link to="/auth" search={{ mode: "login" }} className="text-primary-glow hover:underline">Back to sign in</Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
