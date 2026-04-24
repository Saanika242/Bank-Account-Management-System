import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { currency, formatDate } from "@/lib/format";
import { Check, X, Lock, Unlock } from "lucide-react";

interface Account {
  id: string;
  account_number: string;
  holder_name: string;
  type: "savings" | "current";
  balance: number;
  status: "pending" | "active" | "locked" | "closed";
  opened_at: string;
}

interface PendingRequest {
  id: string;
  account_id: string;
  amount: number | null;
  note: string | null;
}

export function AccountsApprovalPanel() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [openingDeposits, setOpeningDeposits] = useState<Record<string, PendingRequest>>({});
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const { data: accts } = await supabase
      .from("bank_accounts")
      .select("id,account_number,holder_name,type,balance,status,opened_at")
      .order("opened_at", { ascending: false });
    setAccounts((accts ?? []) as Account[]);

    // pending opening-deposit requests are the support requests we created at signup
    const { data: reqs } = await supabase
      .from("service_requests")
      .select("id,account_id,amount,note,kind,status")
      .eq("kind", "support")
      .eq("status", "pending");
    const map: Record<string, PendingRequest> = {};
    for (const r of (reqs ?? []) as PendingRequest[]) map[r.account_id] = r;
    setOpeningDeposits(map);

    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  async function approve(acct: Account) {
    setBusy(acct.id);
    // 1. activate
    const { error: e1 } = await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: "active" });
    if (e1) { setBusy(null); toast({ title: "Approve failed", description: e1.message, variant: "destructive" }); return; }
    // 2. honour opening deposit if requested
    const opening = openingDeposits[acct.id];
    if (opening?.amount && opening.amount > 0) {
      const { error: e2 } = await supabase.rpc("bank_deposit", {
        _account_id: acct.id,
        _amount: opening.amount,
        _note: "Opening deposit",
      });
      if (e2) toast({ title: "Account active, deposit failed", description: e2.message, variant: "destructive" });
      // close out the support request
      await supabase.rpc("admin_decide_request", { _request_id: opening.id, _approve: true });
    }
    setBusy(null);
    toast({ title: "Account approved" });
    load();
  }

  async function setStatus(acct: Account, status: "locked" | "active" | "closed") {
    setBusy(acct.id);
    const { error } = await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: status });
    setBusy(null);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: `Account marked ${status}` }); load(); }
  }

  async function reject(acct: Account) {
    setBusy(acct.id);
    const opening = openingDeposits[acct.id];
    if (opening) {
      await supabase.rpc("admin_decide_request", { _request_id: opening.id, _approve: false });
    }
    await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: "closed" });
    setBusy(null);
    toast({ title: "Account rejected", description: "Marked closed." });
    load();
  }

  const pending = accounts.filter((a) => a.status === "pending");
  const others = accounts.filter((a) => a.status !== "pending");

  return (
    <div className="space-y-6">
      <Section title={`Pending approval (${pending.length})`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Holder</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Account #</TableHead>
              <TableHead>Opening deposit</TableHead>
              <TableHead>Submitted</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Loading…</TableCell></TableRow>
            ) : pending.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">Nothing waiting.</TableCell></TableRow>
            ) : pending.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{a.holder_name}</TableCell>
                <TableCell className="capitalize">{a.type}</TableCell>
                <TableCell className="font-mono-tab text-xs">{a.account_number}</TableCell>
                <TableCell className="font-mono-tab">{currency(openingDeposits[a.id]?.amount ?? 0)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{formatDate(a.opened_at)}</TableCell>
                <TableCell className="text-right space-x-1">
                  <Button size="sm" onClick={() => approve(a)} disabled={busy === a.id}>
                    <Check className="h-3 w-3" /> Approve
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => reject(a)} disabled={busy === a.id}>
                    <X className="h-3 w-3" /> Reject
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>

      <Section title={`All accounts (${others.length})`}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Holder</TableHead>
              <TableHead>Type</TableHead>
              <TableHead>Account #</TableHead>
              <TableHead className="text-right">Balance</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {others.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No accounts.</TableCell></TableRow>
            ) : others.map((a) => (
              <TableRow key={a.id}>
                <TableCell>{a.holder_name}</TableCell>
                <TableCell className="capitalize">{a.type}</TableCell>
                <TableCell className="font-mono-tab text-xs">{a.account_number}</TableCell>
                <TableCell className="text-right font-mono-tab">{currency(a.balance)}</TableCell>
                <TableCell><span className="text-xs capitalize">{a.status}</span></TableCell>
                <TableCell className="text-right space-x-1">
                  {a.status === "active" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(a, "locked")} disabled={busy === a.id}>
                      <Lock className="h-3 w-3" /> Lock
                    </Button>
                  )}
                  {a.status === "locked" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(a, "active")} disabled={busy === a.id}>
                      <Unlock className="h-3 w-3" /> Activate
                    </Button>
                  )}
                  {a.status !== "closed" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(a, "closed")} disabled={busy === a.id}>
                      Close
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Section>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="surface-card p-6">
      <h2 className="font-display text-xl mb-3">{title}</h2>
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}
