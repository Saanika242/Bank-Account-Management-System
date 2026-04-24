// Tiny formatting helpers — kept dependency-free so any component can use them.

export function currency(value: number | string | null | undefined, code = "INR") {
  const n = Number(value ?? 0);
  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 2,
    }).format(n);
  } catch {
    return `${code} ${n.toFixed(2)}`;
  }
}

export function compactCurrency(value: number, code = "INR") {
  return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
    notation: "compact",
    style: "currency",
    currency: code,
    maximumFractionDigits: 1,
  }).format(value);
}

export function formatDate(d: string | number | Date | null | undefined) {
  if (!d) return "—";
  const date = new Date(d);
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function formatDay(d: string | number | Date | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" });
}

export function maskAccountNumber(n?: string | null) {
  if (!n) return "—";
  const clean = n.replace(/\s+/g, "");
  if (clean.length < 4) return n;
  return `•••• ${clean.slice(-4)}`;
}
