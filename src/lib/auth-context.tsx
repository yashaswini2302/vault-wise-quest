import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Session, User } from "@supabase/supabase-js";

type GuestUser = { id: "guest"; email: string; display_name: string };

type AuthState = {
  loading: boolean;
  session: Session | null;
  user: User | null;
  isGuest: boolean;
  guestUser: GuestUser | null;
  signIn: (email: string, password: string, remember?: boolean) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, displayName: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ error?: string }>;
  startGuest: () => void;
};

const Ctx = createContext<AuthState | null>(null);
const GUEST_KEY = "expense-tracker-guest";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [guestUser, setGuestUser] = useState<GuestUser | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      setUser(s?.user ?? null);
    });
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    if (typeof window !== "undefined") {
      const raw = localStorage.getItem(GUEST_KEY);
      if (raw) {
        try { setGuestUser(JSON.parse(raw)); } catch { /* ignore */ }
      }
    }
    return () => sub.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthState>(() => ({
    loading,
    session,
    user,
    isGuest: !user && !!guestUser,
    guestUser,
    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) return { error: error.message };
      localStorage.removeItem(GUEST_KEY);
      setGuestUser(null);
      return {};
    },
    signUp: async (email, password, displayName) => {
      const redirectTo = typeof window !== "undefined" ? window.location.origin : undefined;
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName }, emailRedirectTo: redirectTo },
      });
      if (error) return { error: error.message };
      localStorage.removeItem(GUEST_KEY);
      setGuestUser(null);
      return {};
    },
    signOut: async () => {
      await supabase.auth.signOut();
      localStorage.removeItem(GUEST_KEY);
      setGuestUser(null);
    },
    requestPasswordReset: async (email) => {
      const redirectTo = typeof window !== "undefined"
        ? `${window.location.origin}/auth/reset-password`
        : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
      if (error) return { error: error.message };
      return {};
    },
    startGuest: () => {
      const g: GuestUser = { id: "guest", email: "guest@local", display_name: "Guest" };
      localStorage.setItem(GUEST_KEY, JSON.stringify(g));
      setGuestUser(g);
    },
  }), [loading, session, user, guestUser]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be inside AuthProvider");
  return v;
}
