import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Banknote, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

export default function Landing() {
  const { user, isAdmin } = useAuth();
  return (
    <main>
      <section className="surface-hero relative overflow-hidden">
        <div className="grain absolute inset-0" aria-hidden />
        <div className="container relative py-20 lg:py-28">
          <p className="text-[11px] uppercase tracking-[0.3em] opacity-70">Meridian Bank</p>
          <h1 className="font-display text-5xl lg:text-7xl mt-4 leading-[1.02] max-w-4xl">
            Banking that gets out of your way.
          </h1>
          <p className="mt-6 max-w-2xl text-base lg:text-lg opacity-85">
            Open savings or current accounts in seconds. Move money, accrue interest,
            request loans and watch every transaction land in a tidy, sortable ledger —
            all backed by a real database, real authentication, and real role-based access.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            {user ? (
              <Button asChild size="lg" variant="secondary">
                <Link to={isAdmin ? "/admin" : "/dashboard"}>
                  Go to {isAdmin ? "admin panel" : "dashboard"} <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            ) : (
              <>
                <Button asChild size="lg" variant="secondary">
                  <Link to="/auth?mode=signup">Open an account <ArrowRight className="h-4 w-4" /></Link>
                </Button>
                <Button asChild size="lg" variant="ghost" className="text-primary-foreground hover:bg-white/10">
                  <Link to="/auth">I already have one</Link>
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      <section className="container py-20 grid md:grid-cols-3 gap-6">
        <Feature icon={<Banknote className="h-5 w-5" />} title="Real money, real rules">
          Savings respect a minimum balance. Current accounts allow overdraft up to
          your limit. Every move is validated server-side.
        </Feature>
        <Feature icon={<ShieldCheck className="h-5 w-5" />} title="Bank-grade auth">
          Passwords are hashed and salted by Lovable Cloud auth. Failed-login lockout,
          per-row access policies, and admin audit logging are baked in.
        </Feature>
        <Feature icon={<Sparkles className="h-5 w-5" />} title="Designed to be calm">
          A warm, editorial interface that won't shout at you while you balance the
          books. Generous spacing, tabular numbers, no dark patterns.
        </Feature>
      </section>

      <section className="container pb-24">
        <div className="surface-card p-8 lg:p-12 grid lg:grid-cols-[1.2fr_1fr] gap-10 items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Built on solid foundations</p>
            <h2 className="font-display text-3xl lg:text-4xl mt-3 leading-tight">
              Atomic transfers. FIFO request queue. LIFO undo. Quicksort reports.
            </h2>
            <p className="mt-4 text-muted-foreground">
              The whole system is a study in clean architecture: TypeScript classes for
              domain logic, Postgres functions for atomic money movement, and hand-written
              sorts driving the admin reports. Open the app to see it work.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-sm">
            <Stat label="Account types" value="Savings · Current" />
            <Stat label="Transactions" value="Deposit · Withdraw · Transfer" />
            <Stat label="Sorting" value="Quicksort · Mergesort" />
            <Stat label="Security" value="RLS · Hashed passwords" />
          </div>
        </div>
      </section>

      <footer className="container pb-10 text-center text-xs text-muted-foreground flex items-center justify-center gap-2">
        <Lock className="h-3 w-3" /> Meridian — a teaching demo, but architected like the real thing.
      </footer>
    </main>
  );
}

function Feature({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="surface-card p-6">
      <div className="h-10 w-10 rounded-lg bg-accent/15 text-accent grid place-items-center mb-4">{icon}</div>
      <h3 className="font-display text-xl">{title}</h3>
      <p className="text-sm text-muted-foreground mt-2 leading-relaxed">{children}</p>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="border border-border rounded-xl p-4">
      <p className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground">{label}</p>
      <p className="font-display text-base mt-1">{value}</p>
    </div>
  );
}
