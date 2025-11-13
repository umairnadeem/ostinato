/**
 * Core orchestration functionality for Ostinato
 */

import { HookCallback, HandlerEntry, FeedCallback } from '../types';
import { StreamOrchestratorThreadPool } from './StreamOrchestratorThreadPool';

/**
 * Ostinato<I, T, A>
 *
 * The root-level controller managing the full orchestration tree with support for
 * multi-threaded processing, fan-in/fan-out patterns, and lifecycle hooks.
 *
 * @template I - The input item type from the upstream async generator
 * @template T - The emitted data type (e.g., stream chunks) produced by handlers
 * @template A - The accumulator type for maintaining state across handler invocations
 *
 * @example
 * ```typescript
 * const orchestrator = new Ostinato<string, string, { count: number }>();
 * orchestrator.addHandler(async (item, pool, acc) => {
 *   pool.emit(item.toUpperCase());
 *   return { ...acc, count: (acc.count || 0) + 1 };
 * });
 * orchestrator.feed(inputGenerator());
 * for await (const item of orchestrator.consume()) {
 *   console.log(item);
 * }
 * ```
 */
export class Ostinato<I, T, A> {
  readonly threadPool = new StreamOrchestratorThreadPool<T, A>();
  private readonly afterHooks: HookCallback<T, A>[] = [];
  private handlers: HandlerEntry<I, T, A>[] = [];
  private combinedAcc: A | undefined;

  /**
   * Add a handler that will process each input item.
   *
   * @param handler - The callback function to process input items
   * @param initialAcc - Optional initial accumulator state for this handler
   * @returns This orchestrator instance for method chaining
   */
  addHandler(handler: FeedCallback<I, T, A>, initialAcc?: A): this {
    this.handlers.push({ handler, accumulator: initialAcc });
    return this;
  }

  /**
   * Feed an input async generator to all registered handlers concurrently.
   * Returns immediately and processes input asynchronously.
   *
   * @param input - The async generator providing input items
   * @returns This orchestrator instance for method chaining
   */
  feed(input: AsyncGenerator<I>): this {
    void (async () => {
      try {
        for await (const item of input) {
          const results = await Promise.all(
            this.handlers.map((entry) =>
              entry.handler(item, this.threadPool, entry.accumulator ?? ({} as A))
            )
          );
          for (let i = 0; i < this.handlers.length; i++) {
            this.handlers[i]!.accumulator = results[i];
          }
          this.combinedAcc = this.combineAccumulators(results);
        }

        let finalAcc = this.combineAccumulators(this.handlers.map((entry) => entry.accumulator));
        for (const hook of this.afterHooks) {
          finalAcc = await hook(finalAcc, this.threadPool);
        }
        this.combinedAcc = finalAcc;
        this.threadPool.close();
      } catch (error) {
        this.threadPool.close();
        throw error;
      }
    })();

    return this;
  }

  /**
   * Consume all emissions from the entire orchestration tree.
   *
   * @yields {T} Data items emitted by handlers through the thread pool
   */
  async *consume(): AsyncGenerator<T> {
    const acc =
      this.combinedAcc ?? this.combineAccumulators(this.handlers.map((entry) => entry.accumulator));
    for await (const item of this.threadPool.consume(acc)) {
      yield item;
    }
  }

  /**
   * Register a lifecycle hook to execute after all input has been processed.
   *
   * @param fn - The hook callback function
   * @returns This orchestrator instance for method chaining
   */
  after(fn: HookCallback<T, A>): this {
    this.afterHooks.push(fn);
    return this;
  }

  /**
   * Combine multiple handler accumulators into a single merged accumulator.
   *
   * @param accs - Array of accumulator values from handlers
   * @returns A single combined accumulator object
   */
  private combineAccumulators(accs: (A | undefined)[]): A {
    return accs.reduce<A>((combined, acc, index) => {
      if (typeof acc === 'object' && acc !== null && !Array.isArray(acc)) {
        return { ...combined, ...(acc ?? {}) };
      }
      return { ...combined, [`handler_${index}`]: acc };
    }, {} as A);
  }
}
