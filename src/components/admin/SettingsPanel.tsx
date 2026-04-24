import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";

interface Setting { key: string; value: unknown; }

const FIELDS: Array<{ key: string; label: string; help: string; isNumber?: boolean }> = [
  { key: "currency", label: "Currency code", help: "ISO 4217, e.g. INR, USD, EUR." },
  { key: "savings_min_balance", label: "Savings minimum balance", help: "Balance below this is not allowed.", isNumber: true },
  { key: "current_min_balance", label: "Current minimum balance", help: "Opening deposit must meet this.", isNumber: true },
  { key: "savings_interest_rate", label: "Savings interest rate (annual)", help: "Decimal — 0.045 = 4.5%.", isNumber: true },
  { key: "current_overdraft_limit", label: "Current overdraft limit", help: "How far below zero a current account may go.", isNumber: true },
  { key: "transfer_fee", label: "Transfer fee", help: "Charged per outbound transfer (0 = no fee).", isNumber: true },
];

export function SettingsPanel() {
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.from("system_settings").select("*");
    const map: Record<string, string> = {};
    for (const r of (data ?? []) as Setting[]) {
      map[r.key] = typeof r.value === "string" ? r.value : JSON.stringify(r.value);
    }
    setValues(map);
  }

  useEffect(() => { load(); }, []);

  async function save(key: string) {
    setBusy(key);
    const raw = values[key] ?? "";
    const field = FIELDS.find((f) => f.key === key);
    let parsed: unknown;
    try {
      if (field?.isNumber) {
        const n = Number(raw);
        if (!Number.isFinite(n)) throw new Error("Not a number");
        parsed = n;
      } else {
        parsed = raw.replace(/^"|"$/g, ""); // tolerate quoted input
      }
    } catch (err: unknown) {
      setBusy(null);
      toast({ title: "Invalid value", description: String(err), variant: "destructive" });
      return;
    }
    const { error } = await supabase
      .from("system_settings")
      .update({ value: parsed as never, updated_at: new Date().toISOString() })
      .eq("key", key);
    setBusy(null);
    if (error) toast({ title: "Save failed", description: error.message, variant: "destructive" });
    else toast({ title: "Saved" });
  }

  return (
    <div className="surface-card p-6">
      <h2 className="font-display text-xl mb-1">System settings</h2>
      <p className="text-xs text-muted-foreground mb-6">Defaults applied to new accounts. Existing accounts keep their original values.</p>
      <div className="grid md:grid-cols-2 gap-5">
        {FIELDS.map((f) => (
          <div key={f.key}>
            <Label htmlFor={f.key}>{f.label}</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id={f.key}
                value={values[f.key] ?? ""}
                onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              />
              <Button onClick={() => save(f.key)} disabled={busy === f.key}>{busy === f.key ? "…" : "Save"}</Button>
            </div>
            <p className="text-[11px] text-muted-foreground mt-1">{f.help}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
