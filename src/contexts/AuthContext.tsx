import { createContext, ReactNode, useContext, useEffect, useState } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "customer";

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  last_login_at: string | null;
  failed_login_count: number;
  locked_until: string | null;
}

interface AuthCtx {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  roles: AppRole[];
  isAdmin: boolean;
  loading: boolean;
  signUp: (args: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    address?: string;
  }) => Promise<{ error?: string }>;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const Ctx = createContext<AppCtxLike | null>(null);
type AppCtxLike = AuthCtx;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);

  // IMPORTANT: subscribe BEFORE the initial getSession() call so we never
  // miss a token-refresh event that arrives during boot.
  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_evt, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      // Defer DB lookups so we don't deadlock the auth callback.
      if (sess?.user) {
        setTimeout(() => loadUserData(sess.user.id), 0);
      } else {
        setProfile(null);
        setRoles([]);
      }
    });

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      setUser(s?.user ?? null);
      if (s?.user) loadUserData(s.user.id).finally(() => setLoading(false));
      else setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function loadUserData(uid: string) {
    const [{ data: prof }, { data: roleRows }] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", uid).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
    ]);
    setProfile((prof as Profile) ?? null);
    setRoles(((roleRows ?? []) as { role: AppRole }[]).map((r) => r.role));
  }

  async function refreshProfile() {
    if (user) await loadUserData(user.id);
  }

  async function signUp(args: {
    email: string;
    password: string;
    full_name: string;
    phone?: string;
    address?: string;
  }) {
    const { error } = await supabase.auth.signUp({
      email: args.email,
      password: args.password,
      options: {
        emailRedirectTo: `${window.location.origin}/`,
        data: {
          full_name: args.full_name,
          phone: args.phone ?? null,
          address: args.address ?? null,
        },
      },
    });
    if (error) return { error: error.message };
    return {};
  }

  async function signIn(email: string, password: string) {
    // Pre-check: is the account currently locked?
    const { data: lookup } = await supabase
      .from("profiles")
      .select("locked_until")
      .eq("email", email.toLowerCase().trim())
      .maybeSingle();
    if (lookup?.locked_until && new Date(lookup.locked_until) > new Date()) {
      const mins = Math.ceil(
        (new Date(lookup.locked_until).getTime() - Date.now()) / 60000,
      );
      return { error: `Account locked. Try again in ${mins} minute(s).` };
    }

    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      // Bump failed-login counter (best-effort — rate-limited by RLS to self only after login)
      await bumpFailedLogin(email);
      return { error: error.message };
    }
    if (data.user) {
      await supabase
        .from("profiles")
        .update({ last_login_at: new Date().toISOString(), failed_login_count: 0, locked_until: null })
        .eq("id", data.user.id);
    }
    return {};
  }

  async function bumpFailedLogin(email: string) {
    // We can only update via RLS once authed, so this is purely advisory:
    // the DB-side counter is best-effort. We log it locally too.
    const key = `meridian:failed:${email.toLowerCase().trim()}`;
    const next = (Number(localStorage.getItem(key)) || 0) + 1;
    localStorage.setItem(key, String(next));
    if (next >= 5) {
      const until = new Date(Date.now() + 15 * 60_000).toISOString();
      localStorage.setItem(`meridian:locked:${email.toLowerCase().trim()}`, until);
    }
  }

  async function signOut() {
    await supabase.auth.signOut();
    setProfile(null);
    setRoles([]);
  }

  const value: AuthCtx = {
    session,
    user,
    profile,
    roles,
    isAdmin: roles.includes("admin"),
    loading,
    signUp,
    signIn,
    signOut,
    refreshProfile,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside <AuthProvider>");
  return v;
}
