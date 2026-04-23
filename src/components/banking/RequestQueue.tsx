import { useMemo, useState } from "react";
import { useBank } from "@/banking/useBank";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { currency, dateTime } from "@/banking/format";
import { Check, Inbox, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

export function RequestQueue() {
  const { bank, submitRequest, processNextRequest } = useBank();
  const accounts = bank.accounts;
  const [accountId, setAccountId] = useState<string>(accounts[0]?.id ?? "");
  const [kind, setKind] = useState<"loan" | "card" | "support">("loan");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const pending = useMemo(() => bank.pendingRequests(), [bank, bank.pendingRequests().length]);
  const archive = useMemo(() => bank.archivedRequests().slice(0, 6), [bank]);

  const submit = () => {
    if (!accountId) return toast.error("Select an account.");
    if (kind === "loan") {
      const v = Number(amount);
      if (!Number.isFinite(v) || v <= 0) return toast.error("Enter a loan amount.");
    }
    submitRequest({
      accountId,
      kind,
      amount: kind === "loan" ? Number(amount) : undefined,
      note: note || undefined,
    });
    toast.success("Request added to the queue.");
    setAmount("");
    setNote("");
  };

  const decide = (decision: "approve" | "reject") => {
    const r = processNextRequest(decision);
    if (!r) return toast("Queue is empty.");
    toast.success(`Request ${decision}d.`);
  };

  const accountName = (id: string) => bank.findById(id)?.holder ?? "Unknown";

  return (
    <div className="surface-card p-6 lg:p-8 animate-fade-up">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">FIFO Queue</p>
          <h3 className="font-display text-2xl mt-1">Loan & service requests</h3>
        </div>
        <span className="text-sm text-muted-foreground">{pending.length} pending</span>
      </div>

      <div className="mt-6 grid lg:grid-cols-2 gap-6">
        {/* Submit form */}
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Account</Label>
            <Select value={accountId} onValueChange={setAccountId}>
              <SelectTrigger><SelectValue placeholder="Choose account" /></SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.holder} — {a.displayType}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Type</Label>
            <Select value={kind} onValueChange={(v) => setKind(v as typeof kind)}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="loan">Loan</SelectItem>
                <SelectItem value="card">New card</SelectItem>
                <SelectItem value="support">Support</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {kind === "loan" && (
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="5000" />
            </div>
          )}
          <div className="space-y-2">
            <Label>Note</Label>
            <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="optional context" />
          </div>
          <Button onClick={submit} className="w-full bg-primary text-primary-foreground hover:bg-primary-glow">
            Submit request
          </Button>
        </div>

        {/* Queue */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium">Next in line</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => decide("reject")}>
                <X className="h-3.5 w-3.5" /> Reject
              </Button>
              <Button size="sm" onClick={() => decide("approve")} className="bg-success hover:bg-success/90 text-success-foreground">
                <Check className="h-3.5 w-3.5" /> Approve next
              </Button>
            </div>
          </div>

          <ul className="space-y-2 max-h-72 overflow-auto pr-1">
            {pending.length === 0 && (
              <li className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                <Inbox className="h-5 w-5 mx-auto mb-2 opacity-60" /> The queue is empty.
              </li>
            )}
            {pending.map((r, i) => (
              <li key={r.id} className={cn(
                "rounded-xl border border-border p-3 bg-card flex items-start justify-between gap-3",
                i === 0 && "ring-2 ring-accent/50",
              )}>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] uppercase tracking-[0.15em] px-1.5 py-0.5 rounded bg-secondary">{r.kind}</span>
                    <span className="text-sm font-medium">{accountName(r.accountId)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">{r.note ?? "No note"}</p>
                </div>
                {r.amount && <p className="font-mono-tab text-sm">{currency(r.amount)}</p>}
              </li>
            ))}
          </ul>

          {archive.length > 0 && (
            <div className="pt-4 border-t border-border">
              <p className="text-xs uppercase tracking-[0.18em] text-muted-foreground mb-2">Recently resolved</p>
              <ul className="space-y-1.5">
                {archive.map((r) => (
                  <li key={r.id} className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{accountName(r.accountId)} · {r.kind}</span>
                    <span className={cn(
                      "px-1.5 py-0.5 rounded",
                      r.status === "approved" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive",
                    )}>
                      {r.status}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
