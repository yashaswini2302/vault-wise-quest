import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import {
  BarChart3, Bell, LayoutDashboard, LogOut, Menu, Moon, Receipt,
  Settings, Sparkles, Sun, Target, TrendingUp, Trophy, User, Wallet, X, Monitor,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme";
import { QuickExpenseButton } from "@/components/quick-expense-button";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/expenses",  label: "Expenses",  icon: Receipt },
  { to: "/income",    label: "Income",    icon: TrendingUp },
  { to: "/budgets",   label: "Budgets",   icon: Target },
  { to: "/goals",     label: "Goals",     icon: Trophy },
  { to: "/analytics", label: "Analytics", icon: BarChart3 },
  { to: "/insights",  label: "AI Insights", icon: Sparkles },
  { to: "/profile",   label: "Profile",   icon: User },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { user, isGuest, guestUser, signOut } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [unread, setUnread] = useState(0);

  const label = user?.user_metadata?.display_name || user?.email?.split("@")[0] || guestUser?.display_name || "Guest";

  useEffect(() => {
    let cancelled = false;
    const fetch = async () => {
      let count = 0;
      if (isGuest) count = guestStore.readNotifications().filter((n) => !n.read_at).length;
      else if (user) {
        const { count: c } = await supabase.from("notifications").select("*", { count: "exact", head: true }).is("read_at", null);
        count = c ?? 0;
      }
      if (!cancelled) setUnread(count);
    };
    fetch();
    const id = setInterval(fetch, 30000);
    const h = () => fetch();
    window.addEventListener("guest-store-changed", h);
    return () => { cancelled = true; clearInterval(id); window.removeEventListener("guest-store-changed", h); };
  }, [user, isGuest, pathname]);

  async function handleSignOut() {
    await signOut();
    toast.success("Signed out");
    navigate({ to: "/" });
  }

  const themes: Array<{ v: "light" | "dark" | "system"; Icon: typeof Sun }> = [
    { v: "light", Icon: Sun }, { v: "dark", Icon: Moon }, { v: "system", Icon: Monitor },
  ];

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Sidebar - desktop */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-sidebar-border bg-sidebar">
        <div className="flex items-center gap-2 px-6 py-5">
          <div className="h-9 w-9 rounded-xl gradient-primary shadow-glow flex items-center justify-center">
            <Wallet className="h-5 w-5 text-primary-foreground" />
          </div>
          <span className="font-display text-xl font-bold">Vault</span>
        </div>
        <nav className="flex-1 px-3 py-2 space-y-1">
          {NAV.map(({ to, label: l, icon: Icon }) => {
            const active = pathname === to || pathname.startsWith(to + "/");
            return (
              <Link
                key={to}
                to={to}
                className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-sidebar-accent text-sidebar-accent-foreground shadow-sm"
                    : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent/50"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-primary-glow" : ""}`} />
                {l}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-sidebar-border">
          <div className="glass rounded-xl p-3 flex items-center gap-3">
            <div className="h-9 w-9 rounded-full gradient-primary flex items-center justify-center text-primary-foreground font-semibold text-sm">
              {label.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold truncate">{label}</div>
              <div className="text-xs text-muted-foreground truncate">{isGuest ? "Guest mode" : user?.email}</div>
            </div>
            <button onClick={handleSignOut} title="Sign out" className="p-2 rounded-lg hover:bg-accent">
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile sidebar overlay */}
      {open && (
        <div className="lg:hidden fixed inset-0 z-40 bg-background/70 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <aside className="absolute inset-y-0 left-0 w-72 bg-sidebar border-r border-sidebar-border p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl gradient-primary flex items-center justify-center">
                  <Wallet className="h-5 w-5 text-primary-foreground" />
                </div>
                <span className="font-display text-xl font-bold">Vault</span>
              </div>
              <button onClick={() => setOpen(false)} className="p-2"><X className="h-5 w-5" /></button>
            </div>
            <nav className="space-y-1">
              {NAV.map(({ to, label: l, icon: Icon }) => (
                <Link key={to} to={to} onClick={() => setOpen(false)}
                  className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium hover:bg-sidebar-accent">
                  <Icon className="h-4 w-4" /> {l}
                </Link>
              ))}
            </nav>
          </aside>
        </div>
      )}

      {/* Main */}
      <div className="lg:pl-64">
        {/* Topbar */}
        <header className="sticky top-0 z-30 backdrop-blur-xl bg-background/70 border-b border-border">
          <div className="flex items-center justify-between px-4 md:px-8 py-3">
            <div className="flex items-center gap-2">
              <button className="lg:hidden p-2 rounded-lg hover:bg-accent" onClick={() => setOpen(true)}>
                <Menu className="h-5 w-5" />
              </button>
              <div className="lg:hidden font-display font-bold">Vault</div>
            </div>
            <div className="flex items-center gap-1">
              <div className="flex items-center rounded-xl border border-border overflow-hidden">
                {themes.map(({ v, Icon }) => (
                  <button key={v} onClick={() => setTheme(v)} title={v}
                    className={`p-2 transition ${theme === v ? "bg-accent text-foreground" : "text-muted-foreground hover:text-foreground"}`}>
                    <Icon className="h-4 w-4" />
                  </button>
                ))}
              </div>
              <Link to="/notifications" title="Notifications" className="relative p-2 rounded-lg hover:bg-accent">
                <Bell className="h-4 w-4" />
                {unread > 0 && (
                  <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center">
                    {unread > 9 ? "9+" : unread}
                  </span>
                )}
              </Link>
              <Link to="/profile" title="Profile" className="p-2 rounded-lg hover:bg-accent hidden md:inline-flex">
                <Settings className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </header>

        <main className="px-4 md:px-8 py-6 max-w-[1400px] mx-auto animate-fade-in-up">
          {children}
        </main>
      </div>

      {/* Floating Action Button */}
      <QuickExpenseButton />
    </div>
  );
}
