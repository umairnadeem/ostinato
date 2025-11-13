/**
 * Ostinato - A multi-threaded, full-duplex stream orchestration framework
 *
 * @packageDocumentation
 */

export const version = '0.1.0';

export { Ostinato } from './core';
export { StreamOrchestratorThreadPool } from './core/StreamOrchestratorThreadPool';
export { StreamOrchestratorNode } from './core/StreamOrchestratorNode';
export { AsyncQueue } from './core/AsyncQueue';

export type { FeedCallback, HookCallback, HandlerEntry } from './types';

export { createReadableStreamFromGenerator } from './utils';
