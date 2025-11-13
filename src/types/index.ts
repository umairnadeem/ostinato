/**
 * Type definitions for Ostinato stream orchestration
 */

import { StreamOrchestratorThreadPool } from '../core/StreamOrchestratorThreadPool';

/**
 * Callback function for processing input items in a handler.
 *
 * @template I - Input item type
 * @template T - Emitted data type
 * @template A - Accumulator type
 */
export type FeedCallback<I, T, A> = (
  item: I,
  threadPool: StreamOrchestratorThreadPool<T, A>,
  acc: A
) => Promise<A> | A;

/**
 * Callback function for lifecycle hooks.
 *
 * @template T - Emitted data type
 * @template A - Accumulator type
 */
export type HookCallback<T, A> = (
  acc: A,
  threadPool: StreamOrchestratorThreadPool<T, A>
) => Promise<A> | A;

/**
 * Internal handler entry with its accumulator state.
 *
 * @template I - Input item type
 * @template T - Emitted data type
 * @template A - Accumulator type
 */
export interface HandlerEntry<I, T, A> {
  handler: FeedCallback<I, T, A>;
  accumulator: A | undefined;
}
