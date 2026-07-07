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
export type GuestSavingsGoal = {
  id: string; name: string; target_amount: number; saved_amount: number;
  target_date: string | null; icon: string; color: string; completed_at: string | null;
  created_at: string;
};
export type GuestNotification = {
  id: string; title: string; body: string | null; kind: "info" | "success" | "warning" | "error";
  ref: string | null; read_at: string | null; created_at: string;
};
export type GuestProfile = {
  monthly_income: number; monthly_budget: number; fixed_expenses: number; variable_expenses: number;
  monthly_savings_goal: number; current_savings: number; emergency_fund_goal: number;
  salary_date: number; currency: string; financial_goal: string;
  onboarding_completed: boolean;
};

type Store = {
  categories: GuestCategory[];
  expenses: GuestExpense[];
  incomes: GuestIncome[];
  budgets: GuestBudget[];
  bills: GuestBill[];
  goals: GuestSavingsGoal[];
  notifications: GuestNotification[];
  profile: GuestProfile;
};

const KEY = "expense-tracker-guest-data";

// Canonical default categories. Also used to seed a signed-in user's
// account (see src/lib/data.ts) when they have none yet.
export const DEFAULT_CATEGORY_SEED: Array<Omit<GuestCategory, "id">> = [
  { name: "Food & Dining",     icon: "UtensilsCrossed", color: "#f97316", kind: "expense" },
  { name: "Groceries",         icon: "ShoppingCart",    color: "#22c55e", kind: "expense" },
  { name: "Transportation",    icon: "Car",             color: "#0ea5e9", kind: "expense" },
  { name: "Fuel",              icon: "Fuel",            color: "#f43f5e", kind: "expense" },
  { name: "Shopping",          icon: "ShoppingBag",     color: "#ec4899", kind: "expense" },
  { name: "Entertainment",     icon: "Film",            color: "#a855f7", kind: "expense" },
  { name: "Bills & Utilities", icon: "Receipt",         color: "#eab308", kind: "expense" },
  { name: "Rent",              icon: "Home",            color: "#f59e0b", kind: "expense" },
  { name: "Healthcare",        icon: "HeartPulse",      color: "#ef4444", kind: "expense" },
  { name: "Education",         icon: "GraduationCap",   color: "#6366f1", kind: "expense" },
  { name: "Travel",            icon: "Plane",           color: "#14b8a6", kind: "expense" },
  { name: "Insurance",         icon: "ShieldCheck",     color: "#0891b2", kind: "expense" },
  { name: "Gifts",             icon: "Gift",            color: "#d946ef", kind: "expense" },
  { name: "Pets",              icon: "PawPrint",        color: "#84cc16", kind: "expense" },
  { name: "Personal Care",     icon: "Sparkles",        color: "#fb7185", kind: "expense" },
  { name: "Subscription",      icon: "Repeat",          color: "#8b5cf6", kind: "expense" },
  { name: "Taxes",             icon: "Landmark",        color: "#94a3b8", kind: "expense" },
  { name: "Other",             icon: "Tag",             color: "#64748b", kind: "expense" },
  { name: "Salary",            icon: "Briefcase",       color: "#10b981", kind: "income" },
  { name: "Investment",        icon: "TrendingUp",      color: "#8b5cf6", kind: "income" },
  { name: "Business",          icon: "Building2",       color: "#f59e0b", kind: "income" },
  { name: "Other Income",      icon: "Wallet",          color: "#64748b", kind: "income" },
];

const DEFAULT_CATEGORIES: GuestCategory[] = DEFAULT_CATEGORY_SEED.map((c, i) => ({
  ...c,
  id: `c-${i}-${c.name.toLowerCase().replace(/[^a-z]+/g, "-")}`,
}));

const DEFAULT_PROFILE: GuestProfile = {
  monthly_income: 0, monthly_budget: 0, fixed_expenses: 0, variable_expenses: 0,
  monthly_savings_goal: 0, current_savings: 0, emergency_fund_goal: 0,
  salary_date: 1, currency: "USD", financial_goal: "Emergency Fund",
  onboarding_completed: false,
};

function empty(): Store {
  return {
    categories: DEFAULT_CATEGORIES, expenses: [], incomes: [], budgets: [], bills: [],
    goals: [], notifications: [], profile: DEFAULT_PROFILE,
  };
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
  // Goals
  readGoals: () => read().goals,
  addGoal(g: Omit<GuestSavingsGoal, "id" | "created_at" | "completed_at" | "saved_amount" | "icon" | "color"> & Partial<Pick<GuestSavingsGoal, "saved_amount" | "icon" | "color" | "completed_at">>) {
    const s = read();
    s.goals.unshift({
      id: uid(), name: g.name, target_amount: g.target_amount,
      saved_amount: g.saved_amount ?? 0, target_date: g.target_date ?? null,
      icon: g.icon ?? "Target", color: g.color ?? "#7c3aed",
      completed_at: g.completed_at ?? null, created_at: new Date().toISOString(),
    });
    write(s);
  },
  updateGoal(id: string, patch: Partial<GuestSavingsGoal>) {
    const s = read();
    s.goals = s.goals.map((x) => (x.id === id ? { ...x, ...patch } : x));
    write(s);
  },
  deleteGoal(id: string) {
    const s = read();
    s.goals = s.goals.filter((x) => x.id !== id);
    write(s);
  },
  // Notifications
  readNotifications: () => read().notifications,
  addNotification(n: Omit<GuestNotification, "id" | "created_at" | "read_at"> & { read_at?: string | null }) {
    const s = read();
    s.notifications.unshift({
      id: uid(), created_at: new Date().toISOString(), read_at: n.read_at ?? null,
      title: n.title, body: n.body ?? null, kind: n.kind, ref: n.ref ?? null,
    });
    write(s);
  },
  markAllNotificationsRead() {
    const s = read();
    const now = new Date().toISOString();
    s.notifications = s.notifications.map((n) => n.read_at ? n : { ...n, read_at: now });
    write(s);
  },
  // Profile
  readProfile: () => read().profile,
  setProfile(patch: Partial<GuestProfile> & { skipped?: boolean }) {
    const s = read();
    s.profile = { ...s.profile, ...patch };
    write(s);
  },
};
