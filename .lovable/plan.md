# Smart Expense Tracker — Build Plan

This is a large scope. I'll ship a **cohesive, production-quality v1** in this turn and follow up with the heavier extras. Everything below is real, working functionality — no placeholders.

## Scope for this build (v1)

**Foundation**
- Enable Lovable Cloud (Postgres + Auth + Storage + AI Gateway)
- Design system: premium fintech theme (dark default + light + system), glassmorphism, gradients, soft shadows, oklch tokens, Recharts theming
- Layout: responsive sidebar + topbar, page transitions, skeleton loaders, sonner toasts, FAB for quick add
- Auth: email login / register / forgot + reset password / remember me / guest mode (localStorage-only) / secure logout

**Database (RLS-scoped to `auth.uid()`)**
- `profiles`, `categories` (seeded defaults per user), `expenses`, `incomes`, `budgets` (monthly + per-category), `bills` (upcoming)
- Storage bucket `receipts` (private, owner-scoped)
- `user_roles` + `has_role()` for future admin

**Screens**
- Auth pages (login, register, forgot, reset)
- Dashboard: balance, monthly income/expense/savings, budget progress ring, financial health score (0–100 computed), income vs expense area chart, category pie, recent transactions, upcoming bills, AI insight widget, personalized greeting, quick actions
- Expenses: list + search/filter/sort, add/edit/delete modal, tags, notes, receipt upload, bulk delete
- Income: CRUD with source types
- Budgets: monthly + per-category with progress + overspend warnings
- Reports: daily/weekly/monthly/yearly + category-wise, CSV export (PDF/Excel added in follow-up)
- Analytics: pie, line, area, bar, heatmap
- AI Insights: Lovable AI Gateway (`google/gemini-3-flash-preview`) — spending summary, savings suggestions, pattern detection, personalized advice
- Receipt scanner: Gemini vision extracts merchant/amount/date/category → prefills expense form
- Notifications center: budget exceeded, bill reminders, milestones (computed client-side from data)
- Profile: edit profile, change password, currency, theme, notification prefs

**Guest mode**: mirrors the same UI backed by a localStorage adapter; "Upgrade account" migrates data into Supabase on signup.

## Follow-up (next turn, if you want)
- PDF + Excel export (jspdf, xlsx)
- Push-style bill reminders via scheduled edge job
- Multi-currency FX conversion
- Shared/household budgets

## Technical notes
- Stack per template: TanStack Start (not React Router) — same routing model, file-based. React Hook Form + Zod, Recharts, lucide-react, Tailwind v4 with oklch tokens.
- Auth-gated pages under `src/routes/_authenticated/`. Public: `/auth`, `/auth/reset-password`, `/`.
- AI + receipt OCR run through server functions using `LOVABLE_API_KEY`.
- All colors via semantic tokens in `src/styles.css`; no hardcoded hex in components.

Approve and I'll build v1 end-to-end.
