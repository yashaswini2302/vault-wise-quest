import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth-context";
import { guestStore, DEFAULT_CATEGORY_SEED, type GuestBill, type GuestBudget, type GuestCategory, type GuestExpense, type GuestIncome } from "./guest-store";

export type Category = GuestCategory;
export type Expense = GuestExpense;
export type Income = GuestIncome;
export type Budget = GuestBudget;
export type Bill = GuestBill;

export type AppData = {
  loading: boolean;
  categories: Category[];
  expenses: Expense[];
  incomes: Income[];
  budgets: Budget[];
  bills: Bill[];
  reload: () => Promise<void>;
};

export function useAppData(): AppData {
  const { user, isGuest } = useAuth();
  const [state, setState] = useState<Omit<AppData, "reload" | "loading">>({
    categories: [], expenses: [], incomes: [], budgets: [], bills: [],
  });
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (isGuest) {
      const s = guestStore.read();
      setState(s);
      setLoading(false);
      return;
    }
    if (!user) { setLoading(false); return; }
    setLoading(true);

    // Self-heal: make sure the signed-in user has a profile row and the
    // default categories. This covers accounts created before the DB trigger
    // was in place (which otherwise leaves the category dropdown empty).
    await supabase.from("profiles").upsert({ id: user.id }, { onConflict: "id" });
    const existing = await supabase.from("categories").select("id").eq("user_id", user.id).limit(1);
    if (!existing.error && (existing.data?.length ?? 0) === 0) {
      await supabase.from("categories").insert(
        DEFAULT_CATEGORY_SEED.map((c) => ({ ...c, user_id: user.id })),
      );
    }

    const [c, e, i, b, bi] = await Promise.all([
      supabase.from("categories").select("*").order("name"),
      supabase.from("expenses").select("*").order("occurred_on", { ascending: false }),
      supabase.from("incomes").select("*").order("occurred_on", { ascending: false }),
      supabase.from("budgets").select("*"),
      supabase.from("bills").select("*").order("due_date"),
    ]);
    setState({
      categories: (c.data ?? []) as Category[],
      expenses: (e.data ?? []).map((x: any) => ({ ...x, tags: x.tags ?? [] })) as Expense[],
      incomes: (i.data ?? []) as Income[],
      budgets: (b.data ?? []) as Budget[],
      bills: (bi.data ?? []) as Bill[],
    });
    setLoading(false);
  }, [user, isGuest]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!isGuest) return;
    const h = () => load();
    window.addEventListener("guest-store-changed", h);
    return () => window.removeEventListener("guest-store-changed", h);
  }, [isGuest, load]);

  return { ...state, loading, reload: load };
}

// Mutation helpers unified across guest / supabase
export function useMutations() {
  const { user, isGuest } = useAuth();

  return {
    async addExpense(input: Omit<Expense, "id" | "created_at">) {
      if (isGuest) return guestStore.addExpense(input);
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("expenses").insert({ ...input, user_id: user.id });
      if (error) throw error;
    },
    async updateExpense(id: string, patch: Partial<Expense>) {
      if (isGuest) return guestStore.updateExpense(id, patch);
      const { error } = await supabase.from("expenses").update(patch).eq("id", id);
      if (error) throw error;
    },
    async deleteExpense(id: string) {
      if (isGuest) return guestStore.deleteExpense(id);
      const { error } = await supabase.from("expenses").delete().eq("id", id);
      if (error) throw error;
    },
    async bulkDeleteExpenses(ids: string[]) {
      if (isGuest) { ids.forEach((id) => guestStore.deleteExpense(id)); return; }
      const { error } = await supabase.from("expenses").delete().in("id", ids);
      if (error) throw error;
    },
    async addIncome(input: Omit<Income, "id" | "created_at">) {
      if (isGuest) return guestStore.addIncome(input);
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("incomes").insert({ ...input, user_id: user.id });
      if (error) throw error;
    },
    async updateIncome(id: string, patch: Partial<Income>) {
      if (isGuest) return guestStore.updateIncome(id, patch);
      const { error } = await supabase.from("incomes").update(patch).eq("id", id);
      if (error) throw error;
    },
    async deleteIncome(id: string) {
      if (isGuest) return guestStore.deleteIncome(id);
      const { error } = await supabase.from("incomes").delete().eq("id", id);
      if (error) throw error;
    },
    async upsertBudget(input: Omit<Budget, "id"> & { id?: string }) {
      if (isGuest) return guestStore.upsertBudget(input);
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase
        .from("budgets")
        .upsert(
          { ...input, user_id: user.id },
          { onConflict: "user_id,category_id,month" },
        );
      if (error) throw error;
    },
    async deleteBudget(id: string) {
      if (isGuest) return guestStore.deleteBudget(id);
      const { error } = await supabase.from("budgets").delete().eq("id", id);
      if (error) throw error;
    },
    async addBill(input: Omit<Bill, "id">) {
      if (isGuest) return guestStore.addBill(input);
      if (!user) throw new Error("Not authenticated");
      const { error } = await supabase.from("bills").insert({ ...input, user_id: user.id });
      if (error) throw error;
    },
    async updateBill(id: string, patch: Partial<Bill>) {
      if (isGuest) return guestStore.updateBill(id, patch);
      const { error } = await supabase.from("bills").update(patch).eq("id", id);
      if (error) throw error;
    },
    async deleteBill(id: string) {
      if (isGuest) return guestStore.deleteBill(id);
      const { error } = await supabase.from("bills").delete().eq("id", id);
      if (error) throw error;
    },
    async uploadReceipt(file: File): Promise<string | null> {
      if (isGuest) {
        // guest: store as data URL (small only)
        if (file.size > 500_000) return null;
        return await new Promise((res) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.readAsDataURL(file);
        });
      }
      if (!user) throw new Error("Not authenticated");
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_")}`;
      const { error } = await supabase.storage.from("receipts").upload(path, file);
      if (error) throw error;
      const { data } = await supabase.storage.from("receipts").createSignedUrl(path, 60 * 60 * 24 * 30);
      return data?.signedUrl ?? null;
    },
  };
}
