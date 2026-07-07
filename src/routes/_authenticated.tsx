import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { AppShell } from "@/components/app-shell";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { guestStore } from "@/lib/guest-store";
import { RobotProvider } from "@/components/robot-context";
import { RobotAssistant } from "@/components/robot-assistant";
import { CurrencyProvider } from "@/lib/currency";

export const Route = createFileRoute("/_authenticated")({
  component: AuthedLayout,
});

function AuthedLayout() {
  const { user, isGuest, loading } = useAuth();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    if (!loading && !user && !isGuest) navigate({ to: "/auth" });
  }, [user, isGuest, loading, navigate]);

  // Onboarding gate — runs once after auth resolves
  useEffect(() => {
    if (loading || checked) return;
    if (pathname.startsWith("/onboarding")) { setChecked(true); return; }
    (async () => {
      let done = true;
      if (isGuest) done = guestStore.readProfile().onboarding_completed;
      else if (user) {
        const { data } = await supabase.from("profiles").select("onboarding_completed").eq("id", user.id).maybeSingle();
        done = !!data?.onboarding_completed;
      }
      setChecked(true);
      if (!done) navigate({ to: "/onboarding" });
    })();
  }, [loading, user, isGuest, pathname, checked, navigate]);

  if (loading || (!user && !isGuest)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-6 w-6 animate-spin text-primary-glow" />
      </div>
    );
  }

  return (
    <CurrencyProvider>
      <RobotProvider>
        <AppShell>
          <Outlet />
        </AppShell>
        <RobotAssistant />
      </RobotProvider>
    </CurrencyProvider>
  );
}
