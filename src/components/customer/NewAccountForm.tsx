import { FormEvent, useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { generateAccountNumber } from "@/lib/accountNumber";

interface Props {
  onCreated: () => void;
  holderName: string;
}

interface Defaults {
  savings_min_balance: number;
  current_min_balance: number;
  savings_interest_rate: number;
  current_overdraft_limit: number;
}

export function NewAccountForm({ onCreated, holderName }: Props) {
  const { user } = useAuth();
  const [type, setType] = useState<"savings" | "current">("savings");
  const [opening, setOpening] = useState("");
  const [holder, setHolder] = useState(holderName);
  const [defaults, setDefaults] = useState<Defaults>({
    savings_min_balance: 500,
    current_min_balance: 1000,
    savings_interest_rate: 0.045,
    current_overdraft_limit: 1000,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("system_settings").select("key,value");
      if (!data) return;
      const map: Record<string, unknown> = {};
      for (const r of data) map[r.key] = r.value;
      setDefaults({
        savings_min_balance: Number(map.savings_min_balance ?? 500),
        current_min_balance: Number(map.current_min_balance ?? 1000),
        savings_interest_rate: Number(map.savings_interest_rate ?? 0.045),
        current_overdraft_limit: Number(map.current_overdraft_limit ?? 1000),
      });
    })();
  }, []);

  const minBalance = type === "savings" ? defaults.savings_min_balance : defaults.current_min_balance;

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (!user) return;
    const opensWith = Number(opening || 0);
    if (opensWith < minBalance) {
      toast({
        title: "Opening deposit too low",
        description: `${type} accounts need at least ${minBalance} to open.`,
        variant: "destructive",
      });
      return;
    }
    setBusy(true);

    // 1. insert the account in 'pending' status — admin must approve
    const { data: acct, error } = await supabase
      .from("bank_accounts")
      .insert({
        owner_id: user.id,
        account_number: generateAccountNumber(),
        holder_name: holder.trim() || "Account holder",
        type,
        balance: 0,
        status: "pending",
        min_balance: minBalance,
        interest_rate: type === "savings" ? defaults.savings_interest_rate : 0,
        overdraft_limit: type === "current" ? defaults.current_overdraft_limit : 0,
      })
      .select()
      .single();

    if (error || !acct) {
      setBusy(false);
      toast({ title: "Couldn't open account", description: error?.message ?? "Unknown error", variant: "destructive" });
      return;
    }

    // 2. record opening deposit as a pending request? Simpler: store the
    // intended deposit on a service_request that admin will trigger after
    // approval. For now, record the desired opening balance as a note on
    // the request the admin sees.
    await supabase.from("service_requests").insert({
      account_id: acct.id,
      requested_by: user.id,
      kind: "support",
      amount: opensWith,
      note: `New ${type} account approval — opening deposit ${opensWith}`,
    });

    setBusy(false);
    toast({
      title: "Account submitted",
      description: "Admin will approve it shortly. You'll see it become active in your dashboard.",
    });
    onCreated();
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      <Tabs value={type} onValueChange={(v) => setType(v as "savings" | "current")}>
        <TabsList className="grid grid-cols-2 w-full">
          <TabsTrigger value="savings">Savings</TabsTrigger>
          <TabsTrigger value="current">Current</TabsTrigger>
        </TabsList>
      </Tabs>

      <div>
        <Label htmlFor="holder">Account holder name</Label>
        <Input id="holder" value={holder} onChange={(e) => setHolder(e.target.value)} required />
      </div>

      <div>
        <Label htmlFor="opening">Opening deposit</Label>
        <Input
          id="opening"
          type="number"
          inputMode="decimal"
          min={minBalance}
          step="0.01"
          value={opening}
          onChange={(e) => setOpening(e.target.value)}
          placeholder={String(minBalance)}
          required
        />
        <p className="text-[11px] text-muted-foreground mt-1">
          {type === "savings"
            ? `Minimum balance ${minBalance}. Earns ${(defaults.savings_interest_rate * 100).toFixed(2)}% / year.`
            : `Minimum balance ${minBalance}. Overdraft up to ${defaults.current_overdraft_limit} when active.`}
        </p>
      </div>

      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Submitting…" : "Submit for approval"}
      </Button>
    </form>
  );
}
