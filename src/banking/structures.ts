/**
 * Linear data structures used by the banking core.
 * Kept tiny and dependency-free so they're easy to reason about.
 */

export class Stack<T> {
  // private field — true encapsulation, can't be poked from outside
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

  toArray(): T[] {
    return [...this.#items];
  }

  clear() {
    this.#items.length = 0;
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

  front(): T | undefined {
    return this.#items[0];
  }

  get size() {
    return this.#items.length;
  }

  toArray(): T[] {
    return [...this.#items];
  }
}
