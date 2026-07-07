# Smart Expense Tracker — Enhancement Plan

Scope: additive only. Keep all existing auth, DB, AI, charts, receipt scanner, expenses/income/budgets/analytics/insights/profile routes working.

## 1. Database (single migration)

- Extend `public.profiles` with:
  `monthly_income`, `fixed_expenses`, `variable_expenses`, `current_savings`, `emergency_fund_goal` (numeric), `salary_date` (int 1–31), `financial_goal` (text), `onboarding_completed` (bool default false).
- New table `public.savings_goals` (`user_id`, `name`, `target_amount`, `saved_amount`, `target_date`, `icon`, `color`, `completed_at`) with owner RLS + GRANTs.
- New table `public.notifications` (`user_id`, `title`, `body`, `kind`, `read_at`) with owner RLS + GRANTs.

## 2. Onboarding

- New route `src/routes/_authenticated/onboarding.tsx`: 5-step wizard (Income → Fixed/Variable → Savings + current → Salary date + currency → Financial goal), progress bar, Skip and Back/Next.
- `_authenticated/route.tsx` gate: after auth, if `profile.onboarding_completed === false` and route ≠ `/onboarding`, redirect once. Skip sets `onboarding_completed=true` without values.
- Guest mode: same wizard, stored in localStorage via `guest-store`.

## 3. Financial Settings

- New route `src/routes/_authenticated/profile.financial.tsx` (sub-tab on Profile) to edit all onboarding fields + monthly budget + emergency fund goal.
- Values feed dashboard via existing `useAppData` (extend to expose profile financials).

## 4. Dashboard upgrades

- Replace/augment stat cards with 6 animated-counter cards (Income, Expenses, Remaining Balance, Savings Progress, Budget Remaining, Health Score) using a small `<AnimatedNumber>` component (rAF tween).
- Add circular **Monthly Budget Tracker** (SVG ring) — green under budget, red over. Uses `profile.monthly_budget` (fallback to sum of category budgets).
- Keep existing health ring, charts, category pie, upcoming bills, recent transactions, AI insight card.

## 5. Smart insights

- Extend `generateInsights` server fn payload with `profile` (income, budget, savings goal, current savings, fixed expenses) and previous-month category totals so Gemini returns personalized, non-generic tips.

## 6. Robot assistant (global)

- `src/components/robot-assistant.tsx`: pure CSS/SVG cartoon robot fixed bottom-right (above FAB offset). Idle float, blink, eye-tracks cursor, wave every ~20s, bounce on click, mood props (`happy|worried|sleeping|celebrating`). Sleeps after 60s inactivity, wakes on mousemove.
- Mood driven from a lightweight `RobotContext` (`setMood`, `celebrate`); expenses/income forms and goal completion call it via toast-adjacent hooks.
- Click opens `Sheet` panel with greeting using `display_name`, quick-action buttons that call `generateInsights`/`chatAssistant` and render markdown responses.
- New server fn `chatAssistant({ prompt, context })` in `ai.functions.ts` using `google/gemini-3-flash-preview`, sends full user financial snapshot (income, expenses summary, budgets, goals). Non-streaming, returns text.
- Mounted once in `_authenticated/route.tsx` so it appears on every protected page. Never covers primary UI — offset from FAB and mobile bottom nav.

## 7. Goals & Savings

- New route `src/routes/_authenticated/goals.tsx`: create/edit/delete goals, progress bar, ETA based on current monthly savings rate, confetti (`canvas-confetti`) on completion, celebration mood on robot.
- Sidebar link added.

## 8. Notifications

- New route `src/routes/_authenticated/notifications.tsx` listing cards with mark-read.
- Client-side generator on dashboard load creates entries for: budget ≥80%, overspend, upcoming bills within 3 days, savings goal milestones (25/50/75/100%). Dedup by `(kind, ref, month)` client-side.
- Topbar bell badge with unread count.

## 9. Animations & polish

- Add utility keyframes in `styles.css`: `coin-drop`, `receipt-slide`, `jar-fill`, `pop`. Trigger on relevant success handlers.
- Confetti dep: `canvas-confetti`.
- Keep animations lightweight, respect `prefers-reduced-motion`.

## 10. Income sources / expense categories

- Existing `incomes.source` already supports salary/freelance/business/investments/other — expose selector in `income-form.tsx` and add "Income growth" line chart on Income page.
- Categories already seeded; ensure custom-category creation still works (existing Categories logic in Budgets — keep as-is).

## Technical notes

- Files added: `robot-assistant.tsx`, `animated-number.tsx`, `robot-context.tsx`, `goals.tsx`, `notifications.tsx`, `profile.financial.tsx`, `onboarding.tsx`, plus one migration.
- Files edited: `_authenticated/route.tsx` (mount robot + onboarding redirect), `dashboard.tsx` (new cards + budget ring), `ai.functions.ts` (chatAssistant + richer insights), `data.ts` (expose profile financials, goals, notifications), `income-form.tsx` (source), `income.tsx` (growth chart), `app-shell.tsx` (nav links + bell), `styles.css` (keyframes).
- No changes to auth flow, existing table columns, receipt scanner, or existing charts logic.
- Verify: `tsgo --noEmit` + manual dashboard render check.

Ready to build on approval.
