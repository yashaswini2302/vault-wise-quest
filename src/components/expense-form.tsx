import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { Loader2, Upload, X, Sparkles } from "lucide-react";
import { useAppData, useMutations, type Expense } from "@/lib/data";
import { useAuth } from "@/lib/auth-context";
import { scanReceipt } from "@/lib/ai.functions";
import { useRobot } from "@/components/robot-context";

const schema = z.object({
  amount: z.coerce.number().positive("Enter an amount"),
  category_id: z.string().min(1, "Pick a category"),
  merchant: z.string().max(120).optional(),
  notes: z.string().max(500).optional(),
  tags: z.string().max(200).optional(),
  occurred_on: z.string().min(1),
});
type FormValues = z.infer<typeof schema>;

export function ExpenseFormDialog({
  open, onOpenChange, initial,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initial?: Expense | null;
}) {
  const { categories } = useAppData();
  const { isGuest } = useAuth();
  const { addExpense, updateExpense, uploadReceipt } = useMutations();
  const robot = useRobot();
  const expenseCats = useMemo(() => categories.filter((c) => c.kind === "expense"), [categories]);

  const { register, handleSubmit, reset, formState, setValue, watch } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      amount: undefined as unknown as number,
      category_id: expenseCats[0]?.id ?? "",
      merchant: "",
      notes: "",
      tags: "",
      occurred_on: new Date().toISOString().slice(0, 10),
    },
  });

  const [receiptUrl, setReceiptUrl] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (initial) {
      reset({
        amount: initial.amount,
        category_id: initial.category_id ?? expenseCats[0]?.id ?? "",
        merchant: initial.merchant ?? "",
        notes: initial.notes ?? "",
        tags: (initial.tags ?? []).join(", "),
        occurred_on: initial.occurred_on,
      });
      setReceiptUrl(initial.receipt_url ?? null);
    } else {
      reset({
        amount: undefined as unknown as number,
        category_id: expenseCats[0]?.id ?? "",
        merchant: "",
        notes: "",
        tags: "",
        occurred_on: new Date().toISOString().slice(0, 10),
      });
      setReceiptUrl(null);
    }
  }, [open, initial, expenseCats, reset]);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const url = await uploadReceipt(file);
      if (url) setReceiptUrl(url);
    } catch (err: any) { toast.error(err.message ?? "Upload failed"); }

    // AI scan (only for signed-in users; gateway needs a bearer token)
    if (!isGuest && file.size < 4_000_000) {
      setScanning(true);
      try {
        const dataUrl: string = await new Promise((res) => {
          const r = new FileReader();
          r.onload = () => res(String(r.result));
          r.readAsDataURL(file);
        });
        const result = await scanReceipt({
          data: { imageDataUrl: dataUrl, categoryNames: expenseCats.map((c) => c.name) },
        });
        if (result.amount) setValue("amount", result.amount);
        if (result.merchant) setValue("merchant", result.merchant);
        if (result.date) setValue("occurred_on", result.date);
        if (result.notes) setValue("notes", result.notes);
        const match = expenseCats.find((c) => c.name.toLowerCase() === result.category?.toLowerCase());
        if (match) setValue("category_id", match.id);
        toast.success("Receipt scanned");
      } catch (err: any) {
        toast.error(err.message ?? "Scan failed");
      } finally { setScanning(false); }
    }
  }

  async function onSubmit(v: FormValues) {
    const tags = (v.tags ?? "").split(",").map((t) => t.trim()).filter(Boolean);
    const payload = {
      amount: v.amount,
      category_id: v.category_id,
      merchant: v.merchant || null,
      notes: v.notes || null,
      tags,
      occurred_on: v.occurred_on,
      receipt_url: receiptUrl,
    };
    try {
      if (initial) {
        await updateExpense(initial.id, payload);
        toast.success("Expense updated");
        robot.happy("Done! I've updated your spending.");
      } else {
        await addExpense(payload);
        toast.success("Expense added");
        robot.happy("Done! I've updated your spending.");
      }
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err.message ?? "Save failed");
    }
  }

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-background/70 backdrop-blur-sm animate-fade-in-up" onClick={() => onOpenChange(false)}>
      <div className="w-full sm:max-w-lg glass rounded-t-3xl sm:rounded-3xl shadow-elegant" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div>
            <h3 className="font-display text-xl font-bold">{initial ? "Edit expense" : "Add expense"}</h3>
            <p className="text-xs text-muted-foreground">Track your spending in seconds.</p>
          </div>
          <button onClick={() => onOpenChange(false)} className="p-2 rounded-lg hover:bg-accent"><X className="h-4 w-4" /></button>
        </div>
        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-muted-foreground">Amount</label>
              <input
                type="number" step="0.01" inputMode="decimal" autoFocus
                {...register("amount")}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-lg font-semibold outline-none focus:ring-2 focus:ring-ring"
                placeholder="0.00"
              />
              {formState.errors.amount && <p className="mt-1 text-xs text-destructive">{formState.errors.amount.message}</p>}
            </div>
            <div>
              <label className="text-xs font-medium text-muted-foreground">Date</label>
              <input type="date" {...register("occurred_on")}
                className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Category</label>
            <select
              {...register("category_id")}
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              {expenseCats.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Merchant (optional)</label>
            <input {...register("merchant")} placeholder="e.g. Whole Foods"
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Tags (comma-separated)</label>
            <input {...register("tags")} placeholder="business, reimbursable"
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>
          <div>
            <label className="text-xs font-medium text-muted-foreground">Notes</label>
            <textarea rows={2} {...register("notes")}
              className="mt-1 w-full rounded-xl border border-input bg-background/50 px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-ring" />
          </div>

          <div>
            <label className="text-xs font-medium text-muted-foreground">Receipt</label>
            <div className="mt-1 flex items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-xl border border-dashed border-border px-4 py-2.5 text-sm cursor-pointer hover:bg-accent">
                <Upload className="h-4 w-4" />
                {receiptUrl ? "Replace" : "Upload"}
                <input type="file" accept="image/*" className="hidden" onChange={onFile} />
              </label>
              {scanning && (
                <div className="flex items-center gap-2 text-xs text-primary-glow">
                  <Sparkles className="h-3 w-3 animate-pulse" /> Scanning with AI...
                </div>
              )}
              {receiptUrl && (
                <a href={receiptUrl} target="_blank" rel="noreferrer" className="text-xs text-primary-glow hover:underline">
                  View receipt
                </a>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => onOpenChange(false)} className="rounded-xl px-4 py-2 text-sm hover:bg-accent">Cancel</button>
            <button type="submit" disabled={formState.isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl gradient-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow-elegant hover:opacity-90 disabled:opacity-60">
              {formState.isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />} Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
