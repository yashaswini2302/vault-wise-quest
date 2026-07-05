import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Bell, Check, AlertTriangle, TrendingUp, Info, Loader2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { supabase } from "@/integrations/supabase/client";
import { guestStore, type GuestNotification } from "@/lib/guest-store";

export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => ({ meta: [{ title: "Notifications — Vault" }] }),
  component: NotificationsPage,
});

function NotificationsPage() {
  const { user, isGuest } = useAuth();
  const [items, setItems] = useState<GuestNotification[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    if (isGuest) setItems(guestStore.readNotifications());
    else if (user) {
      const { data } = await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100);
      setItems((data ?? []) as GuestNotification[]);
    }
    setLoading(false);
  }
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user, isGuest]);

  async function markAll() {
    if (isGuest) guestStore.markAllNotificationsRead();
    else await supabase.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
    load();
  }

  const icons = { warning: AlertTriangle, success: TrendingUp, info: Info, error: AlertTriangle } as const;

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold">Notifications</h1>
          <p className="text-sm text-muted-foreground">Alerts, milestones, and reminders.</p>
        </div>
        <button onClick={markAll} className="inline-flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-sm hover:bg-accent">
          <Check className="h-4 w-4" /> Mark all read
        </button>
      </div>
      {loading ? (
        <div className="glass rounded-3xl p-10 text-center"><Loader2 className="h-6 w-6 animate-spin mx-auto text-primary-glow" /></div>
      ) : items.length === 0 ? (
        <div className="glass rounded-3xl p-10 text-center">
          <Bell className="h-10 w-10 mx-auto text-primary-glow mb-2" />
          <p className="font-medium">You're all caught up</p>
          <p className="text-sm text-muted-foreground">New alerts will show up here.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((n) => {
            const Icon = (icons as any)[n.kind] ?? Info;
            const unread = !n.read_at;
            return (
              <li key={n.id} className={`glass rounded-2xl p-4 shadow-sm flex gap-3 ${unread ? "ring-1 ring-primary/40" : "opacity-80"}`}>
                <div className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                  n.kind === "warning" ? "bg-warning/20 text-warning" :
                  n.kind === "success" ? "bg-success/20 text-success" :
                  n.kind === "error" ? "bg-destructive/20 text-destructive" :
                  "bg-info/20 text-info"
                }`}><Icon className="h-4 w-4" /></div>
                <div className="flex-1 min-w-0">
                  <div className="font-semibold text-sm">{n.title}</div>
                  {n.body && <div className="text-sm text-muted-foreground mt-0.5">{n.body}</div>}
                  <div className="text-xs text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</div>
                </div>
                {unread && <span className="h-2 w-2 rounded-full bg-primary shrink-0 mt-1" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
