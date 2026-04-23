/**
 * Core account model — built around real OOP:
 *  - Abstract base `Account`
 *  - Subclasses `SavingsAccount`, `CurrentAccount` (inheritance + polymorphism)
 *  - True private fields (#balance, #history) for data hiding
 *  - Static utility for account-number generation
 *  - Per-account undo stack (LIFO)
 */

import { Stack } from "./structures";

export type AccountType = "savings" | "current";
export type TxKind = "deposit" | "withdraw" | "interest" | "overdraft-fee" | "loan-credit";

export interface Transaction {
  id: string;
  kind: TxKind;
  amount: number; // positive = inflow, negative = outflow
  balanceAfter: number;
  timestamp: number;
  note?: string;
}

export interface AccountSnapshot {
  id: string;
  type: AccountType;
  number: string;
  holder: string;
  email: string;
  balance: number;
  openedAt: number;
  history: Transaction[];
  // savings
  interestRate?: number;
  // current
  overdraftLimit?: number;
}

export abstract class Account {
  readonly id: string;
  readonly number: string;
  readonly holder: string;
  readonly email: string;
  readonly openedAt: number;

  // Encapsulated state — only methods on this class can mutate it.
  #balance: number;
  #history: Transaction[] = [];
  #undoStack = new Stack<Transaction>();

  constructor(params: {
    id?: string;
    holder: string;
    email: string;
    openingDeposit?: number;
    openedAt?: number;
    number?: string;
  }) {
    this.id = params.id ?? crypto.randomUUID();
    this.holder = params.holder.trim();
    this.email = params.email.trim().toLowerCase();
    this.openedAt = params.openedAt ?? Date.now();
    this.number = params.number ?? Account.generateAccountNumber();
    this.#balance = 0;
    if (params.openingDeposit && params.openingDeposit > 0) {
      this.#commit("deposit", params.openingDeposit, "Opening deposit");
    }
  }

  // --- Static utility ---
  static generateAccountNumber(): string {
    // 12-digit pseudo IBAN-ish number
    const block = () => Math.floor(1000 + Math.random() * 9000).toString();
    return `${block()} ${block()} ${block()}`;
  }

  // --- Read-only views ---
  get balance(): number {
    return this.#balance;
  }

  get history(): Transaction[] {
    // hand back a copy so external code can't mutate our log
    return [...this.#history];
  }

  abstract get type(): AccountType;
  abstract get displayType(): string;

  // --- Operations ---
  deposit(amount: number, note?: string): Transaction {
    this.#assertPositive(amount);
    return this.#commit("deposit", amount, note);
  }

  /** Subclasses decide how much can be withdrawn. */
  withdraw(amount: number, note?: string): Transaction {
    this.#assertPositive(amount);
    if (!this.canWithdraw(amount)) {
      throw new BankingError(
        `Insufficient funds. Available: ${this.availableFunds().toFixed(2)}`,
      );
    }
    return this.#commit("withdraw", -amount, note);
  }

  /** Polymorphic — overridden by Current to allow overdraft. */
  canWithdraw(amount: number): boolean {
    return amount <= this.#balance;
  }

  availableFunds(): number {
    return this.#balance;
  }

  /** Pop the last transaction off the undo stack and reverse it. */
  undoLastTransaction(): Transaction | null {
    const last = this.#undoStack.pop();
    if (!last) return null;
    // remove from history
    this.#history = this.#history.filter((t) => t.id !== last.id);
    this.#balance -= last.amount;
    return last;
  }

  // --- Internal commit ---
  #commit(kind: TxKind, signedAmount: number, note?: string): Transaction {
    this.#balance = round2(this.#balance + signedAmount);
    const tx: Transaction = {
      id: crypto.randomUUID(),
      kind,
      amount: signedAmount,
      balanceAfter: this.#balance,
      timestamp: Date.now(),
      note,
    };
    this.#history.push(tx);
    this.#undoStack.push(tx);
    return tx;
  }

  /** Used by subclasses (e.g., interest credit) without exposing #commit. */
  protected creditInternal(kind: TxKind, amount: number, note?: string) {
    return this.#commit(kind, amount, note);
  }

  protected debitInternal(kind: TxKind, amount: number, note?: string) {
    return this.#commit(kind, -amount, note);
  }

  #assertPositive(amount: number) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BankingError("Amount must be a positive number.");
    }
  }

  // --- Serialization ---
  toJSON(): AccountSnapshot {
    return {
      id: this.id,
      type: this.type,
      number: this.number,
      holder: this.holder,
      email: this.email,
      balance: this.#balance,
      openedAt: this.openedAt,
      history: [...this.#history],
    };
  }

  /** Restore internal state from snapshot — only used by the bank loader. */
  hydrate(balance: number, history: Transaction[]) {
    this.#balance = balance;
    this.#history = [...history];
    // Rebuild undo stack from history so undo still works after reload.
    this.#undoStack.clear();
    for (const tx of history) this.#undoStack.push(tx);
  }
}

export class SavingsAccount extends Account {
  interestRate: number; // annual, as decimal (e.g. 0.045 = 4.5%)

  constructor(params: ConstructorParameters<typeof Account>[0] & { interestRate?: number }) {
    super(params);
    this.interestRate = params.interestRate ?? 0.045;
  }

  get type(): AccountType { return "savings"; }
  get displayType() { return "Savings"; }

  /** Credits interest for `months` months. Simple monthly accrual. */
  applyInterest(months = 1): number {
    const monthly = this.interestRate / 12;
    const interest = round2(this.balance * monthly * months);
    if (interest > 0) {
      this.creditInternal("interest", interest, `${months}mo interest @ ${(this.interestRate * 100).toFixed(2)}%`);
    }
    return interest;
  }

  override toJSON(): AccountSnapshot {
    return { ...super.toJSON(), interestRate: this.interestRate };
  }
}

export class CurrentAccount extends Account {
  overdraftLimit: number;

  constructor(params: ConstructorParameters<typeof Account>[0] & { overdraftLimit?: number }) {
    super(params);
    this.overdraftLimit = params.overdraftLimit ?? 1000;
  }

  get type(): AccountType { return "current"; }
  get displayType() { return "Current"; }

  override canWithdraw(amount: number): boolean {
    return amount <= this.balance + this.overdraftLimit;
  }

  override availableFunds(): number {
    return this.balance + this.overdraftLimit;
  }

  /** Charge a small fee whenever the account dips below zero post-withdrawal. */
  override withdraw(amount: number, note?: string) {
    const tx = super.withdraw(amount, note);
    if (this.balance < 0) {
      this.debitInternal("overdraft-fee", 5, "Overdraft fee");
    }
    return tx;
  }

  override toJSON(): AccountSnapshot {
    return { ...super.toJSON(), overdraftLimit: this.overdraftLimit };
  }
}

export class BankingError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BankingError";
  }
}

function round2(n: number) {
  return Math.round(n * 100) / 100;
}

export function accountFromSnapshot(s: AccountSnapshot): Account {
  const base = {
    id: s.id,
    holder: s.holder,
    email: s.email,
    openedAt: s.openedAt,
    number: s.number,
  };
  const acc =
    s.type === "savings"
      ? new SavingsAccount({ ...base, interestRate: s.interestRate })
      : new CurrentAccount({ ...base, overdraftLimit: s.overdraftLimit });
  acc.hydrate(s.balance, s.history);
  return acc;
}
