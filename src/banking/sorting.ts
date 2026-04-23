/**
 * Hand-written sorting helpers. We keep these explicit (instead of just
 * Array.sort one-liners) so the algorithm is easy to study.
 */

import type { Account, Transaction } from "./accounts";

/** Classic in-place quicksort — ranks accounts by balance, descending. */
export function topCustomersByBalance(accounts: Account[]): Account[] {
  const arr = [...accounts];
  quickSort(arr, 0, arr.length - 1, (a, b) => b.balance - a.balance);
  return arr;
}

function quickSort<T>(
  arr: T[],
  lo: number,
  hi: number,
  cmp: (a: T, b: T) => number,
) {
  if (lo >= hi) return;
  const pivot = arr[Math.floor((lo + hi) / 2)];
  let i = lo;
  let j = hi;
  while (i <= j) {
    while (cmp(arr[i], pivot) < 0) i++;
    while (cmp(arr[j], pivot) > 0) j--;
    if (i <= j) {
      [arr[i], arr[j]] = [arr[j], arr[i]];
      i++;
      j--;
    }
  }
  quickSort(arr, lo, j, cmp);
  quickSort(arr, i, hi, cmp);
}

export type TxSortKey = "date-desc" | "date-asc" | "amount-desc" | "amount-asc";

/** Stable merge sort for transactions — keeps equal items in original order. */
export function sortTransactions(
  txs: Transaction[],
  key: TxSortKey,
): Transaction[] {
  const cmp = comparators[key];
  return mergeSort([...txs], cmp);
}

const comparators: Record<TxSortKey, (a: Transaction, b: Transaction) => number> = {
  "date-desc": (a, b) => b.timestamp - a.timestamp,
  "date-asc": (a, b) => a.timestamp - b.timestamp,
  "amount-desc": (a, b) => Math.abs(b.amount) - Math.abs(a.amount),
  "amount-asc": (a, b) => Math.abs(a.amount) - Math.abs(b.amount),
};

function mergeSort<T>(arr: T[], cmp: (a: T, b: T) => number): T[] {
  if (arr.length <= 1) return arr;
  const mid = Math.floor(arr.length / 2);
  const left = mergeSort(arr.slice(0, mid), cmp);
  const right = mergeSort(arr.slice(mid), cmp);
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (cmp(left[i], right[j]) <= 0) out.push(left[i++]);
    else out.push(right[j++]);
  }
  return out.concat(left.slice(i)).concat(right.slice(j));
}
