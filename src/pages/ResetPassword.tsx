import { FormEvent, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [pwd, setPwd] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Supabase puts the recovery token in the URL hash and exchanges it
    // automatically; we just wait for the session to appear.
    const { data } = supabase.auth.onAuthStateChange((evt) => {
      if (evt === "PASSWORD_RECOVERY" || evt === "SIGNED_IN") setReady(true);
    });
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (pwd.length < 8) {
      toast({ title: "Password too short", description: "At least 8 characters.", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password: pwd });
    setBusy(false);
    if (error) {
      toast({ title: "Couldn't update", description: error.message, variant: "destructive" });
      return;
    }
    toast({ title: "Password updated", description: "You can sign in with the new password." });
    await supabase.auth.signOut();
    navigate("/auth", { replace: true });
  }

  return (
    <main className="container py-16 max-w-md mx-auto">
      <div className="surface-card p-8">
        <h1 className="font-display text-2xl">Set a new password</h1>
        {!ready ? (
          <p className="text-sm text-muted-foreground mt-3">
            Open the link from your email to continue. If you got here by mistake, head{" "}
            <button className="underline" onClick={() => navigate("/")}>back home</button>.
          </p>
        ) : (
          <form onSubmit={handle} className="space-y-4 mt-4">
            <div>
              <Label htmlFor="np">New password</Label>
              <Input id="np" type="password" value={pwd} onChange={(e) => setPwd(e.target.value)} required minLength={8} />
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              {busy ? "Updating…" : "Update password"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
