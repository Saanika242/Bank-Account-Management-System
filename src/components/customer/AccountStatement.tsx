import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { BankAccount } from "@/pages/CustomerDashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { currency, formatDate, formatDay } from "@/lib/format";
import { mergeSort, byDateDesc, byAmountDesc } from "@/lib/sorting";
import { Stack } from "@/lib/structures";
import { ArrowDownLeft, ArrowUpRight, Download, Undo2 } from "lucide-react";

interface Tx {
  id: string;
  account_id: string;
  kind: string;
  amount: number;
  balance_after: number;
  counterparty_account_id: string | null;
  note: string | null;
  created_at: string;
}

interface UndoFrame {
  description: string;
  // Reverse the action by performing the opposite operation. We don't
  // delete rows — we add a corrective transaction.
  reverse: () => Promise<void>;
}

export function AccountStatement({ account, onChanged }: { account: BankAccount; onChanged: () => void }) {
  const [txs, setTxs] = useState<Tx[]>([]);
  const [from, setFrom] = useState<string>("");
  const [to, setTo] = useState<string>("");
  const [sortKey, setSortKey] = useState<"date" | "amount">("date");
  const [op, setOp] = useState<"deposit" | "withdraw">("deposit");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // LIFO undo stack — local to this session per account.
  const [undoStack] = useState(() => new Stack<UndoFrame>());
  const [, force] = useState(0);

  async function loadTxs() {
    let q = supabase
      .from("transactions")
      .select("*")
      .eq("account_id", account.id)
      .order("created_at", { ascending: false })
      .limit(500);
    if (from) q = q.gte("created_at", from);
    if (to) q = q.lte("created_at", new Date(new Date(to).getTime() + 86400_000).toISOString());
    const { data, error } = await q;
    if (error) {
      toast({ title: "Couldn't load history", description: error.message, variant: "destructive" });
      return;
    }
    setTxs((data ?? []) as Tx[]);
  }

  useEffect(() => {
    loadTxs();
    // realtime refresh
    const ch = supabase
      .channel("tx-" + account.id)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "transactions", filter: `account_id=eq.${account.id}` }, loadTxs)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [account.id, from, to]);

  const sorted = useMemo<Tx[]>(() => {
    return sortKey === "date"
      ? mergeSort<Tx>(txs, byDateDesc as (a: Tx, b: Tx) => number)
      : mergeSort<Tx>(txs, byAmountDesc as (a: Tx, b: Tx) => number);
  }, [txs, sortKey]);

  const totals = useMemo(() => {
    const inflow = txs.filter((t) => t.amount > 0).reduce((s, t) => s + Number(t.amount), 0);
    const outflow = txs.filter((t) => t.amount < 0).reduce((s, t) => s + Math.abs(Number(t.amount)), 0);
    return { inflow, outflow };
  }, [txs]);

  async function performOperation(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!amt || amt <= 0) return;
    setBusy(true);
    const fn = op === "deposit" ? "bank_deposit" : "bank_withdraw";
    const { error } = await supabase.rpc(fn, {
      _account_id: account.id,
      _amount: amt,
      _note: note || null,
    });
    setBusy(false);
    if (error) {
      toast({ title: `${op} failed`, description: error.message, variant: "destructive" });
      return;
    }
    // push undo frame
    undoStack.push({
      description: `${op} of ${currency(amt)}`,
      reverse: async () => {
        const reverseFn = op === "deposit" ? "bank_withdraw" : "bank_deposit";
        await supabase.rpc(reverseFn, {
          _account_id: account.id,
          _amount: amt,
          _note: `Undo: ${op} of ${amt}`,
        });
      },
    });
    setAmount("");
    setNote("");
    force((n) => n + 1);
    onChanged();
    toast({ title: `${op === "deposit" ? "Deposited" : "Withdrew"} ${currency(amt)}` });
  }

  async function undoLast() {
    const frame = undoStack.pop();
    if (!frame) return;
    setBusy(true);
    try {
      await frame.reverse();
      toast({ title: "Reversed", description: frame.description });
      onChanged();
    } catch (err: unknown) {
      toast({ title: "Couldn't undo", description: String(err), variant: "destructive" });
    } finally {
      setBusy(false);
      force((n) => n + 1);
    }
  }

  function downloadCSV() {
    const rows = [["Date", "Kind", "Amount", "Balance after", "Note"]];
    for (const t of sorted) {
      rows.push([
        formatDate(t.created_at),
        t.kind,
        String(t.amount),
        String(t.balance_after),
        (t.note ?? "").replaceAll('"', '""'),
      ]);
    }
    const csv = rows.map((r) => r.map((c) => `"${c}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `statement-${account.account_number.replace(/\s+/g, "")}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const isActive = account.status === "active";

  return (
    <div className="surface-card p-6 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">{account.type} account</p>
          <p className="font-mono-tab text-sm text-muted-foreground mt-1">{account.account_number}</p>
          <p className="font-display text-3xl mt-2 tabular">{currency(account.balance)}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {account.type === "savings"
              ? `min balance ${currency(account.min_balance)} · ${(Number(account.interest_rate) * 100).toFixed(2)}% APR`
              : `min balance ${currency(account.min_balance)} · overdraft up to ${currency(account.overdraft_limit)}`}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" onClick={undoLast} disabled={undoStack.size === 0 || busy}>
            <Undo2 className="h-4 w-4" /> Undo last ({undoStack.size})
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadCSV}>
            <Download className="h-4 w-4" /> CSV
          </Button>
        </div>
      </header>

      {isActive ? (
        <form onSubmit={performOperation} className="grid sm:grid-cols-[120px_1fr_1fr_auto] gap-3 items-end">
          <Tabs value={op} onValueChange={(v) => setOp(v as "deposit" | "withdraw")} className="sm:col-span-1">
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="deposit">In</TabsTrigger>
              <TabsTrigger value="withdraw">Out</TabsTrigger>
            </TabsList>
          </Tabs>
          <div>
            <Label htmlFor="op-amt" className="sr-only">Amount</Label>
            <Input id="op-amt" type="number" step="0.01" min="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" required />
          </div>
          <div>
            <Label htmlFor="op-note" className="sr-only">Note</Label>
            <Input id="op-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" />
          </div>
          <Button type="submit" disabled={busy}>{busy ? "…" : op === "deposit" ? "Deposit" : "Withdraw"}</Button>
        </form>
      ) : (
        <div className="rounded-lg bg-muted px-4 py-3 text-sm text-muted-foreground">
          This account is <strong className="capitalize">{account.status}</strong>. Operations are paused until an admin re-activates it.
        </div>
      )}

      <div className="grid sm:grid-cols-4 gap-3 items-end border-t border-border pt-4">
        <div>
          <Label htmlFor="from">From</Label>
          <Input id="from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <Label htmlFor="to">To</Label>
          <Input id="to" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div>
          <Label>Sort by</Label>
          <Select value={sortKey} onValueChange={(v) => setSortKey(v as "date" | "amount")}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="date">Date</SelectItem>
              <SelectItem value="amount">Amount</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="text-right text-xs text-muted-foreground">
          <p>In: <span className="text-success font-mono-tab">{currency(totals.inflow)}</span></p>
          <p>Out: <span className="text-destructive font-mono-tab">{currency(totals.outflow)}</span></p>
        </div>
      </div>

      <ul className="divide-y divide-border max-h-[420px] overflow-auto -mx-2">
        {sorted.length === 0 && (
          <li className="text-center text-sm text-muted-foreground py-12">No transactions in this range.</li>
        )}
        {sorted.map((t) => {
          const positive = Number(t.amount) >= 0;
          return (
            <li key={t.id} className="px-2 py-3 flex items-center gap-3">
              <div className={`h-8 w-8 rounded-md grid place-items-center ${positive ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>
                {positive ? <ArrowDownLeft className="h-4 w-4" /> : <ArrowUpRight className="h-4 w-4" />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm capitalize">{t.kind.replace(/_/g, " ")}</p>
                <p className="text-[11px] text-muted-foreground truncate">{t.note ?? formatDay(t.created_at)}</p>
              </div>
              <div className="text-right">
                <p className={`font-mono-tab text-sm ${positive ? "text-success" : "text-destructive"}`}>
                  {positive ? "+" : ""}{currency(t.amount)}
                </p>
                <p className="text-[10px] text-muted-foreground">bal {currency(t.balance_after)}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
