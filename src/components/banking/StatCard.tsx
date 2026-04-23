import { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "brass" | "hero";
}) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-6 animate-fade-up",
        tone === "default" && "surface-card",
        tone === "brass" && "bg-gradient-brass text-accent-foreground border-transparent shadow-brass",
        tone === "hero" && "bg-gradient-hero text-primary-foreground border-transparent shadow-elevated",
      )}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className={cn(
            "text-xs uppercase tracking-[0.18em]",
            tone === "default" ? "text-muted-foreground" : "opacity-80",
          )}>
            {label}
          </p>
          <p className="font-display text-3xl mt-2 tabular">{value}</p>
          {hint && <p className={cn("text-sm mt-2", tone === "default" ? "text-muted-foreground" : "opacity-75")}>{hint}</p>}
        </div>
        {icon && (
          <div className={cn(
            "rounded-xl p-2.5",
            tone === "default" ? "bg-secondary text-primary" : "bg-white/10",
          )}>
            {icon}
          </div>
        )}
      </div>
    </div>
  );
}
