/**
 * Linear data structures used by the UI layer.
 *
 *  - Stack<T>  → LIFO. Powers the "undo last action" history on the
 *                customer dashboard so a user can revert their most recent
 *                deposit/withdraw/transfer if they made a mistake.
 *  - Queue<T>  → FIFO. Wraps the pending service-request list so the admin
 *                always processes the oldest request first, matching how
 *                real teller queues work.
 *
 * These are deliberately kept tiny and dependency-free.
 */

export class Stack<T> {
  #items: T[] = [];

  push(item: T) {
    this.#items.push(item);
  }

  pop(): T | undefined {
    return this.#items.pop();
  }

  peek(): T | undefined {
    return this.#items[this.#items.length - 1];
  }

  get size() {
    return this.#items.length;
  }

  clear() {
    this.#items = [];
  }

  toArray(): T[] {
    // newest first
    return [...this.#items].reverse();
  }
}

export class Queue<T> {
  #items: T[] = [];

  enqueue(item: T) {
    this.#items.push(item);
  }

  dequeue(): T | undefined {
    return this.#items.shift();
  }

  peek(): T | undefined {
    return this.#items[0];
  }

  get size() {
    return this.#items.length;
  }

  toArray(): T[] {
    return [...this.#items];
  }

  clear() {
    this.#items = [];
  }
}
