import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Loader2, LogOut, Save, Trash2, User as UserIcon } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => ({ meta: [{ title: "Profile — Vault" }] }),
  component: ProfilePage,
});

const CURRENCIES = ["USD","EUR","GBP","INR","JPY","CAD","AUD","CHF","CNY","BRL"];

function ProfilePage() {
  const { user, isGuest, guestUser, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isGuest) {
      setDisplayName(guestUser?.display_name ?? "Guest");
      return;
    }
    if (!user) return;
    supabase.from("profiles").select("*").eq("id", user.id).maybeSingle().then(({ data }) => {
      setDisplayName(data?.display_name ?? user.email?.split("@")[0] ?? "");
      setCurrency(data?.currency ?? "USD");
    });
  }, [user, isGuest, guestUser]);

  async function saveProfile() {
    if (isGuest) return toast.info("Sign up to persist your profile.");
    if (!user) return;
    setSaving(true);
    const { error } = await supabase.from("profiles").upsert({ id: user.id, display_name: displayName, currency }, { onConflict: "id" });
    setSaving(false);
    if (error) toast.error(error.message); else { toast.success("Profile saved"); window.dispatchEvent(new CustomEvent("currency-changed")); }
  }

  async function changePassword() {
    if (isGuest) return toast.info("Sign up to set a password.");
    if (password.length < 8) return toast.error("Password must be at least 8 characters");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) toast.error(error.message); else { toast.success("Password updated"); setPassword(""); }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h1 className="font-display text-3xl font-bold">Profile</h1>
          <p className="text-sm text-muted-foreground">Manage your account and preferences.</p>
        </div>
        <a href="/profile/financial" className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-accent">
          Financial settings →
        </a>
      </div>

      <div className="glass rounded-3xl p-6 shadow-md">
        <div className="flex items-center gap-4 mb-6">
          <div className="h-14 w-14 rounded-2xl gradient-primary flex items-center justify-center text-primary-foreground text-xl font-bold shadow-glow">
            {(displayName || "?").charAt(0).toUpperCase()}
          </div>
          <div>
            <div className="font-display text-xl font-bold">{displayName || "Guest"}</div>
            <div className="text-sm text-muted-foreground">{isGuest ? "Guest mode" : user?.email}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Display name">
            <input value={displayName} onChange={(e) => setDisplayName(e.target.value)}
              className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </Field>
          <Field label="Currency">
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}
              className="w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm">
              {CURRENCIES.map((c) => (<option key={c} value={c}>{c}</option>))}
            </select>
          </Field>
        </div>
        <div className="mt-4">
          <button onClick={saveProfile} disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save profile
          </button>
        </div>
      </div>

      <div className="glass rounded-3xl p-6 shadow-md">
        <h3 className="font-display text-lg font-bold mb-3">Appearance</h3>
        <div className="flex gap-2">
          {(["light","dark","system"] as const).map((t) => (
            <button key={t} onClick={() => setTheme(t)}
              className={`px-4 py-2 rounded-xl border text-sm capitalize ${theme === t ? "border-primary bg-accent" : "border-border"}`}>
              {t}
            </button>
          ))}
        </div>
      </div>

      {!isGuest && (
        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold mb-3">Change password</h3>
          <div className="flex gap-2 max-w-md">
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="New password"
              className="flex-1 rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm" />
            <button onClick={changePassword} className="rounded-xl bg-accent px-4 py-2 text-sm hover:bg-accent/80">Update</button>
          </div>
        </div>
      )}

      {isGuest && (
        <div className="glass rounded-3xl p-6 shadow-md">
          <h3 className="font-display text-lg font-bold">Upgrade to a full account</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Sync your data across devices and unlock AI insights + receipt scanning.
          </p>
          <button
            onClick={() => navigate({ to: "/auth", search: { mode: "register" } })}
            className="mt-3 inline-flex items-center gap-2 rounded-xl gradient-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-elegant"
          >Create account</button>
          <button
            onClick={() => { if (confirm("Clear all local guest data?")) { guestStore.reset(); toast.success("Cleared"); } }}
            className="ml-2 inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2 text-sm hover:bg-accent"
          ><Trash2 className="h-4 w-4" /> Clear guest data</button>
        </div>
      )}

      <div className="glass rounded-3xl p-6 shadow-md">
        <h3 className="font-display text-lg font-bold text-destructive">Sign out</h3>
        <p className="text-sm text-muted-foreground mt-1">End your session on this device.</p>
        <button onClick={async () => { await signOut(); toast.success("Signed out"); navigate({ to: "/" }); }}
          className="mt-3 inline-flex items-center gap-2 rounded-xl bg-destructive/10 text-destructive px-4 py-2 text-sm font-semibold">
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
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
