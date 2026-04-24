import { FormEvent, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { BankAccount } from "@/pages/CustomerDashboard";
import { currency } from "@/lib/format";

interface Props {
  accounts: BankAccount[];
  onDone: () => void;
}

export function TransferDialog({ accounts, onDone }: Props) {
  const [from, setFrom] = useState(accounts[0]?.id ?? "");
  const [toNumber, setToNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const fromAcc = accounts.find((a) => a.id === from);
  const available =
    fromAcc?.type === "current"
      ? Number(fromAcc.balance) + Number(fromAcc.overdraft_limit)
      : Number(fromAcc?.balance ?? 0) - Number(fromAcc?.min_balance ?? 0);

  async function handle(e: FormEvent) {
    e.preventDefault();
    const amt = Number(amount);
    if (!from || !toNumber.trim() || !amt || amt <= 0) {
      toast({ title: "Fill every field", description: "Pick a source, destination and amount.", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error } = await supabase.rpc("bank_transfer", {
      _from: from,
      _to_number: toNumber.trim(),
      _amount: amt,
      _note: note || null,
    });
    setBusy(false);
    if (error) {
      toast({ title: "Transfer failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Transfer complete", description: `${currency(amt)} sent.` });
    onDone();
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      <div>
        <Label>From</Label>
        <Select value={from} onValueChange={setFrom}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.type} · {a.account_number} · {currency(a.balance)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {fromAcc && (
          <p className="text-[11px] text-muted-foreground mt-1">
            Available to send: <span className="font-mono-tab">{currency(available)}</span>
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="toNum">Destination account number</Label>
        <Input id="toNum" value={toNumber} onChange={(e) => setToNumber(e.target.value)} placeholder="e.g. 1234 5678 9012" required />
      </div>

      <div>
        <Label htmlFor="tx-amount">Amount</Label>
        <Input id="tx-amount" type="number" min={0.01} step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} required />
      </div>

      <div>
        <Label htmlFor="tx-note">Note (optional)</Label>
        <Input id="tx-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="What's it for?" />
      </div>

      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Sending…" : "Send transfer"}
      </Button>
    </form>
  );
}
