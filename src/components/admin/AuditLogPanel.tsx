import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatDate } from "@/lib/format";

interface Entry {
  id: string;
  actor_id: string | null;
  action: string;
  target: string | null;
  details: unknown;
  created_at: string;
}

export function AuditLogPanel() {
  const [rows, setRows] = useState<Entry[]>([]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("audit_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100);
      setRows((data ?? []) as Entry[]);
    })();
  }, []);

  return (
    <div className="surface-card p-6">
      <h2 className="font-display text-xl mb-3">Audit log</h2>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>When</TableHead>
              <TableHead>Action</TableHead>
              <TableHead>Target</TableHead>
              <TableHead>Details</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">No events yet.</TableCell></TableRow>
            ) : rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell className="text-xs text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                <TableCell className="text-sm">{r.action}</TableCell>
                <TableCell className="font-mono-tab text-xs">{r.target?.slice(0, 8) ?? "—"}</TableCell>
                <TableCell className="text-xs text-muted-foreground truncate max-w-md">
                  {r.details ? JSON.stringify(r.details) : "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
