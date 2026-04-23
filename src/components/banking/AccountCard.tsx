import { Account } from "@/banking/accounts";
import { currency, dateOnly, initials } from "@/banking/format";
import { cn } from "@/lib/utils";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";

export function AccountCard({
  account,
  selected,
  onSelect,
}: {
  account: Account;
  selected?: boolean;
  onSelect?: () => void;
}) {
  const last = account.history[account.history.length - 1];
  const overdrawn = account.balance < 0;

  return (
    <button
      onClick={onSelect}
      className={cn(
        "group w-full text-left rounded-2xl border p-5 transition-all duration-300 surface-card",
        "hover:-translate-y-0.5 hover:shadow-elevated",
        selected && "ring-2 ring-primary ring-offset-2 ring-offset-background",
      )}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-full bg-gradient-hero text-primary-foreground grid place-items-center font-display text-sm">
            {initials(account.holder)}
          </div>
          <div>
            <p className="font-medium leading-tight">{account.holder}</p>
            <p className="text-xs text-muted-foreground font-mono-tab">{account.number}</p>
          </div>
        </div>
        <span
          className={cn(
            "text-[10px] uppercase tracking-[0.15em] px-2 py-1 rounded-full",
            account.type === "savings"
              ? "bg-success/10 text-success"
              : "bg-accent-soft text-accent",
          )}
        >
          {account.displayType}
        </span>
      </div>

      <div className="mt-5 flex items-end justify-between">
        <div>
          <p className="text-xs text-muted-foreground">Balance</p>
          <p className={cn("font-display text-2xl tabular", overdrawn && "text-destructive")}>
            {currency(account.balance)}
          </p>
        </div>
        {last && (
          <div className="text-right text-xs text-muted-foreground">
            <div className="flex items-center justify-end gap-1">
              {last.amount >= 0 ? (
                <ArrowDownRight className="h-3 w-3 text-success" />
              ) : (
                <ArrowUpRight className="h-3 w-3 text-destructive" />
              )}
              <span className="tabular">{currency(Math.abs(last.amount))}</span>
            </div>
            <p>{dateOnly(last.timestamp)}</p>
          </div>
        )}
      </div>
    </button>
  );
}
