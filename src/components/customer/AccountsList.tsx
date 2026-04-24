import { BankAccount } from "@/pages/CustomerDashboard";
import { currency, maskAccountNumber } from "@/lib/format";
import { Landmark, PiggyBank, ShieldAlert } from "lucide-react";

interface Props {
  accounts: BankAccount[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const STATUS_TONE: Record<BankAccount["status"], string> = {
  active: "bg-success/10 text-success",
  pending: "bg-accent/15 text-accent",
  locked: "bg-destructive/10 text-destructive",
  closed: "bg-muted text-muted-foreground",
};

export function AccountsList({ accounts, selectedId, onSelect }: Props) {
  return (
    <div className="space-y-3">
      {accounts.map((a) => {
        const Icon = a.type === "savings" ? PiggyBank : Landmark;
        const isSelected = selectedId === a.id;
        return (
          <button
            key={a.id}
            onClick={() => onSelect(a.id)}
            className={`w-full text-left surface-card p-5 transition-all hover:shadow-[var(--shadow-elevated)] ${
              isSelected ? "ring-2 ring-ring" : ""
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary grid place-items-center">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <p className="font-display text-base capitalize">{a.type} account</p>
                  <p className="text-xs text-muted-foreground font-mono-tab">{maskAccountNumber(a.account_number)}</p>
                </div>
              </div>
              <span className={`text-[10px] uppercase tracking-widest rounded px-2 py-1 ${STATUS_TONE[a.status]}`}>
                {a.status}
              </span>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <p className="font-display text-2xl tabular">{currency(a.balance)}</p>
              {a.status === "locked" && (
                <span className="flex items-center gap-1 text-xs text-destructive"><ShieldAlert className="h-3 w-3" /> locked by admin</span>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}
