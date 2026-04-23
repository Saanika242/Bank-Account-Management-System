/**
 * Bank — the orchestrator.
 *  - Holds an Array of Accounts
 *  - Owns a FIFO Queue of pending loan/service requests
 *  - Persists to localStorage so the app survives a refresh
 */

import {
  Account,
  AccountSnapshot,
  CurrentAccount,
  SavingsAccount,
  accountFromSnapshot,
} from "./accounts";
import { Queue } from "./structures";

export type RequestKind = "loan" | "card" | "support";
export type RequestStatus = "pending" | "approved" | "rejected";

export interface ServiceRequest {
  id: string;
  accountId: string;
  kind: RequestKind;
  amount?: number; // for loans
  note?: string;
  status: RequestStatus;
  createdAt: number;
  resolvedAt?: number;
}

interface BankSnapshot {
  accounts: AccountSnapshot[];
  queue: ServiceRequest[];
  archive: ServiceRequest[];
}

const STORAGE_KEY = "meridian-bank-state-v1";

export class Bank {
  #accounts: Account[] = [];
  #requestQueue = new Queue<ServiceRequest>();
  #archive: ServiceRequest[] = [];

  // ------- Account CRUD -------
  openSavings(params: { holder: string; email: string; openingDeposit?: number; interestRate?: number }) {
    const acc = new SavingsAccount(params);
    this.#accounts.push(acc);
    return acc;
  }

  openCurrent(params: { holder: string; email: string; openingDeposit?: number; overdraftLimit?: number }) {
    const acc = new CurrentAccount(params);
    this.#accounts.push(acc);
    return acc;
  }

  closeAccount(id: string) {
    this.#accounts = this.#accounts.filter((a) => a.id !== id);
  }

  get accounts(): Account[] {
    return [...this.#accounts];
  }

  findById(id: string): Account | undefined {
    return this.#accounts.find((a) => a.id === id);
  }

  totalDeposits(): number {
    return this.#accounts.reduce((sum, a) => sum + Math.max(0, a.balance), 0);
  }

  // ------- Service request queue (FIFO) -------
  submitRequest(req: Omit<ServiceRequest, "id" | "status" | "createdAt">): ServiceRequest {
    const full: ServiceRequest = {
      ...req,
      id: crypto.randomUUID(),
      status: "pending",
      createdAt: Date.now(),
    };
    this.#requestQueue.enqueue(full);
    return full;
  }

  /** Process the next request in line — approve or reject. */
  processNextRequest(decision: "approve" | "reject"): ServiceRequest | null {
    const next = this.#requestQueue.dequeue();
    if (!next) return null;
    next.status = decision === "approve" ? "approved" : "rejected";
    next.resolvedAt = Date.now();

    // Loans, when approved, credit the account.
    if (next.status === "approved" && next.kind === "loan" && next.amount) {
      const acc = this.findById(next.accountId);
      if (acc) {
        // use a deposit-like credit but tagged as loan
        // we go through the protected credit by exposing deposit
        acc.deposit(next.amount, `Loan disbursement (${next.id.slice(0, 6)})`);
      }
    }
    this.#archive.unshift(next);
    return next;
  }

  pendingRequests(): ServiceRequest[] {
    return this.#requestQueue.toArray();
  }

  archivedRequests(): ServiceRequest[] {
    return [...this.#archive];
  }

  // ------- Persistence -------
  save() {
    const snap: BankSnapshot = {
      accounts: this.#accounts.map((a) => a.toJSON()),
      queue: this.#requestQueue.toArray(),
      archive: this.#archive,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snap));
  }

  load() {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    try {
      const snap = JSON.parse(raw) as BankSnapshot;
      this.#accounts = snap.accounts.map(accountFromSnapshot);
      this.#requestQueue = new Queue();
      for (const r of snap.queue) this.#requestQueue.enqueue(r);
      this.#archive = snap.archive ?? [];
      return true;
    } catch {
      return false;
    }
  }

  /** Wipe everything — used by the "reset demo" button. */
  reset() {
    this.#accounts = [];
    this.#requestQueue = new Queue();
    this.#archive = [];
    localStorage.removeItem(STORAGE_KEY);
  }

  /** Seed a few accounts so a fresh visitor sees something interesting. */
  seedDemo() {
    const a = this.openSavings({ holder: "Aanya Mehta", email: "aanya@meridian.bank", openingDeposit: 12_500, interestRate: 0.052 });
    const b = this.openCurrent({ holder: "Daniel Okafor", email: "daniel@meridian.bank", openingDeposit: 4_200, overdraftLimit: 1_500 });
    const c = this.openSavings({ holder: "Lior Shapira", email: "lior@meridian.bank", openingDeposit: 28_900, interestRate: 0.048 });
    const d = this.openCurrent({ holder: "Mei Tanaka", email: "mei@meridian.bank", openingDeposit: 760, overdraftLimit: 800 });

    a.deposit(2_300, "Salary");
    a.withdraw(540, "Groceries");
    b.withdraw(900, "Office rent");
    b.deposit(1_400, "Client payment");
    c.deposit(5_000, "Bonus");
    c.withdraw(1_200, "Travel");
    d.withdraw(1_100, "Equipment");

    this.submitRequest({ accountId: b.id, kind: "loan", amount: 8_000, note: "Inventory expansion" });
    this.submitRequest({ accountId: d.id, kind: "card", note: "Replacement debit card" });
    this.submitRequest({ accountId: a.id, kind: "support", note: "Update mailing address" });
  }
}
