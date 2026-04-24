import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { ShieldCheck } from "lucide-react";

/**
 * Hidden bootstrap route — only useful while no admin exists yet.
 *  1. Creates an auth user.
 *  2. Calls bootstrap_first_admin() which throws if any admin already exists.
 * After the first admin is set, this page becomes a dead-end and shows a notice.
 */
export default function AdminSignup() {
  const { signUp, signIn, user } = useAuth();
  const [adminExists, setAdminExists] = useState<boolean | null>(null);
  const [form, setForm] = useState({ full_name: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      // Check if at least one admin row exists. Anyone signed in can read their own roles,
      // but not others — so we use a head count via the RPC error path: simpler to just
      // try a select that's allowed for everyone — settings table.
      const { count } = await supabase
        .from("user_roles")
        .select("*", { count: "exact", head: true })
        .eq("role", "admin");
      setAdminExists((count ?? 0) > 0);
    })();
  }, []);

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (adminExists) return;
    if (form.password.length < 8) {
      toast({ title: "Password too short", description: "At least 8 characters.", variant: "destructive" });
      return;
    }
    setBusy(true);

    // 1. signup (or sign in if email already exists)
    let signedIn = false;
    if (!user) {
      const { error: suErr } = await signUp({
        email: form.email,
        password: form.password,
        full_name: form.full_name,
      });
      if (suErr && !suErr.toLowerCase().includes("already")) {
        setBusy(false);
        toast({ title: "Sign-up failed", description: suErr, variant: "destructive" });
        return;
      }
      const { error: siErr } = await signIn(form.email, form.password);
      if (siErr) {
        setBusy(false);
        toast({ title: "Sign-in failed", description: siErr, variant: "destructive" });
        return;
      }
      signedIn = true;
    }

    // tiny delay for session propagation
    await new Promise((r) => setTimeout(r, 300));

    const { error } = await supabase.rpc("bootstrap_first_admin");
    setBusy(false);
    if (error) {
      toast({ title: "Could not promote", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "You're the admin now", description: "Welcome aboard. Reloading…" });
    setTimeout(() => {
      window.location.href = "/admin";
    }, 600);
  }

  if (adminExists === null) {
    return <div className="container py-24 text-center text-muted-foreground">Checking…</div>;
  }

  if (adminExists) {
    return (
      <main className="container py-24 max-w-lg mx-auto text-center">
        <ShieldCheck className="h-10 w-10 mx-auto text-success" />
        <h1 className="font-display text-3xl mt-4">Admin already configured</h1>
        <p className="text-muted-foreground mt-3">
          This page only works once, when no admin exists yet. Ask the existing admin
          to grant you access from the admin panel.
        </p>
        <Button className="mt-6" onClick={() => navigate("/")}>Back home</Button>
      </main>
    );
  }

  return (
    <main className="container py-16 max-w-lg mx-auto">
      <div className="surface-card p-8">
        <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Bootstrap</p>
        <h1 className="font-display text-3xl mt-2">Create the first admin</h1>
        <p className="text-sm text-muted-foreground mt-2">
          This route is only reachable until the first admin is created. After that
          it locks itself permanently.
        </p>

        <form onSubmit={handle} className="space-y-4 mt-6">
          <div>
            <Label htmlFor="a-name">Full name</Label>
            <Input id="a-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
          </div>
          <div>
            <Label htmlFor="a-email">Email</Label>
            <Input id="a-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <Label htmlFor="a-password">Password</Label>
            <Input id="a-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} />
          </div>
          <Button type="submit" disabled={busy} className="w-full">
            {busy ? "Working…" : "Create admin"}
          </Button>
        </form>
      </div>
    </main>
  );
}
