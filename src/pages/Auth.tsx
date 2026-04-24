import { FormEvent, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";

export default function Auth() {
  const { signIn, signUp, user, isAdmin, loading } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [tab, setTab] = useState<"signin" | "signup">(
    params.get("mode") === "signup" ? "signup" : "signin",
  );

  useEffect(() => {
    if (!loading && user) {
      navigate(isAdmin ? "/admin" : "/dashboard", { replace: true });
    }
  }, [user, isAdmin, loading, navigate]);

  return (
    <main className="min-h-[calc(100vh-65px)] grid lg:grid-cols-2">
      <aside className="surface-hero relative hidden lg:block">
        <div className="grain absolute inset-0" aria-hidden />
        <div className="relative h-full flex flex-col justify-between p-12">
          <p className="text-[11px] uppercase tracking-[0.3em] opacity-70">Meridian</p>
          <div>
            <h2 className="font-display text-4xl leading-tight">
              A small ritual. <br /> A serious bank.
            </h2>
            <p className="mt-4 opacity-80 text-sm max-w-sm">
              Sign in to manage your accounts, or open a new one in under a minute.
              Your data is held in a real Postgres database with row-level security.
            </p>
          </div>
          <p className="text-xs opacity-60">© Meridian Bank · est. today</p>
        </div>
      </aside>

      <section className="flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <Tabs value={tab} onValueChange={(v) => setTab(v as "signin" | "signup")}>
            <TabsList className="grid grid-cols-2 w-full">
              <TabsTrigger value="signin">Sign in</TabsTrigger>
              <TabsTrigger value="signup">Open account</TabsTrigger>
            </TabsList>

            <TabsContent value="signin" className="mt-6">
              <SignInForm onSignIn={signIn} />
            </TabsContent>
            <TabsContent value="signup" className="mt-6">
              <SignUpForm onSignUp={signUp} onDone={() => setTab("signin")} />
            </TabsContent>
          </Tabs>

          <p className="text-center text-xs text-muted-foreground mt-8">
            Need a hand? <Link to="/" className="underline underline-offset-2">Back to home</Link>
          </p>
        </div>
      </section>
    </main>
  );
}

function SignInForm({ onSignIn }: { onSignIn: (e: string, p: string) => Promise<{ error?: string }> }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  async function handle(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await onSignIn(email.trim(), password);
    setBusy(false);
    if (error) toast({ title: "Sign in failed", description: error, variant: "destructive" });
  }

  async function forgot() {
    if (!email) {
      toast({ title: "Enter your email first", description: "We'll send a reset link there." });
      return;
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) toast({ title: "Couldn't send", description: error.message, variant: "destructive" });
    else toast({ title: "Check your inbox", description: "Reset link on its way." });
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      <div>
        <Label htmlFor="signin-email">Email</Label>
        <Input id="signin-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </div>
      <div>
        <Label htmlFor="signin-password">Password</Label>
        <Input id="signin-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Signing in…" : "Sign in"}
      </Button>
      <button type="button" onClick={forgot} className="text-xs text-muted-foreground hover:underline">
        Forgot your password?
      </button>
    </form>
  );
}

function SignUpForm({
  onSignUp,
  onDone,
}: {
  onSignUp: (a: { email: string; password: string; full_name: string; phone?: string; address?: string }) => Promise<{ error?: string }>;
  onDone: () => void;
}) {
  const [form, setForm] = useState({ full_name: "", email: "", phone: "", address: "", password: "" });
  const [busy, setBusy] = useState(false);

  async function handle(e: FormEvent) {
    e.preventDefault();
    if (form.password.length < 8) {
      toast({ title: "Password too short", description: "At least 8 characters.", variant: "destructive" });
      return;
    }
    setBusy(true);
    const { error } = await onSignUp(form);
    setBusy(false);
    if (error) {
      toast({ title: "Couldn't create account", description: error, variant: "destructive" });
    } else {
      toast({ title: "Welcome to Meridian", description: "You're signed in. Open your first account from the dashboard." });
      onDone();
    }
  }

  return (
    <form onSubmit={handle} className="space-y-4">
      <div>
        <Label htmlFor="su-name">Full name</Label>
        <Input id="su-name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} required />
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div>
          <Label htmlFor="su-email">Email</Label>
          <Input id="su-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </div>
        <div>
          <Label htmlFor="su-phone">Phone</Label>
          <Input id="su-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </div>
      </div>
      <div>
        <Label htmlFor="su-address">Address</Label>
        <Input id="su-address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
      </div>
      <div>
        <Label htmlFor="su-password">Password</Label>
        <Input id="su-password" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} autoComplete="new-password" />
        <p className="text-[11px] text-muted-foreground mt-1">At least 8 characters. Stored securely — we never see it in plain text.</p>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Creating…" : "Create account"}
      </Button>
    </form>
  );
}
