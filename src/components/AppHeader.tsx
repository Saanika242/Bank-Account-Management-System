import { Link, NavLink, useNavigate } from "react-router-dom";
import { ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Landmark, LogOut } from "lucide-react";

export function AppHeader() {
  const { user, isAdmin, profile, signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <header className="border-b border-border bg-card/60 backdrop-blur sticky top-0 z-30">
      <div className="container flex items-center justify-between gap-4 py-3">
        <Link to="/" className="flex items-center gap-2">
          <div className="h-9 w-9 rounded-lg bg-primary text-primary-foreground grid place-items-center">
            <Landmark className="h-5 w-5" />
          </div>
          <div className="leading-tight">
            <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">Meridian</p>
            <p className="font-display text-base">Bank</p>
          </div>
        </Link>

        <nav className="flex items-center gap-1">
          {user ? (
            <>
              <NavTab to={isAdmin ? "/admin" : "/dashboard"}>
                {isAdmin ? "Admin panel" : "Dashboard"}
              </NavTab>
              <span className="hidden md:inline text-sm text-muted-foreground px-2">
                {profile?.full_name || user.email}
                {isAdmin && (
                  <span className="ml-2 text-[10px] uppercase tracking-widest bg-accent/20 text-accent-foreground px-1.5 py-0.5 rounded">
                    admin
                  </span>
                )}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={async () => {
                  await signOut();
                  navigate("/");
                }}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </Button>
            </>
          ) : (
            <>
              <NavTab to="/auth">Sign in</NavTab>
              <Button asChild size="sm">
                <Link to="/auth?mode=signup">Open account</Link>
              </Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

function NavTab({ to, children }: { to: string; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `px-3 py-1.5 rounded-md text-sm transition-colors ${
          isActive ? "bg-secondary text-secondary-foreground" : "hover:bg-secondary/60"
        }`
      }
    >
      {children}
    </NavLink>
  );
}
