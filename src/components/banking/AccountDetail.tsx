import { useMemo, useState } from "react";
import { Account, BankingError, SavingsAccount, CurrentAccount } from "@/banking/accounts";
import { currency, dateTime } from "@/banking/format";
import { sortTransactions, TxSortKey } from "@/banking/sorting";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { ArrowDownLeft, ArrowUpRight, Sparkles, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function AccountDetail({
  account,
  onChange,
  onClose,
}: {
  account: Account;
  onChange: () => void;
  onClose: () => void;
}) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [sortKey, setSortKey] = useState<TxSortKey>("date-desc");

  const sortedHistory = useMemo(
    () => sortTransactions(account.history, sortKey),
    [account, sortKey],
  );

  const submit = (kind: "deposit" | "withdraw") => {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0) {
      toast.error("Enter a positive amount.");
      return;
    }
    try {
      if (kind === "deposit") account.deposit(value, note || undefined);
      else account.withdraw(value, note || undefined);
      setAmount("");
      setNote("");
      onChange();
      toast.success(`${kind === "deposit" ? "Deposited" : "Withdrew"} ${currency(value)}.`);
    } catch (e) {
      if (e instanceof BankingError) toast.error(e.message);
      else toast.error("Something went wrong.");
    }
  };

  const undo = () => {
    const tx = account.undoLastTransaction();
    if (!tx) {
      toast("Nothing to undo.");
      return;
    }
    onChange();
    toast.success(`Reversed ${tx.kind} of ${currency(Math.abs(tx.amount))}.`);
  };

  const accrueInterest = () => {
    if (!(account instanceof SavingsAccount)) return;
    const credited = account.applyInterest(1);
    onChange();
    toast.success(`Interest credited: ${currency(credited)}.`);
  };

  return (
    <div className="surface-card p-6 lg:p-8 relative animate-fade-up">
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-muted-foreground hover:text-foreground transition-colors"
      >
        <X className="h-5 w-5" />
      </button>

      <header className="border-b border-border pb-6">
        <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
          {account.displayType} Account
        </p>
        <h2 className="font-display text-3xl mt-1">{account.holder}</h2>
        <p className="font-mono-tab text-sm text-muted-foreground mt-1">{account.number}</p>

        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <p className="text-xs text-muted-foreground">Balance</p>
            <p className={cn("font-display text-2xl tabular", account.balance < 0 && "text-destructive")}>
              {currency(account.balance)}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Available</p>
            <p className="font-display text-2xl tabular">{currency(account.availableFunds())}</p>
          </div>
          {account instanceof SavingsAccount && (
            <div>
              <p className="text-xs text-muted-foreground">Interest rate</p>
              <p className="font-display text-2xl tabular">{(account.interestRate * 100).toFixed(2)}%</p>
            </div>
          )}
          {account instanceof CurrentAccount && (
            <div>
              <p className="text-xs text-muted-foreground">Overdraft</p>
              <p className="font-display text-2xl tabular">{currency(account.overdraftLimit)}</p>
            </div>
          )}
        </div>
      </header>

      <Tabs defaultValue="actions" className="mt-6">
        <TabsList className="bg-secondary">
          <TabsTrigger value="actions">Actions</TabsTrigger>
          <TabsTrigger value="history">Transactions</TabsTrigger>
        </TabsList>

        <TabsContent value="actions" className="mt-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="amount">Amount</Label>
              <Input
                id="amount"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="font-mono-tab text-lg"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="note">Note (optional)</Label>
              <Input
                id="note"
                placeholder="e.g. rent, salary…"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            <Button onClick={() => submit("deposit")} className="bg-success hover:bg-success/90 text-success-foreground">
              <ArrowDownLeft className="h-4 w-4" /> Deposit
            </Button>
            <Button onClick={() => submit("withdraw")} variant="secondary">
              <ArrowUpRight className="h-4 w-4" /> Withdraw
            </Button>
            <Button onClick={undo} variant="outline">
              <Undo2 className="h-4 w-4" /> Undo last
            </Button>
            {account instanceof SavingsAccount && (
              <Button onClick={accrueInterest} className="bg-gradient-brass text-accent-foreground hover:opacity-95">
                <Sparkles className="h-4 w-4" /> Accrue 1mo interest
              </Button>
            )}
          </div>
        </TabsContent>

        <TabsContent value="history" className="mt-6">
          <div className="flex items-center justify-between mb-4">
            <p className="text-sm text-muted-foreground">{account.history.length} transactions</p>
            <Select value={sortKey} onValueChange={(v) => setSortKey(v as TxSortKey)}>
              <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="date-desc">Newest first</SelectItem>
                <SelectItem value="date-asc">Oldest first</SelectItem>
                <SelectItem value="amount-desc">Largest amount</SelectItem>
                <SelectItem value="amount-asc">Smallest amount</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <ul className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {sortedHistory.length === 0 && (
              <li className="p-6 text-center text-muted-foreground text-sm">No transactions yet.</li>
            )}
            {sortedHistory.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between gap-4 px-4 py-3 bg-card hover:bg-secondary/50 transition-colors">
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "h-9 w-9 rounded-full grid place-items-center",
                      tx.amount >= 0 ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                    )}
                  >
                    {tx.amount >= 0 ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
                  </span>
                  <div>
                    <p className="text-sm capitalize font-medium">{tx.kind.replace("-", " ")}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateTime(tx.timestamp)}{tx.note ? ` · ${tx.note}` : ""}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className={cn("tabular text-sm font-medium", tx.amount >= 0 ? "text-success" : "text-destructive")}>
                    {tx.amount >= 0 ? "+" : "−"}{currency(Math.abs(tx.amount))}
                  </p>
                  <p className="text-xs text-muted-foreground tabular">bal {currency(tx.balanceAfter)}</p>
                </div>
              </li>
            ))}
          </ul>
        </TabsContent>
      </Tabs>
    </div>
  );
}
