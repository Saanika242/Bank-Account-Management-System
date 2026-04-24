import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { formatDate } from "@/lib/format";
import { ShieldX, Unlock, KeyRound } from "lucide-react";

interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  last_login_at: string | null;
  failed_login_count: number;
  locked_until: string | null;
  created_at: string;
}

export function CustomersPanel() {
  const [rows, setRows] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false });
    setRows((data ?? []) as Profile[]);
    setLoading(false);
  }

  useEffect(() => { load(); }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        r.email?.toLowerCase().includes(q) ||
        r.phone?.toLowerCase().includes(q),
    );
  }, [rows, search]);

  async function lockAccount(id: string) {
    const until = new Date(Date.now() + 60 * 60_000).toISOString();
    const { error } = await supabase.from("profiles").update({ locked_until: until }).eq("id", id);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: "Customer locked for 1 hour" }); load(); }
  }

  async function unlock(id: string) {
    const { error } = await supabase.from("profiles").update({ locked_until: null, failed_login_count: 0 }).eq("id", id);
    if (error) toast({ title: "Failed", description: error.message, variant: "destructive" });
    else { toast({ title: "Customer unlocked" }); load(); }
  }

  async function sendReset(email: string | null) {
    if (!email) return;
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) toast({ title: "Couldn't send", description: error.message, variant: "destructive" });
    else toast({ title: "Reset email sent", description: email });
  }

  return (
    <div className="surface-card p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl">Customers</h2>
        <Input placeholder="Search by name, email, phone…" value={search} onChange={(e) => setSearch(e.target.value)} className="max-w-xs" />
      </div>

      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Last login</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">Loading…</TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">No customers yet.</TableCell></TableRow>
            ) : (
              filtered.map((p) => {
                const locked = p.locked_until && new Date(p.locked_until) > new Date();
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium">{p.full_name || "—"}</TableCell>
                    <TableCell className="font-mono-tab text-xs">{p.email}</TableCell>
                    <TableCell className="text-sm">{p.phone ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{formatDate(p.last_login_at)}</TableCell>
                    <TableCell>
                      {locked ? (
                        <span className="text-xs text-destructive">Locked</span>
                      ) : (
                        <span className="text-xs text-success">Active</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right space-x-1">
                      {locked ? (
                        <Button variant="ghost" size="sm" onClick={() => unlock(p.id)}>
                          <Unlock className="h-3 w-3" /> Unlock
                        </Button>
                      ) : (
                        <Button variant="ghost" size="sm" onClick={() => lockAccount(p.id)}>
                          <ShieldX className="h-3 w-3" /> Lock
                        </Button>
                      )}
                      <Button variant="ghost" size="sm" onClick={() => sendReset(p.email)}>
                        <KeyRound className="h-3 w-3" /> Reset pw
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
