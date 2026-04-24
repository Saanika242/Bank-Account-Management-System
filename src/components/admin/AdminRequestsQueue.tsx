import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { currency, formatDate } from "@/lib/format";
import { Queue } from "@/lib/structures";
import { Check, X } from "lucide-react";

interface Req {
  id: string;
  account_id: string;
  kind: "loan" | "card" | "support" | "close_account";
  amount: number | null;
  note: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export function AdminRequestsQueue() {
  const [pending, setPending] = useState<Req[]>([]);
  const [archive, setArchive] = useState<Req[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    // FIFO order — oldest first
    const { data: pen, error: pErr } = await supabase
      .from("service_requests")
      .select("*")
      .eq("status", "pending")
      .neq("kind", "support") // support = opening-deposit; handled in Approvals tab
      .order("created_at", { ascending: true });
    if (pErr) {
      toast({ title: "Couldn't load requests", description: pErr.message, variant: "destructive" });
    }
    const q = new Queue<Req>();
    for (const r of (pen ?? []) as Req[]) q.enqueue(r);
    setPending(q.toArray());

    const { data: arc } = await supabase
      .from("service_requests")
      .select("*")
      .neq("status", "pending")
      .order("decided_at", { ascending: false })
      .limit(30);
    setArchive((arc ?? []) as Req[]);
  }

  useEffect(() => { load(); }, []);

  async function decide(id: string, approve: boolean) {
    setBusy(id);
    const { data, error } = await supabase.rpc("admin_decide_request", {
      _request_id: id,
      _approve: approve,
    });
    setBusy(null);
    if (error) {
      // Surface the real Postgres message — usually "Already decided",
      // "Admins only", or a constraint detail. Helpful for the user.
      toast({
        title: approve ? "Approve failed" : "Reject failed",
        description: error.message || "The change couldn't be saved.",
        variant: "destructive",
      });
      return;
    }
    if (!data) {
      toast({ title: "No change", description: "Request may already be decided.", variant: "destructive" });
      load();
      return;
    }
    toast({ title: approve ? "Approved" : "Rejected" });
    load();
  }

  return (
    <div className="space-y-6">
      <div className="surface-card p-6">
        <h2 className="font-display text-xl mb-3">Customer requests</h2>
        <p className="text-xs text-muted-foreground mb-3">
          Loans, cards, support and account-closure requests — handled in the order they arrived.
        </p>
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">#</TableHead>
                <TableHead>Kind</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Note</TableHead>
                <TableHead>Submitted</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pending.length === 0 ? (
                <TableRow><TableCell colSpan={6} className="text-center py-6 text-muted-foreground">No pending requests.</TableCell></TableRow>
              ) : pending.map((r, i) => (
                <TableRow key={r.id}>
                  <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                  <TableCell className="capitalize">{r.kind.replace("_", " ")}</TableCell>
                  <TableCell className="font-mono-tab">{r.amount ? currency(r.amount) : "—"}</TableCell>
                  <TableCell className="text-sm max-w-xs truncate">{r.note ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button size="sm" onClick={() => decide(r.id, true)} disabled={busy === r.id}>
                      <Check className="h-3 w-3" /> Approve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => decide(r.id, false)} disabled={busy === r.id}>
                      <X className="h-3 w-3" /> Reject
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="surface-card p-6">
        <h2 className="font-display text-xl mb-3">Recently decided</h2>
        <ul className="divide-y divide-border">
          {archive.length === 0 && <li className="text-sm text-muted-foreground py-4">Nothing yet.</li>}
          {archive.map((r) => (
            <li key={r.id} className="py-2 flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] uppercase tracking-widest rounded px-2 py-0.5 ${r.status === "approved" ? "bg-success/10 text-success" : "bg-destructive/10 text-destructive"}`}>{r.status}</span>
                <span className="capitalize">{r.kind.replace("_", " ")}</span>
                {r.amount && <span className="font-mono-tab text-muted-foreground">· {currency(r.amount)}</span>}
              </div>
              <span className="text-[11px] text-muted-foreground">{formatDate(r.created_at)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
