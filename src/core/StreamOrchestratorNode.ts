import { AsyncQueue } from './AsyncQueue';

/**
 * StreamOrchestratorNode<T, A>
 *
 * Represents a node in the orchestration tree with support for hierarchical branching.
 *
 * @template T - The type of emitted data items
 * @template A - The type of accumulated handler results
 */
export class StreamOrchestratorNode<T, A> {
  private queue = new AsyncQueue<T | StreamOrchestratorNode<T, A>>();
  private iteratorStack = [this.queue[Symbol.asyncIterator]()];

  /**
   * Emit a data item to this node's queue.
   *
   * @param item - The data item to emit
   */
  public emit(item: T): void {
    this.queue.push(item);
  }

  /**
   * Create and enqueue a child node for fan-out patterns.
   *
   * @returns A new child node
   */
  public branch(): StreamOrchestratorNode<T, A> {
    const child = new StreamOrchestratorNode<T, A>();
    this.queue.push(child);
    return child;
  }

  /**
   * Close this node, preventing further emissions.
   */
  public close(): void {
    this.queue.close();
  }

  /**
   * Get the next item using depth-first traversal.
   *
   * @param acc - The accumulator state
   * @returns Iterator result with the next item or done signal
   */
  public async next(acc: A): Promise<IteratorResult<T>> {
    if (!this.iteratorStack.length) {
      return { done: true, value: undefined };
    }

    const currentIterator = this.iteratorStack.at(-1);
    if (!currentIterator) {
      return { done: true, value: undefined };
    }

    const next = await currentIterator.next();

    if (next?.done) {
      this.iteratorStack.pop();
      return await this.next(acc);
    }

    if (next?.value instanceof StreamOrchestratorNode) {
      this.iteratorStack.push(next.value.queue[Symbol.asyncIterator]());
      return await this.next(acc);
    }

    return next as IteratorResult<T>;
  }
}
