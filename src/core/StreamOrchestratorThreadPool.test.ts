import { StreamOrchestratorThreadPool } from './StreamOrchestratorThreadPool';

describe('StreamOrchestratorThreadPool', () => {
  describe('emit and consume', () => {
    it('should emit and consume from default thread', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      pool.emit('item1');
      pool.emit('item2');
      pool.close();

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toEqual(['item1', 'item2']);
    });

    it('should support multiple threads', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      pool.emit('thread0-item1', 0);
      pool.emit('thread1-item1', 1);
      pool.emit('thread0-item2', 0);
      pool.emit('thread1-item2', 1);
      pool.close();

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toContain('thread0-item1');
      expect(results).toContain('thread0-item2');
      expect(results).toContain('thread1-item1');
      expect(results).toContain('thread1-item2');
      expect(results).toHaveLength(4);
    });

    it('should create threads sequentially', async () => {
      const pool = new StreamOrchestratorThreadPool<number, Record<string, unknown>>();
      pool.emit(1, 0);
      pool.emit(2, 1);
      pool.emit(3, 2);
      pool.close();

      const results: number[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toContain(1);
      expect(results).toContain(2);
      expect(results).toContain(3);
    });
  });

  describe('branching', () => {
    it('should support branching on default thread', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      pool.emit('parent1');

      const branch = pool.branch();
      branch.emit('child1');
      branch.emit('child2');
      branch.close();

      pool.emit('parent2');
      pool.close();

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toEqual(['parent1', 'child1', 'child2', 'parent2']);
    });

    it('should support branching on specific threads', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      pool.emit('thread0', 0);

      const branch1 = pool.branch(1);
      branch1.emit('thread1-branch');
      branch1.close();

      pool.emit('thread1-item', 1);
      pool.close();

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toContain('thread0');
      expect(results).toContain('thread1-branch');
      expect(results).toContain('thread1-item');
    });
  });

  describe('closing', () => {
    it('should close all threads when no threadId provided', async () => {
      const pool = new StreamOrchestratorThreadPool<number, Record<string, unknown>>();
      pool.emit(1, 0);
      pool.emit(2, 1);
      pool.close();

      const results: number[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toEqual(expect.arrayContaining([1, 2]));
    });

    it('should close specific thread', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      pool.emit('thread0-1', 0);
      pool.emit('thread1-1', 1);
      pool.close(0);
      pool.emit('thread1-2', 1);
      pool.close(1);

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toContain('thread0-1');
      expect(results).toContain('thread1-1');
      expect(results).toContain('thread1-2');
    });
  });

  describe('round-robin consumption', () => {
    it('should consume from threads in round-robin fashion', async () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();

      pool.emit('t0-1', 0);
      pool.emit('t1-1', 1);
      pool.emit('t2-1', 2);
      pool.emit('t0-2', 0);
      pool.emit('t1-2', 1);
      pool.close();

      const results: string[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toHaveLength(5);
      const thread0Items = results.filter((item) => item.startsWith('t0'));
      const thread1Items = results.filter((item) => item.startsWith('t1'));
      const thread2Items = results.filter((item) => item.startsWith('t2'));

      expect(thread0Items).toEqual(['t0-1', 't0-2']);
      expect(thread1Items).toEqual(['t1-1', 't1-2']);
      expect(thread2Items).toEqual(['t2-1']);
    });
  });

  describe('thread validation', () => {
    it('should throw error when emitting to thread that skips indices', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.emit('test', 2)).toThrow(
        'Invalid thread ID 2 for emit: Cannot skip thread indices'
      );
      expect(() => pool.emit('test', 2)).toThrow('use the next sequential ID: 1');
    });

    it('should throw error when branching on thread that skips indices', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.branch(5)).toThrow(
        'Invalid thread ID 5 for branch: Cannot skip thread indices'
      );
      expect(() => pool.branch(5)).toThrow('use the next sequential ID: 1');
    });

    it('should throw error when using negative thread ID for emit', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.emit('test', -1)).toThrow(
        'Invalid thread ID -1 for emit: Thread ID must be non-negative'
      );
    });

    it('should throw error when using negative thread ID for branch', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.branch(-3)).toThrow(
        'Invalid thread ID -3 for branch: Thread ID must be non-negative'
      );
    });

    it('should throw error when closing negative thread ID', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.close(-1)).toThrow('Invalid thread ID -1 for close: Thread does not exist');
    });

    it('should throw error when closing non-existent thread', () => {
      const pool = new StreamOrchestratorThreadPool<number, Record<string, unknown>>();
      expect(() => pool.close(10)).toThrow('Invalid thread ID 10 for close: Thread does not exist');
    });

    it('should allow creating next sequential thread', () => {
      const pool = new StreamOrchestratorThreadPool<string, Record<string, unknown>>();
      expect(() => pool.emit('test0', 0)).not.toThrow();
      expect(() => pool.emit('test1', 1)).not.toThrow();
      expect(() => pool.emit('test2', 2)).not.toThrow();
    });
  });

  describe('edge cases', () => {
    it('should handle empty pool', async () => {
      const pool = new StreamOrchestratorThreadPool<number, Record<string, unknown>>();
      pool.close();

      const results: number[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toEqual([]);
    });

    it('should handle complex accumulator types', async () => {
      interface Acc {
        count: number;
        items: string[];
      }

      const pool = new StreamOrchestratorThreadPool<string, Acc>();
      pool.emit('test1');
      pool.emit('test2');
      pool.close();

      const acc: Acc = { count: 0, items: [] };
      const results: string[] = [];

      for await (const item of pool.consume(acc)) {
        results.push(item);
      }

      expect(results).toEqual(['test1', 'test2']);
    });

    it('should handle many threads', async () => {
      const pool = new StreamOrchestratorThreadPool<number, Record<string, unknown>>();
      const threadCount = 10;
      const itemsPerThread = 5;

      for (let t = 0; t < threadCount; t++) {
        for (let i = 0; i < itemsPerThread; i++) {
          pool.emit(t * 100 + i, t);
        }
      }
      pool.close();

      const results: number[] = [];
      for await (const item of pool.consume({})) {
        results.push(item);
      }

      expect(results).toHaveLength(threadCount * itemsPerThread);
    });
  });
});
