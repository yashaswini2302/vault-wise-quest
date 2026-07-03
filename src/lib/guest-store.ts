// Guest storage: mirrors the app data model in localStorage so guest users
// can use every feature without a Supabase account. Data is namespaced and
// discarded on sign-in when the user creates a real account (they can also
// keep it — we don't migrate silently).

export type GuestCategory = {
  id: string; name: string; icon: string; color: string; kind: "expense" | "income";
};
export type GuestExpense = {
  id: string; amount: number; category_id: string | null; merchant: string | null;
  notes: string | null; tags: string[]; receipt_url: string | null; occurred_on: string;
  created_at: string;
};
export type GuestIncome = {
  id: string; amount: number; source: "salary" | "freelance" | "investment" | "business" | "other";
  notes: string | null; occurred_on: string; created_at: string;
};
export type GuestBudget = {
  id: string; category_id: string | null; amount: number; month: string;
};
export type GuestBill = {
  id: string; name: string; amount: number; due_date: string; category_id: string | null;
  recurrence: "once" | "weekly" | "monthly" | "yearly"; is_paid: boolean;
};

type Store = {
  categories: GuestCategory[];
  expenses: GuestExpense[];
  incomes: GuestIncome[];
  budgets: GuestBudget[];
  bills: GuestBill[];
};

const KEY = "expense-tracker-guest-data";

const DEFAULT_CATEGORIES: GuestCategory[] = [
  { id: "c-food",   name: "Food & Dining", icon: "UtensilsCrossed", color: "#f97316", kind: "expense" },
  { id: "c-groc",   name: "Groceries",     icon: "ShoppingCart",    color: "#22c55e", kind: "expense" },
  { id: "c-trans",  name: "Transport",     icon: "Car",             color: "#0ea5e9", kind: "expense" },
  { id: "c-shop",   name: "Shopping",      icon: "ShoppingBag",     color: "#ec4899", kind: "expense" },
  { id: "c-ent",    name: "Entertainment", icon: "Film",            color: "#a855f7", kind: "expense" },
  { id: "c-bills",  name: "Bills & Utilities", icon: "Receipt",     color: "#eab308", kind: "expense" },
  { id: "c-health", name: "Health",        icon: "HeartPulse",      color: "#ef4444", kind: "expense" },
  { id: "c-travel", name: "Travel",        icon: "Plane",           color: "#14b8a6", kind: "expense" },
  { id: "c-edu",    name: "Education",     icon: "GraduationCap",   color: "#6366f1", kind: "expense" },
  { id: "c-other",  name: "Other",         icon: "Tag",             color: "#64748b", kind: "expense" },
  { id: "c-sal",    name: "Salary",        icon: "Briefcase",       color: "#10b981", kind: "income" },
  { id: "c-free",   name: "Freelance",     icon: "Laptop",          color: "#3b82f6", kind: "income" },
  { id: "c-inv",    name: "Investments",   icon: "TrendingUp",      color: "#8b5cf6", kind: "income" },
  { id: "c-biz",    name: "Business",      icon: "Building2",       color: "#f59e0b", kind: "income" },
  { id: "c-oinc",   name: "Other Income",  icon: "Wallet",          color: "#64748b", kind: "income" },
];

function empty(): Store {
  return { categories: DEFAULT_CATEGORIES, expenses: [], incomes: [], budgets: [], bills: [] };
}

function read(): Store {
  if (typeof window === "undefined") return empty();
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const parsed = JSON.parse(raw) as Partial<Store>;
    return { ...empty(), ...parsed };
  } catch { return empty(); }
}

function write(s: Store) {
  if (typeof window === "undefined") return;
  localStorage.setItem(KEY, JSON.stringify(s));
  window.dispatchEvent(new CustomEvent("guest-store-changed"));
}

const uid = () => (typeof crypto !== "undefined" ? crypto.randomUUID() : `id-${Date.now()}-${Math.random()}`);

export const guestStore = {
  read,
  reset: () => write(empty()),
  addExpense(e: Omit<GuestExpense, "id" | "created_at">) {
    const s = read();
    s.expenses.unshift({ ...e, id: uid(), created_at: new Date().toISOString() });
    write(s);
  },
  updateExpense(id: string, patch: Partial<GuestExpense>) {
    const s = read();
    s.expenses = s.expenses.map((x) => (x.id === id ? { ...x, ...patch } : x));
    write(s);
  },
  deleteExpense(id: string) {
    const s = read();
    s.expenses = s.expenses.filter((x) => x.id !== id);
    write(s);
  },
  addIncome(i: Omit<GuestIncome, "id" | "created_at">) {
    const s = read();
    s.incomes.unshift({ ...i, id: uid(), created_at: new Date().toISOString() });
    write(s);
  },
  updateIncome(id: string, patch: Partial<GuestIncome>) {
    const s = read();
    s.incomes = s.incomes.map((x) => (x.id === id ? { ...x, ...patch } : x));
    write(s);
  },
  deleteIncome(id: string) {
    const s = read();
    s.incomes = s.incomes.filter((x) => x.id !== id);
    write(s);
  },
  upsertBudget(b: Omit<GuestBudget, "id"> & { id?: string }) {
    const s = read();
    const existing = s.budgets.find(
      (x) => x.month === b.month && x.category_id === b.category_id,
    );
    if (existing) {
      s.budgets = s.budgets.map((x) => (x.id === existing.id ? { ...x, amount: b.amount } : x));
    } else {
      s.budgets.push({ ...b, id: b.id ?? uid() });
    }
    write(s);
  },
  deleteBudget(id: string) {
    const s = read();
    s.budgets = s.budgets.filter((x) => x.id !== id);
    write(s);
  },
  addBill(b: Omit<GuestBill, "id">) {
    const s = read();
    s.bills.push({ ...b, id: uid() });
    write(s);
  },
  updateBill(id: string, patch: Partial<GuestBill>) {
    const s = read();
    s.bills = s.bills.map((x) => (x.id === id ? { ...x, ...patch } : x));
    write(s);
  },
  deleteBill(id: string) {
    const s = read();
    s.bills = s.bills.filter((x) => x.id !== id);
    write(s);
  },
};
