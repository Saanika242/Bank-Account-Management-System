import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { compactCurrency, currency, formatDate } from "@/lib/format";
import { quickSort, byBalanceDesc, mergeSort, byDateDesc } from "@/lib/sorting";
import { TrendingUp, Wallet, Users, Activity } from "lucide-react";

interface AcctRow {
  id: string;
  account_number: string;
  holder_name: string;
  type: string;
  balance: number;
  status: string;
  owner_id: string;
}

interface TxRow {
  id: string;
  account_id: string;
  kind: string;
  amount: number;
  balance_after: number;
  created_at: string;
  note: string | null;
}

export function ReportsPanel() {
  const [accounts, setAccounts] = useState<AcctRow[]>([]);
  const [txs, setTxs] = useState<TxRow[]>([]);

  useEffect(() => {
    (async () => {
      const [{ data: a }, { data: t }] = await Promise.all([
        supabase.from("bank_accounts").select("id,account_number,holder_name,type,balance,status,owner_id").eq("status", "active"),
        supabase.from("transactions").select("*").gte("created_at", new Date(Date.now() - 30 * 86400_000).toISOString()),
      ]);
      setAccounts((a ?? []) as AcctRow[]);
      setTxs((t ?? []) as TxRow[]);
    })();
  }, []);

  const totalDeposits = accounts.reduce((s, a) => s + Math.max(0, Number(a.balance)), 0);
  const topByBalance = useMemo<AcctRow[]>(
    () => quickSort<AcctRow>(accounts, byBalanceDesc as (a: AcctRow, b: AcctRow) => number).slice(0, 8),
    [accounts],
  );
  const recentTxs = useMemo<TxRow[]>(
    () => mergeSort<TxRow>(txs, byDateDesc as (a: TxRow, b: TxRow) => number).slice(0, 12),
    [txs],
  );

  // Daily summary for the last 7 days
  const dailySummary = useMemo(() => {
    const map = new Map<string, { in: number; out: number; count: number }>();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400_000);
      const key = d.toISOString().slice(0, 10);
      map.set(key, { in: 0, out: 0, count: 0 });
    }
    for (const t of txs) {
      const key = t.created_at.slice(0, 10);
      const e = map.get(key);
      if (!e) continue;
      e.count += 1;
      if (Number(t.amount) >= 0) e.in += Number(t.amount);
      else e.out += Math.abs(Number(t.amount));
    }
    return [...map.entries()].map(([day, v]) => ({ day, ...v }));
  }, [txs]);

  return (
    <div className="space-y-6">
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatTile icon={<Wallet className="h-4 w-4" />} label="Total deposits" value={compactCurrency(totalDeposits)} hint={currency(totalDeposits)} />
        <StatTile icon={<Users className="h-4 w-4" />} label="Active accounts" value={String(accounts.length)} />
        <StatTile icon={<Activity className="h-4 w-4" />} label="30-day transactions" value={String(txs.length)} />
        <StatTile icon={<TrendingUp className="h-4 w-4" />} label="Net flow (30d)" value={compactCurrency(txs.reduce((s, t) => s + Number(t.amount), 0))} />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="surface-card p-6">
          <h2 className="font-display text-xl mb-1">Top customers by balance</h2>
          <p className="text-xs text-muted-foreground mb-4">Highest balances first.</p>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8">#</TableHead>
                <TableHead>Holder</TableHead>
                <TableHead>Type</TableHead>
                <TableHead className="text-right">Balance</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {topByBalance.length === 0 ? (
                <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No active accounts.</TableCell></TableRow>
              ) : topByBalance.map((a, i) => (
                <TableRow key={a.id}>
                  <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                  <TableCell>{a.holder_name}</TableCell>
                  <TableCell className="capitalize text-sm">{a.type}</TableCell>
                  <TableCell className="text-right font-mono-tab">{currency(a.balance)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        <div className="surface-card p-6">
          <h2 className="font-display text-xl mb-1">Daily volume — last 7 days</h2>
          <p className="text-xs text-muted-foreground mb-4">Inflow vs outflow per day.</p>
          <ul className="space-y-2 text-sm">
            {dailySummary.map((d) => {
              const total = Math.max(d.in, d.out, 1);
              return (
                <li key={d.day}>
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{d.day}</span>
                    <span>{d.count} txs</span>
                  </div>
                  <div className="flex gap-1 h-2 mt-1">
                    <div className="bg-success/70 rounded" style={{ width: `${(d.in / total) * 50}%` }} />
                    <div className="bg-destructive/70 rounded" style={{ width: `${(d.out / total) * 50}%` }} />
                  </div>
                  <div className="flex justify-between text-[11px] text-muted-foreground mt-0.5 font-mono-tab">
                    <span className="text-success">+{currency(d.in)}</span>
                    <span className="text-destructive">-{currency(d.out)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <div className="surface-card p-6">
        <h2 className="font-display text-xl mb-1">Recent activity</h2>
        <p className="text-xs text-muted-foreground mb-4">Most recent transactions across the bank.</p>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Kind</TableHead>
              <TableHead>Note</TableHead>
              <TableHead className="text-right">Amount</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recentTxs.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No activity in the last 30 days.</TableCell></TableRow>
            ) : recentTxs.map((t) => (
              <TableRow key={t.id}>
                <TableCell className="text-xs text-muted-foreground">{formatDate(t.created_at)}</TableCell>
                <TableCell className="capitalize text-sm">{t.kind.replace(/_/g, " ")}</TableCell>
                <TableCell className="text-sm truncate max-w-xs">{t.note ?? "—"}</TableCell>
                <TableCell className={`text-right font-mono-tab ${Number(t.amount) >= 0 ? "text-success" : "text-destructive"}`}>
                  {Number(t.amount) >= 0 ? "+" : ""}{currency(t.amount)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

function StatTile({ icon, label, value, hint }: { icon: React.ReactNode; label: string; value: string; hint?: string }) {
  return (
    <div className="surface-card p-5">
      <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-widest">
        {icon} {label}
      </div>
      <p className="font-display text-3xl mt-2 tabular">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground mt-1">{hint}</p>}
    </div>
  );
}
