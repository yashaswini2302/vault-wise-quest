import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth-context";
import { guestStore } from "./guest-store";
import { formatCurrency as fmt, formatCompact as fmtCompact } from "./format";

type CurrencyState = {
  currency: string;
  format: (amount: number) => string;
  formatCompact: (amount: number) => string;
  reload: () => Promise<void>;
};

const Ctx = createContext<CurrencyState | null>(null);

export function CurrencyProvider({ children }: { children: ReactNode }) {
  const { user, isGuest } = useAuth();
  const [currency, setCurrency] = useState("USD");

  const reload = useCallback(async () => {
    if (isGuest) {
      setCurrency(guestStore.readProfile().currency || "USD");
      return;
    }
    if (user) {
      const { data } = await supabase.from("profiles").select("currency").eq("id", user.id).maybeSingle();
      setCurrency(data?.currency || "USD");
    }
  }, [user, isGuest]);

  useEffect(() => { reload(); }, [reload]);

  useEffect(() => {
    const h = () => reload();
    window.addEventListener("currency-changed", h);
    window.addEventListener("guest-store-changed", h);
    return () => {
      window.removeEventListener("currency-changed", h);
      window.removeEventListener("guest-store-changed", h);
    };
  }, [reload]);

  const value = useMemo<CurrencyState>(() => ({
    currency,
    format: (amount: number) => fmt(amount, currency),
    formatCompact: (amount: number) => fmtCompact(amount, currency),
    reload,
  }), [currency, reload]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCurrency(): CurrencyState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useCurrency must be used inside CurrencyProvider");
  return v;
}
