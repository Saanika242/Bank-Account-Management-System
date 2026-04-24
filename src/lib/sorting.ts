/**
 * Hand-written sorts used by reports.
 *
 *  - quickSort   → ranks customers by total balance (descending) for the
 *                  "Top customers" report. In-place partition, random pivot
 *                  to avoid pathological cases on already-sorted input.
 *  - mergeSort   → orders transaction history by date or amount. Stable,
 *                  which matters when two transactions share a timestamp.
 *
 * Both accept a comparator so the same algorithm can drive different views.
 */

export type Cmp<T> = (a: T, b: T) => number;

export function quickSort<T>(input: T[], cmp: Cmp<T>): T[] {
  const arr = [...input];
  const stack: Array<[number, number]> = [[0, arr.length - 1]];

  while (stack.length) {
    const [lo, hi] = stack.pop()!;
    if (lo >= hi) continue;

    // randomised pivot — swap into the last slot
    const pivotIdx = lo + Math.floor(Math.random() * (hi - lo + 1));
    [arr[pivotIdx], arr[hi]] = [arr[hi], arr[pivotIdx]];
    const pivot = arr[hi];

    let i = lo;
    for (let j = lo; j < hi; j++) {
      if (cmp(arr[j], pivot) <= 0) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        i++;
      }
    }
    [arr[i], arr[hi]] = [arr[hi], arr[i]];

    stack.push([lo, i - 1]);
    stack.push([i + 1, hi]);
  }

  return arr;
}

export function mergeSort<T>(input: T[], cmp: Cmp<T>): T[] {
  if (input.length <= 1) return [...input];
  const mid = input.length >> 1;
  const left = mergeSort(input.slice(0, mid), cmp);
  const right = mergeSort(input.slice(mid), cmp);
  return merge(left, right, cmp);
}

function merge<T>(left: T[], right: T[], cmp: Cmp<T>): T[] {
  const out: T[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    if (cmp(left[i], right[j]) <= 0) out.push(left[i++]);
    else out.push(right[j++]);
  }
  while (i < left.length) out.push(left[i++]);
  while (j < right.length) out.push(right[j++]);
  return out;
}

// Common comparators
export const byBalanceDesc = (a: { balance: number | string }, b: { balance: number | string }) =>
  Number(b.balance) - Number(a.balance);

export const byDateDesc = (a: { created_at: string }, b: { created_at: string }) =>
  new Date(b.created_at).getTime() - new Date(a.created_at).getTime();

export const byAmountDesc = (a: { amount: number | string }, b: { amount: number | string }) =>
  Math.abs(Number(b.amount)) - Math.abs(Number(a.amount));
