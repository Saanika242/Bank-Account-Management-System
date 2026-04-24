import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { AccountsList } from "@/components/customer/AccountsList";
import { NewAccountForm } from "@/components/customer/NewAccountForm";
import { AccountStatement } from "@/components/customer/AccountStatement";
import { TransferDialog } from "@/components/customer/TransferDialog";
import { CustomerRequests } from "@/components/customer/CustomerRequests";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { compactCurrency, currency } from "@/lib/format";
import { Plus, Send } from "lucide-react";

export interface BankAccount {
  id: string;
  account_number: string;
  holder_name: string;
  type: "savings" | "current";
  balance: number;
  status: "pending" | "active" | "locked" | "closed";
  min_balance: number;
  interest_rate: number;
  overdraft_limit: number;
  opened_at: string;
}

export default function CustomerDashboard() {
  const { user, profile } = useAuth();
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openCreate, setOpenCreate] = useState(false);
  const [openTransfer, setOpenTransfer] = useState(false);
  const [loading, setLoading] = useState(true);

  async function load() {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("bank_accounts")
      .select("*")
      .eq("owner_id", user.id)
      .order("opened_at", { ascending: false });
    const list = (data ?? []) as BankAccount[];
    setAccounts(list);
    setSelectedId((cur) => cur && list.find((a) => a.id === cur) ? cur : list[0]?.id ?? null);
    setLoading(false);
  }

  useEffect(() => {
    load();
    // realtime — refresh when our balance changes
    if (!user) return;
    const ch = supabase
      .channel("acct-" + user.id)
      .on("postgres_changes", { event: "*", schema: "public", table: "bank_accounts", filter: `owner_id=eq.${user.id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user?.id]);

  const totalBalance = accounts
    .filter((a) => a.status === "active")
    .reduce((s, a) => s + Number(a.balance), 0);
  const selected = accounts.find((a) => a.id === selectedId) ?? null;
  const activeAccounts = accounts.filter((a) => a.status === "active");

  return (
    <main className="container py-8 lg:py-12 space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Welcome back</p>
          <h1 className="font-display text-4xl mt-1">{profile?.full_name || "Customer"}</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Total across active accounts:{" "}
            <span className="font-mono-tab text-foreground">{currency(totalBalance)}</span>
            <span className="text-muted-foreground/70"> ({compactCurrency(totalBalance)})</span>
          </p>
        </div>
        <div className="flex gap-2">
          <Dialog open={openTransfer} onOpenChange={setOpenTransfer}>
            <DialogTrigger asChild>
              <Button variant="secondary" disabled={activeAccounts.length === 0}>
                <Send className="h-4 w-4" /> Transfer
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Send money</DialogTitle></DialogHeader>
              <TransferDialog accounts={activeAccounts} onDone={() => { setOpenTransfer(false); load(); }} />
            </DialogContent>
          </Dialog>
          <Dialog open={openCreate} onOpenChange={setOpenCreate}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Open new account</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Open a new account</DialogTitle></DialogHeader>
              <NewAccountForm onCreated={() => { setOpenCreate(false); load(); }} holderName={profile?.full_name || ""} />
            </DialogContent>
          </Dialog>
        </div>
      </header>

      <section className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-6">
        <div>
          <h2 className="font-display text-xl mb-3">Your accounts</h2>
          {loading ? (
            <div className="surface-card p-8 text-center text-muted-foreground text-sm">Loading…</div>
          ) : accounts.length === 0 ? (
            <div className="surface-card p-10 text-center">
              <p className="font-display text-lg">No accounts yet</p>
              <p className="text-sm text-muted-foreground mt-1">
                Open one to start depositing, withdrawing or transferring.
              </p>
              <Button className="mt-4" onClick={() => setOpenCreate(true)}>
                <Plus className="h-4 w-4" /> Open your first account
              </Button>
            </div>
          ) : (
            <AccountsList accounts={accounts} selectedId={selectedId} onSelect={setSelectedId} />
          )}
        </div>

        <div>
          {selected ? (
            <AccountStatement account={selected} onChanged={load} />
          ) : (
            <div className="surface-card p-12 text-center text-muted-foreground">
              Select an account to see its statement.
            </div>
          )}
        </div>
      </section>

      <section>
        <CustomerRequests accounts={accounts} />
      </section>
    </main>
  );
}
