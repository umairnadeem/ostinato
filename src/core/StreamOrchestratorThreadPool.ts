import { StreamOrchestratorNode } from './StreamOrchestratorNode';

/**
 * StreamOrchestratorThreadPool<T, A>
 *
 * Manages multiple concurrent stream processing threads for multi-threaded orchestration.
 *
 * @template T - The type of emitted data items
 * @template A - The type of accumulated handler results
 */
export class StreamOrchestratorThreadPool<T, A> {
  private threads: StreamOrchestratorNode<T, A>[] = [new StreamOrchestratorNode<T, A>()];

  /**
   * Validate that a thread ID is sequential (not skipping indices).
   *
   * @param threadId - The thread index to validate
   * @param operation - The operation being performed (for error message)
   * @throws {Error} If threadId skips indices
   */
  private validateThreadId(threadId: number, operation: string): void {
    if (threadId < 0) {
      throw new Error(
        `Invalid thread ID ${threadId} for ${operation}: Thread ID must be non-negative. ` +
          `Current valid thread IDs are 0-${this.threads.length - 1}.`
      );
    }

    if (threadId > this.threads.length) {
      throw new Error(
        `Invalid thread ID ${threadId} for ${operation}: Cannot skip thread indices. ` +
          `Current threads: ${this.threads.length} (IDs 0-${this.threads.length - 1}). ` +
          `To create a new thread, use the next sequential ID: ${this.threads.length}. ` +
          `This ensures thread IDs are sequential and prevents bugs from typos.`
      );
    }
  }

  /**
   * Emit an item to a specific thread.
   *
   * @param item - The data item to emit
   * @param threadId - The thread index (default: 0)
   * @throws {Error} If threadId skips indices or is negative
   */
  public emit(item: T, threadId: number = 0): void {
    this.validateThreadId(threadId, 'emit');

    if (threadId === this.threads.length) {
      this.threads.push(new StreamOrchestratorNode<T, A>());
    }
    this.threads[threadId]!.emit(item);
  }

  /**
   * Create a branch on a specific thread.
   *
   * @param threadId - The thread index (default: 0)
   * @returns A new child node
   * @throws {Error} If threadId skips indices or is negative
   */
  public branch(threadId: number = 0): StreamOrchestratorNode<T, A> {
    this.validateThreadId(threadId, 'branch');

    if (threadId === this.threads.length) {
      this.threads.push(new StreamOrchestratorNode<T, A>());
    }
    return this.threads[threadId]!.branch();
  }

  /**
   * Close one or all threads.
   *
   * @param threadId - Optional specific thread to close
   * @throws {Error} If threadId is provided but refers to non-existent thread
   */
  public close(threadId?: number): void {
    if (threadId === undefined) {
      this.threads.forEach((thread) => thread.close());
      return;
    }

    if (threadId < 0 || threadId >= this.threads.length) {
      throw new Error(
        `Invalid thread ID ${threadId} for close: Thread does not exist. ` +
          `Current valid thread IDs are 0-${this.threads.length - 1}.`
      );
    }

    this.threads[threadId]!.close();
  }

  /**
   * Consume items from all threads in round-robin fashion.
   *
   * @param acc - The accumulator state
   * @yields {T} Items from all threads
   */
  public async *consume(acc: A): AsyncGenerator<T> {
    let active = true;
    while (active) {
      active = false;
      for (const thread of this.threads) {
        const next = await thread.next(acc);
        if (!next.done) {
          yield next.value;
          active = true;
        }
      }
    }
  }
}
