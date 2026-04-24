import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { BankAccount } from "@/pages/CustomerDashboard";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";
import { currency, formatDate } from "@/lib/format";

interface Req {
  id: string;
  account_id: string;
  kind: "loan" | "card" | "support" | "close_account";
  amount: number | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  decided_at: string | null;
}

const KIND_LABEL: Record<Req["kind"], string> = {
  loan: "Loan",
  card: "New card",
  support: "Support",
  close_account: "Close account",
};

const STATUS_TONE: Record<Req["status"], string> = {
  pending: "bg-accent/15 text-accent",
  approved: "bg-success/10 text-success",
  rejected: "bg-destructive/10 text-destructive",
};

export function CustomerRequests({ accounts }: { accounts: BankAccount[] }) {
  const { user } = useAuth();
  const [requests, setRequests] = useState<Req[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<{ kind: Req["kind"]; account_id: string; amount: string; note: string }>({
    kind: "loan",
    account_id: accounts[0]?.id ?? "",
    amount: "",
    note: "",
  });

  async function load() {
    if (!user) return;
    const { data } = await supabase
      .from("service_requests")
      .select("*")
      .eq("requested_by", user.id)
      .order("created_at", { ascending: false })
      .limit(50);
    setRequests((data ?? []) as Req[]);
  }

  useEffect(() => {
    load();
    if (!user) return;
    const ch = supabase
      .channel("req-c-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "service_requests", filter: `requested_by=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!user || !form.account_id) {
      toast({ title: "Pick an account first", variant: "destructive" });
      return;
    }
    const { error } = await supabase.from("service_requests").insert({
      account_id: form.account_id,
      requested_by: user.id,
      kind: form.kind,
      amount: form.kind === "loan" ? Number(form.amount) || null : null,
      note: form.note || null,
    });
    if (error) {
      toast({ title: "Couldn't submit", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Request submitted", description: "Sitting in the queue for admin review." });
    setForm({ kind: "loan", account_id: accounts[0]?.id ?? "", amount: "", note: "" });
    setOpen(false);
  }

  return (
    <div className="surface-card p-6">
      <header className="flex items-center justify-between flex-wrap gap-2">
        <div>
          <h2 className="font-display text-xl">Your requests</h2>
          <p className="text-xs text-muted-foreground">Loans, new cards, support tickets and account closures.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setOpen((s) => !s)} disabled={accounts.length === 0}>
          {open ? "Cancel" : "New request"}
        </Button>
      </header>

      {open && (
        <form onSubmit={submit} className="grid sm:grid-cols-2 gap-3 mt-4 border-t border-border pt-4">
          <div>
            <Label>Type</Label>
            <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as Req["kind"] })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="loan">Loan</SelectItem>
                <SelectItem value="card">New card</SelectItem>
                <SelectItem value="support">Support</SelectItem>
                <SelectItem value="close_account">Close account</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Account</Label>
            <Select value={form.account_id} onValueChange={(v) => setForm({ ...form, account_id: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>{a.type} · {a.account_number}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {form.kind === "loan" && (
            <div>
              <Label htmlFor="r-amount">Amount</Label>
              <Input id="r-amount" type="number" step="0.01" min="1" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
          )}
          <div className="sm:col-span-2">
            <Label htmlFor="r-note">Note</Label>
            <Input id="r-note" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Add any context for the admin" />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit">Submit request</Button>
          </div>
        </form>
      )}

      <ul className="mt-4 divide-y divide-border">
        {requests.length === 0 && (
          <li className="text-sm text-muted-foreground py-6 text-center">No requests yet.</li>
        )}
        {requests.map((r) => (
          <li key={r.id} className="py-3 flex items-center gap-3">
            <span className={`text-[10px] uppercase tracking-widest rounded px-2 py-1 ${STATUS_TONE[r.status]}`}>{r.status}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm">
                {KIND_LABEL[r.kind]}
                {r.amount ? <span className="text-muted-foreground"> · {currency(r.amount)}</span> : null}
              </p>
              <p className="text-[11px] text-muted-foreground truncate">{r.note ?? "—"}</p>
            </div>
            <div className="text-[11px] text-muted-foreground text-right">
              <p>{formatDate(r.created_at)}</p>
              {r.decided_at && <p>decided {formatDate(r.decided_at)}</p>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
