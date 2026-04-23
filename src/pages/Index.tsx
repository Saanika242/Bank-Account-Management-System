import { useMemo, useState } from "react";
import { useBank } from "@/banking/useBank";
import { AccountCard } from "@/components/banking/AccountCard";
import { AccountDetail } from "@/components/banking/AccountDetail";
import { NewAccountDialog } from "@/components/banking/NewAccountDialog";
import { RequestQueue } from "@/components/banking/RequestQueue";
import { RecentActivity, TopCustomers } from "@/components/banking/Reports";
import { StatCard } from "@/components/banking/StatCard";
import { compactCurrency, currency } from "@/banking/format";
import { Button } from "@/components/ui/button";
import { Banknote, Coins, Landmark, Layers, RefreshCcw } from "lucide-react";

const Index = () => {
  const { bank, reset, mutate } = useBank();
  const accounts = bank.accounts;
  const [selectedId, setSelectedId] = useState<string | null>(accounts[0]?.id ?? null);
  const selected = useMemo(
    () => (selectedId ? bank.findById(selectedId) ?? null : null),
    [selectedId, bank, accounts.length],
  );

  const totalDeposits = bank.totalDeposits();
  const savingsCount = accounts.filter((a) => a.type === "savings").length;
  const currentCount = accounts.filter((a) => a.type === "current").length;
  const totalTx = accounts.reduce((s, a) => s + a.history.length, 0);

  return (
    <div className="min-h-screen bg-background">
      {/* Hero */}
      <header className="surface-hero relative overflow-hidden">
        <div className="grain absolute inset-0" aria-hidden />
        <div className="container relative py-14 lg:py-20">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-accent grid place-items-center text-accent-foreground">
                <Landmark className="h-5 w-5" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.3em] opacity-70">Meridian</p>
                <p className="font-display text-lg leading-none">Bank Account Management</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" onClick={() => { reset(); setSelectedId(null); }} className="text-primary-foreground hover:bg-white/10">
                <RefreshCcw className="h-4 w-4" /> Reset demo
              </Button>
              <NewAccountDialog />
            </div>
          </div>

          <div className="max-w-3xl mt-12">
            <p className="text-xs uppercase tracking-[0.3em] opacity-70">Overview</p>
            <h1 className="font-display text-5xl lg:text-6xl mt-3 leading-[1.05]">
              A calmer way to run your bank.
            </h1>
            <p className="mt-5 text-base lg:text-lg opacity-80 max-w-2xl">
              Open savings or current accounts, move money, accrue interest, queue loan requests
              and review structured reports — all powered by classic OOP, stacks, queues and sorting.
            </p>
          </div>
        </div>
      </header>

      {/* Stats */}
      <section className="container -mt-14 relative z-10">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            tone="brass"
            label="Total deposits"
            value={compactCurrency(totalDeposits)}
            hint={currency(totalDeposits)}
            icon={<Banknote className="h-5 w-5" />}
          />
          <StatCard
            label="Accounts"
            value={accounts.length}
            hint={`${savingsCount} savings · ${currentCount} current`}
            icon={<Layers className="h-5 w-5" />}
          />
          <StatCard
            label="Transactions"
            value={totalTx}
            hint="across all accounts"
            icon={<Coins className="h-5 w-5" />}
          />
          <StatCard
            label="Pending requests"
            value={bank.pendingRequests().length}
            hint="loans, cards & support"
            icon={<Layers className="h-5 w-5" />}
          />
        </div>
      </section>

      {/* Accounts + detail */}
      <section className="container mt-12 grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)] gap-6">
        <div>
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl">Accounts</h2>
            <span className="text-xs text-muted-foreground">{accounts.length} total</span>
          </div>
          <div className="space-y-3">
            {accounts.map((a) => (
              <AccountCard
                key={a.id}
                account={a}
                selected={selectedId === a.id}
                onSelect={() => setSelectedId(a.id)}
              />
            ))}
            {accounts.length === 0 && (
              <div className="surface-card p-10 text-center">
                <p className="text-muted-foreground">No accounts yet. Open one to get started.</p>
              </div>
            )}
          </div>
        </div>

        <div>
          {selected ? (
            <AccountDetail
              account={selected}
              onChange={mutate}
              onClose={() => setSelectedId(null)}
            />
          ) : (
            <div className="surface-card h-full min-h-[400px] grid place-items-center p-10 text-center">
              <div>
                <p className="font-display text-2xl">Select an account</p>
                <p className="text-muted-foreground mt-2 text-sm max-w-sm">
                  Choose any account on the left to deposit, withdraw, undo a transaction or accrue interest.
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Reports */}
      <section className="container mt-10 grid lg:grid-cols-2 gap-6">
        <TopCustomers />
        <RecentActivity />
      </section>

      {/* Requests */}
      <section className="container mt-10">
        <RequestQueue />
      </section>

      <footer className="container mt-16 mb-10 text-center text-xs text-muted-foreground">
        <p>Meridian — a teaching demo: OOP classes · LIFO undo · FIFO requests · quicksort & merge sort.</p>
      </footer>
    </div>
  );
};

export default Index;
