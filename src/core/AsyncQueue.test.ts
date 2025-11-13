import { AsyncQueue } from './AsyncQueue';

describe('AsyncQueue', () => {
  describe('push and iteration', () => {
    it('should yield items in FIFO order', async () => {
      const queue = new AsyncQueue<number>();
      queue.push(1);
      queue.push(2);
      queue.push(3);
      queue.close();

      const results: number[] = [];
      for await (const item of queue) {
        results.push(item);
      }

      expect(results).toEqual([1, 2, 3]);
    });

    it('should handle async iteration with delayed push', async () => {
      const queue = new AsyncQueue<string>();
      const results: string[] = [];

      const consumer = (async () => {
        for await (const item of queue) {
          results.push(item);
        }
      })();

      await new Promise((resolve) => setTimeout(resolve, 10));
      queue.push('a');
      await new Promise((resolve) => setTimeout(resolve, 10));
      queue.push('b');
      await new Promise((resolve) => setTimeout(resolve, 10));
      queue.close();

      await consumer;
      expect(results).toEqual(['a', 'b']);
    });

    it('should support multiple concurrent consumers', async () => {
      const queue = new AsyncQueue<number>();
      const results1: number[] = [];
      const results2: number[] = [];

      const consumer1 = (async () => {
        for await (const item of queue) {
          results1.push(item);
        }
      })();

      const consumer2 = (async () => {
        for await (const item of queue) {
          results2.push(item);
        }
      })();

      queue.push(1);
      queue.push(2);
      queue.push(3);
      queue.push(4);
      await new Promise((resolve) => setTimeout(resolve, 10));
      queue.close();

      await Promise.all([consumer1, consumer2]);

      expect(results1.length + results2.length).toBe(4);
      expect([...results1, ...results2].sort()).toEqual([1, 2, 3, 4]);
    });
  });

  describe('close', () => {
    it('should prevent further pushes after closing', () => {
      const queue = new AsyncQueue<number>();
      queue.close();

      expect(() => queue.push(1)).toThrow('Queue is closed');
    });

    it('should complete iteration when closed', async () => {
      const queue = new AsyncQueue<number>();
      queue.push(1);
      queue.close();

      const results: number[] = [];
      for await (const item of queue) {
        results.push(item);
      }

      expect(results).toEqual([1]);
    });

    it('should resolve pending consumers when closed', async () => {
      const queue = new AsyncQueue<number>();
      const results: number[] = [];

      const consumer = (async () => {
        for await (const item of queue) {
          results.push(item);
        }
      })();

      await new Promise((resolve) => setTimeout(resolve, 10));
      queue.close();
      await consumer;

      expect(results).toEqual([]);
    });
  });

  describe('edge cases', () => {
    it('should handle empty queue iteration', async () => {
      const queue = new AsyncQueue<number>();
      queue.close();

      const results: number[] = [];
      for await (const item of queue) {
        results.push(item);
      }

      expect(results).toEqual([]);
    });

    it('should handle rapid push/pull', async () => {
      const queue = new AsyncQueue<number>();
      const count = 1000;
      const results: number[] = [];

      const consumer = (async () => {
        for await (const item of queue) {
          results.push(item);
        }
      })();

      for (let i = 0; i < count; i++) {
        queue.push(i);
      }
      queue.close();

      await consumer;
      expect(results).toHaveLength(count);
      expect(results).toEqual(Array.from({ length: count }, (_, i) => i));
    });

    it('should handle complex types', async () => {
      interface TestData {
        id: number;
        value: string;
      }

      const queue = new AsyncQueue<TestData>();
      const data1: TestData = { id: 1, value: 'test1' };
      const data2: TestData = { id: 2, value: 'test2' };

      queue.push(data1);
      queue.push(data2);
      queue.close();

      const results: TestData[] = [];
      for await (const item of queue) {
        results.push(item);
      }

      expect(results).toEqual([data1, data2]);
    });
  });
});
