import { useMemo } from "react";
import { useBank } from "@/banking/useBank";
import { topCustomersByBalance, sortTransactions } from "@/banking/sorting";
import { currency, dateTime, initials } from "@/banking/format";
import { Trophy } from "lucide-react";

export function TopCustomers() {
  const { bank } = useBank();
  const top = useMemo(() => topCustomersByBalance(bank.accounts).slice(0, 5), [bank]);

  return (
    <div className="surface-card p-6 lg:p-8 animate-fade-up">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-xl bg-gradient-brass grid place-items-center text-accent-foreground">
          <Trophy className="h-5 w-5" />
        </div>
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Quicksort by balance</p>
          <h3 className="font-display text-2xl">Top customers</h3>
        </div>
      </div>

      <ol className="mt-6 space-y-3">
        {top.map((a, idx) => (
          <li key={a.id} className="flex items-center justify-between gap-4 p-3 rounded-xl bg-secondary/40 hover:bg-secondary transition-colors">
            <div className="flex items-center gap-3">
              <span className="font-display text-lg w-6 text-muted-foreground tabular">{idx + 1}</span>
              <div className="h-9 w-9 rounded-full bg-primary text-primary-foreground grid place-items-center text-sm font-display">
                {initials(a.holder)}
              </div>
              <div>
                <p className="text-sm font-medium">{a.holder}</p>
                <p className="text-xs text-muted-foreground">{a.displayType}</p>
              </div>
            </div>
            <p className="font-mono-tab text-sm">{currency(a.balance)}</p>
          </li>
        ))}
        {top.length === 0 && (
          <li className="text-center text-sm text-muted-foreground py-6">No accounts yet.</li>
        )}
      </ol>
    </div>
  );
}

export function RecentActivity() {
  const { bank } = useBank();
  const recent = useMemo(() => {
    const all = bank.accounts.flatMap((a) =>
      a.history.map((t) => ({ ...t, holder: a.holder }))
    );
    return sortTransactions(all as any, "date-desc").slice(0, 6) as any[];
  }, [bank]);

  return (
    <div className="surface-card p-6 lg:p-8 animate-fade-up">
      <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Merge sort by date</p>
      <h3 className="font-display text-2xl mt-1">Recent activity</h3>

      <ul className="mt-6 divide-y divide-border">
        {recent.length === 0 && (
          <li className="text-center text-sm text-muted-foreground py-6">No activity yet.</li>
        )}
        {recent.map((tx) => (
          <li key={tx.id} className="py-3 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">{tx.holder}</p>
              <p className="text-xs text-muted-foreground capitalize">{tx.kind.replace("-", " ")} · {dateTime(tx.timestamp)}</p>
            </div>
            <p className={"tabular text-sm " + (tx.amount >= 0 ? "text-success" : "text-destructive")}>
              {tx.amount >= 0 ? "+" : "−"}{currency(Math.abs(tx.amount))}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
