import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useBank } from "@/banking/useBank";

export function NewAccountDialog() {
  const { openSavings, openCurrent } = useBank();
  const [open, setOpen] = useState(false);
  const [holder, setHolder] = useState("");
  const [email, setEmail] = useState("");
  const [deposit, setDeposit] = useState("");
  const [rate, setRate] = useState("4.5");
  const [overdraft, setOverdraft] = useState("1000");
  const [tab, setTab] = useState<"savings" | "current">("savings");

  const reset = () => {
    setHolder(""); setEmail(""); setDeposit("");
    setRate("4.5"); setOverdraft("1000");
  };

  const submit = () => {
    if (!holder.trim()) return toast.error("Add an account holder name.");
    if (!email.trim() || !email.includes("@")) return toast.error("Add a valid email.");
    const opening = Number(deposit) || 0;
    if (opening < 0) return toast.error("Opening deposit must be ≥ 0.");

    if (tab === "savings") {
      const r = Number(rate);
      if (!Number.isFinite(r) || r < 0 || r > 25) return toast.error("Interest rate must be 0–25%.");
      openSavings({ holder, email, openingDeposit: opening, interestRate: r / 100 });
    } else {
      const o = Number(overdraft);
      if (!Number.isFinite(o) || o < 0) return toast.error("Overdraft must be ≥ 0.");
      openCurrent({ holder, email, openingDeposit: opening, overdraftLimit: o });
    }
    toast.success(`${tab === "savings" ? "Savings" : "Current"} account opened for ${holder}.`);
    reset();
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary text-primary-foreground hover:bg-primary-glow">
          <Plus className="h-4 w-4" /> New account
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Open an account</DialogTitle>
          <DialogDescription>Choose a type and we'll generate the account number for you.</DialogDescription>
        </DialogHeader>

        <Tabs value={tab} onValueChange={(v) => setTab(v as "savings" | "current")}>
          <TabsList className="grid grid-cols-2 w-full">
            <TabsTrigger value="savings">Savings</TabsTrigger>
            <TabsTrigger value="current">Current</TabsTrigger>
          </TabsList>

          <div className="space-y-4 mt-5">
            <div className="space-y-2">
              <Label>Account holder</Label>
              <Input value={holder} onChange={(e) => setHolder(e.target.value)} placeholder="e.g. Priya Raman" />
            </div>
            <div className="space-y-2">
              <Label>Email</Label>
              <Input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
            </div>
            <div className="space-y-2">
              <Label>Opening deposit</Label>
              <Input value={deposit} onChange={(e) => setDeposit(e.target.value)} inputMode="decimal" placeholder="0.00" />
            </div>

            <TabsContent value="savings" className="m-0 space-y-2">
              <Label>Annual interest rate (%)</Label>
              <Input value={rate} onChange={(e) => setRate(e.target.value)} inputMode="decimal" />
            </TabsContent>
            <TabsContent value="current" className="m-0 space-y-2">
              <Label>Overdraft limit</Label>
              <Input value={overdraft} onChange={(e) => setOverdraft(e.target.value)} inputMode="decimal" />
            </TabsContent>
          </div>
        </Tabs>

        <DialogFooter>
          <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          <Button onClick={submit} className="bg-primary text-primary-foreground hover:bg-primary-glow">Open account</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
