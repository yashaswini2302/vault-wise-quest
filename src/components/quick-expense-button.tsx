import { useState } from "react";
import { Plus } from "lucide-react";
import { ExpenseFormDialog } from "@/components/expense-form";

export function QuickExpenseButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="fixed bottom-6 right-6 z-40 h-14 w-14 rounded-full gradient-primary shadow-glow flex items-center justify-center text-primary-foreground hover:scale-105 active:scale-95 transition"
        aria-label="Add expense"
      >
        <Plus className="h-6 w-6" />
      </button>
      <ExpenseFormDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
