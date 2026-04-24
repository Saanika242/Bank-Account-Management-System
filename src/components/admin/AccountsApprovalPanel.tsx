import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { currency, formatDate } from "@/lib/format";
import { Check, X, Lock, Unlock, RotateCcw } from "lucide-react";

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
    const { data: accts, error: aErr } = await supabase
      .from("bank_accounts")
      .select("id,account_number,holder_name,type,balance,status,opened_at")
      .order("opened_at", { ascending: false });
    if (aErr) toast({ title: "Couldn't load accounts", description: aErr.message, variant: "destructive" });
    setAccounts((accts ?? []) as Account[]);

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

  // Approve pending account: activate + honour opening deposit if any.
  async function approve(acct: Account) {
    setBusy(acct.id);
    const { error: e1 } = await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: "active" });
    if (e1) { setBusy(null); toast({ title: "Approve failed", description: e1.message, variant: "destructive" }); return; }

    const opening = openingDeposits[acct.id];
    if (opening) {
      if (opening.amount && opening.amount > 0) {
        const { error: e2 } = await supabase.rpc("bank_deposit", {
          _account_id: acct.id,
          _amount: opening.amount,
          _note: "Opening deposit",
        });
        if (e2) toast({ title: "Account active, deposit failed", description: e2.message, variant: "destructive" });
      }
      // Always close out the support request, even if amount was 0/null.
      const { error: e3 } = await supabase.rpc("admin_decide_request", { _request_id: opening.id, _approve: true });
      if (e3) toast({ title: "Couldn't clear opening request", description: e3.message, variant: "destructive" });
    }
    setBusy(null);
    toast({ title: "Account approved" });
    load();
  }

  async function setStatus(acct: Account, status: "locked" | "active" | "closed") {
    setBusy(acct.id);
    const { error } = await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: status });
    setBusy(null);
    if (error) {
      toast({ title: "Failed", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: `Account marked ${status}` });
    load();
  }

  async function reject(acct: Account) {
    setBusy(acct.id);
    const opening = openingDeposits[acct.id];
    if (opening) {
      const { error: rErr } = await supabase.rpc("admin_decide_request", { _request_id: opening.id, _approve: false });
      if (rErr) toast({ title: "Couldn't reject opening request", description: rErr.message, variant: "destructive" });
    }
    const { error: sErr } = await supabase.rpc("admin_set_account_status", { _account_id: acct.id, _status: "closed" });
    setBusy(null);
    if (sErr) {
      toast({ title: "Reject failed", description: sErr.message, variant: "destructive" });
      return;
    }
    toast({ title: "Account rejected", description: "Marked closed." });
    load();
  }

  // Stand-alone: clear an orphan opening-deposit request whose account
  // isn't pending anymore (e.g. created twice, or against an existing account).
  async function clearOrphanOpening(req: PendingRequest, approveDeposit: boolean) {
    setBusy(req.id);
    if (approveDeposit && req.amount && req.amount > 0) {
      const { error: dErr } = await supabase.rpc("bank_deposit", {
        _account_id: req.account_id,
        _amount: req.amount,
        _note: "Opening deposit (late)",
      });
      if (dErr) {
        setBusy(null);
        toast({ title: "Deposit failed", description: dErr.message, variant: "destructive" });
        return;
      }
    }
    const { error } = await supabase.rpc("admin_decide_request", { _request_id: req.id, _approve: approveDeposit });
    setBusy(null);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: approveDeposit ? "Deposit applied" : "Request cleared" }); load(); }
  }

  const pending = accounts.filter((a) => a.status === "pending");
  const others = accounts.filter((a) => a.status !== "pending");

  // Opening-deposit requests whose underlying account is no longer pending
  // (so the row above won't surface them). Show them separately so admins
  // can resolve and they don't sit forever in the support queue.
  const orphanOpenings = Object.values(openingDeposits).filter((r) => {
    const acc = accounts.find((a) => a.id === r.account_id);
    return acc && acc.status !== "pending";
  });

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

      {orphanOpenings.length > 0 && (
        <Section title={`Unresolved opening deposits (${orphanOpenings.length})`}>
          <p className="text-xs text-muted-foreground mb-3">
            These deposit requests were filed at signup but the account has since been
            activated or closed by another flow. Resolve them so the queue stays clean.
          </p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Account #</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Account status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orphanOpenings.map((r) => {
                const acc = accounts.find((a) => a.id === r.account_id);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono-tab text-xs">{acc?.account_number ?? r.account_id.slice(0, 8)}</TableCell>
                    <TableCell className="font-mono-tab">{currency(r.amount ?? 0)}</TableCell>
                    <TableCell><span className="text-xs capitalize">{acc?.status ?? "—"}</span></TableCell>
                    <TableCell className="text-right space-x-1">
                      {acc?.status === "active" && (r.amount ?? 0) > 0 && (
                        <Button size="sm" onClick={() => clearOrphanOpening(r, true)} disabled={busy === r.id}>
                          <Check className="h-3 w-3" /> Apply deposit
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => clearOrphanOpening(r, false)} disabled={busy === r.id}>
                        <X className="h-3 w-3" /> Dismiss
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Section>
      )}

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
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(a, "locked")} disabled={busy === a.id}>
                        <Lock className="h-3 w-3" /> Lock
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(a, "closed")} disabled={busy === a.id}>
                        Close
                      </Button>
                    </>
                  )}
                  {a.status === "locked" && (
                    <>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(a, "active")} disabled={busy === a.id}>
                        <Unlock className="h-3 w-3" /> Activate
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => setStatus(a, "closed")} disabled={busy === a.id}>
                        Close
                      </Button>
                    </>
                  )}
                  {a.status === "closed" && (
                    <Button size="sm" variant="ghost" onClick={() => setStatus(a, "active")} disabled={busy === a.id}>
                      <RotateCcw className="h-3 w-3" /> Reactivate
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
