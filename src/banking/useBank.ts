import { useCallback, useMemo, useRef, useSyncExternalStore } from "react";
import { Bank } from "./bank";

/**
 * Singleton Bank instance plus a tiny pub/sub so React stays in sync
 * after every mutation. We don't use Redux/Zustand on purpose — this
 * keeps the OOP class as the single source of truth.
 */
const bank = new Bank();
if (!bank.load()) {
  bank.seedDemo();
  bank.save();
}

const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};
const notify = () => {
  bank.save();
  // bump version so useSyncExternalStore re-renders
  version++;
  listeners.forEach((l) => l());
};

let version = 0;
const getSnapshot = () => version;

export function useBank() {
  useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const bankRef = useRef(bank);

  const wrap = useCallback(<T extends (...args: any[]) => any>(fn: T) => {
    return ((...args: Parameters<T>) => {
      const result = fn(...args);
      notify();
      return result;
    }) as T;
  }, []);

  const api = useMemo(
    () => ({
      bank: bankRef.current,
      openSavings: wrap(bankRef.current.openSavings.bind(bankRef.current)),
      openCurrent: wrap(bankRef.current.openCurrent.bind(bankRef.current)),
      closeAccount: wrap(bankRef.current.closeAccount.bind(bankRef.current)),
      submitRequest: wrap(bankRef.current.submitRequest.bind(bankRef.current)),
      processNextRequest: wrap(bankRef.current.processNextRequest.bind(bankRef.current)),
      reset: wrap(() => {
        bankRef.current.reset();
        bankRef.current.seedDemo();
      }),
      mutate: notify,
    }),
    [wrap],
  );

  return api;
}
