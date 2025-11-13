/**
 * AsyncQueue<T>
 *
 * A thread-safe asynchronous queue implementation that supports async iteration.
 *
 * @template T - The type of items stored in the queue
 */
export class AsyncQueue<T> {
  public queue: T[] = [];
  public resolvers: ((value: IteratorResult<T>) => void)[] = [];
  public closed = false;

  /**
   * Push an item onto the queue.
   *
   * @param item - The item to push onto the queue
   * @throws {Error} If the queue has been closed
   */
  push(item: T): void {
    if (this.closed) {
      throw new Error('Queue is closed');
    }
    const resolver = this.resolvers.shift();
    if (resolver) {
      resolver({ value: item, done: false });
    } else {
      this.queue.push(item);
    }
  }

  /**
   * Close the queue, preventing further pushes.
   */
  close(): void {
    this.closed = true;
    while (this.resolvers.length) {
      const resolve = this.resolvers.shift();
      resolve?.({ value: undefined, done: true });
    }
  }

  /**
   * Async iterator implementation.
   *
   * @yields {T} Items from the queue
   */
  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      if (this.queue.length) {
        yield this.queue.shift()!;
        continue;
      }
      if (this.closed) {
        return;
      }
      const next = await new Promise<IteratorResult<T>>((resolve) => {
        this.resolvers.push(resolve);
      });
      if (next.done) {
        return;
      }
      yield next.value;
    }
  }
}
