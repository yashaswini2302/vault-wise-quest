import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, X } from "lucide-react";
import { useMutations, type Income } from "@/lib/data";
import { useRobot } from "@/components/robot-context";

const schema = z.object({
  amount: z.coerce.number().positive(),
  source: z.enum(["salary", "freelance", "investment", "business", "other"]),
  notes: z.string().max(500).optional(),
  occurred_on: z.string().min(1),
});
type FormValues = z.infer<typeof schema>;

export function IncomeFormDialog({
  open, onOpenChange, initial,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Income | null;
}) {
  const { addIncome, updateIncome } = useMutations();
  const robot = useRobot();
  const { register, handleSubmit, reset, formState } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: undefined as unknown as number,
      source: "salary",
      notes: "",
      occurred_on: new Date().toISOString().slice(0, 10),
    },
  });

  useEffect(() => {
    if (!open) return;
    if (initial) reset({
      amount: initial.amount, source: initial.source,
      notes: initial.notes ?? "", occurred_on: initial.occurred_on,
    });
    else reset({
      amount: undefined as unknown as number, source: "salary",
      notes: "", occurred_on: new Date().toISOString().slice(0, 10),
    });
  }, [open, initial, reset]);

  async function onSubmit(v: FormValues) {
    try {
      const payload = { amount: v.amount, source: v.source, notes: v.notes || null, occurred_on: v.occurred_on };
      if (initial) { await updateIncome(initial.id, payload); toast.success("Income updated"); robot.happy("Awesome! Your income has been recorded."); }
      else { await addIncome(payload); toast.success("Income added"); robot.celebrate("Awesome! Your income has been recorded. 💰"); }
      onOpenChange(false);
    } catch (err: any) { toast.error(err.message ?? "Save failed"); }
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-background/70 backdrop-blur-sm animate-fade-in-up" onClick={() => onOpenChange(false)}>
      <div className="w-full sm:max-w-lg glass rounded-3xl shadow-elegant" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <h3 className="font-display text-xl font-bold">{initial ? "Edit income" : "Add income"}</h3>
          <button onClick={() => onOpenChange(false)} className="p-2 rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Amount</label>
              <input type="number" step="0.01" autoFocus {...register("amount")}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-lg font-semibold outline-none focus:ring-2 focus:ring-ring" />
              {formState.errors.amount && <p className="mt-1 text-xs text-destructive">{formState.errors.amount.message}</p>}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Date</label>
              <input type="date" {...register("occurred_on")}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Source</label>
            <select {...register("source")}
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring">
              <option value="salary">Salary</option>
              <option value="freelance">Freelance</option>
              <option value="investment">Investment</option>
              <option value="business">Business</option>
              <option value="other">Other</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Notes</label>
            <textarea rows={2} {...register("notes")}
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => onOpenChange(false)} className="rounded-xl px-4 py-2 text-sm hover:bg-accent">Cancel</button>
            <button type="submit" disabled={formState.isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-elegant disabled:opacity-60">
              {formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />} Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
