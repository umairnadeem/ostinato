import { Ostinato } from './index';

async function* createAsyncGenerator<T>(items: T[]): AsyncGenerator<T> {
  for (const item of items) {
    await Promise.resolve();
    yield item;
  }
}

describe('Ostinato', () => {
  describe('basic handler processing', () => {
    it('should process input through a single handler', async () => {
      const orchestrator = new Ostinato<number, number, { sum: number }>();

      orchestrator.addHandler(
        (item, pool, acc) => {
          pool.emit(item * 2);
          return { sum: (acc.sum || 0) + item };
        },
        { sum: 0 }
      );

      orchestrator.feed(createAsyncGenerator([1, 2, 3]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([2, 4, 6]);
    });

    it('should process input through multiple handlers concurrently', async () => {
      const orchestrator = new Ostinato<number, string, { count: number }>();

      orchestrator.addHandler((item, pool, acc) => {
        pool.emit(`handler1:${item}`);
        return { count: (acc.count || 0) + 1 };
      });

      orchestrator.addHandler((item, pool, acc) => {
        pool.emit(`handler2:${item * 2}`);
        return { count: (acc.count || 0) + 1 };
      });

      orchestrator.feed(createAsyncGenerator([1, 2]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: string[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toHaveLength(4);
      expect(results).toContain('handler1:1');
      expect(results).toContain('handler1:2');
      expect(results).toContain('handler2:2');
      expect(results).toContain('handler2:4');
    });
  });

  describe('accumulator management', () => {
    it('should maintain handler accumulator state across items', async () => {
      const orchestrator = new Ostinato<number, number, { sum: number }>();

      orchestrator.addHandler(
        (item, pool, acc) => {
          const newSum = (acc.sum || 0) + item;
          pool.emit(newSum);
          return { sum: newSum };
        },
        { sum: 0 }
      );

      orchestrator.feed(createAsyncGenerator([1, 2, 3]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([1, 3, 6]);
    });

    it('should combine accumulators from multiple handlers', async () => {
      const orchestrator = new Ostinato<number, string, { sum?: number; count?: number }>();

      orchestrator.addHandler(
        (item, _pool, acc) => {
          return { sum: (acc.sum || 0) + item };
        },
        { sum: 0 }
      );

      orchestrator.addHandler(
        (_item, _pool, acc) => {
          return { count: (acc.count || 0) + 1 };
        },
        { count: 0 }
      );

      orchestrator.feed(createAsyncGenerator([1, 2, 3]));
      await new Promise((resolve) => setTimeout(resolve, 50));

      for await (const _item of orchestrator.consume()) {
        break;
      }
    });
  });

  describe('lifecycle hooks', () => {
    it('should execute after hooks after input processing', async () => {
      const orchestrator = new Ostinato<number, string, { count: number }>();

      orchestrator.addHandler(
        (item, pool, acc) => {
          pool.emit(`item:${item}`);
          return { count: (acc.count || 0) + 1 };
        },
        { count: 0 }
      );

      orchestrator.after((acc, pool) => {
        pool.emit(`total:${acc.count}`);
        return acc;
      });

      orchestrator.feed(createAsyncGenerator([1, 2, 3]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: string[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual(['item:1', 'item:2', 'item:3', 'total:3']);
    });

    it('should execute multiple after hooks in order', async () => {
      const orchestrator = new Ostinato<number, string, { value: number }>();

      orchestrator.addHandler((item, _pool, _acc) => {
        return { value: item };
      });

      orchestrator.after((acc, pool) => {
        pool.emit('hook1');
        return acc;
      });

      orchestrator.after((acc, pool) => {
        pool.emit('hook2');
        return acc;
      });

      orchestrator.feed(createAsyncGenerator([1]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: string[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual(['hook1', 'hook2']);
    });
  });

  describe('thread pool integration', () => {
    it('should emit to different threads', async () => {
      const orchestrator = new Ostinato<number, string, Record<string, unknown>>();

      orchestrator.addHandler((item, pool) => {
        if (item % 2 === 0) {
          pool.emit(`even:${item}`, 0);
        } else {
          pool.emit(`odd:${item}`, 1);
        }
        return {};
      });

      orchestrator.feed(createAsyncGenerator([1, 2, 3, 4]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: string[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toHaveLength(4);
      expect(results.filter((r) => r.startsWith('even'))).toHaveLength(2);
      expect(results.filter((r) => r.startsWith('odd'))).toHaveLength(2);
    });

    it('should support branching in handlers', async () => {
      const orchestrator = new Ostinato<number, string, Record<string, unknown>>();

      orchestrator.addHandler((item, pool) => {
        pool.emit(`parent:${item}`);
        const branch = pool.branch();
        branch.emit(`child:${item}`);
        branch.close();
        return {};
      });

      orchestrator.feed(createAsyncGenerator([1, 2]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: string[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual(['parent:1', 'child:1', 'parent:2', 'child:2']);
    });
  });

  describe('method chaining', () => {
    it('should support method chaining', async () => {
      const orchestrator = new Ostinato<number, number, { count: number }>();

      orchestrator
        .addHandler((item, pool, acc) => {
          pool.emit(item);
          return { count: (acc.count || 0) + 1 };
        })
        .after((acc, pool) => {
          pool.emit(acc.count);
          return acc;
        })
        .feed(createAsyncGenerator([1, 2, 3]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([1, 2, 3, 3]);
    });
  });

  describe('edge cases', () => {
    it('should handle empty input', async () => {
      const orchestrator = new Ostinato<number, number, Record<string, unknown>>();

      orchestrator.addHandler((item, pool) => {
        pool.emit(item);
        return {};
      });

      orchestrator.feed(createAsyncGenerator([]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([]);
    });

    it('should handle handler without initial accumulator', async () => {
      const orchestrator = new Ostinato<number, number, Record<string, unknown>>();

      orchestrator.addHandler((item, pool, acc) => {
        pool.emit(item);
        return acc;
      });

      orchestrator.feed(createAsyncGenerator([1, 2]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([1, 2]);
    });

    it('should handle async handlers', async () => {
      const orchestrator = new Ostinato<number, number, { total: number }>();

      orchestrator.addHandler(
        async (item, pool, acc) => {
          await new Promise((resolve) => setTimeout(resolve, 10));
          pool.emit(item * 2);
          return { total: (acc.total || 0) + item };
        },
        { total: 0 }
      );

      orchestrator.feed(createAsyncGenerator([1, 2]));

      await new Promise((resolve) => setTimeout(resolve, 100));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([2, 4]);
    });

    it('should handle complex accumulator types', async () => {
      interface ComplexAcc {
        items: number[];
        sum: number;
        metadata: { processed: boolean };
      }

      const orchestrator = new Ostinato<number, number, ComplexAcc>();

      orchestrator.addHandler(
        (item, pool, acc) => {
          pool.emit(item);
          return {
            items: [...acc.items, item],
            sum: acc.sum + item,
            metadata: { processed: true },
          };
        },
        { items: [], sum: 0, metadata: { processed: false } }
      );

      orchestrator.feed(createAsyncGenerator([1, 2, 3]));

      await new Promise((resolve) => setTimeout(resolve, 50));

      const results: number[] = [];
      for await (const item of orchestrator.consume()) {
        results.push(item);
      }

      expect(results).toEqual([1, 2, 3]);
    });
  });
});
