import { createReadableStreamFromGenerator } from './index';

function* createTestGenerator<T>(items: T[]): Generator<T> {
  for (const item of items) {
    yield item;
  }
}

describe('createReadableStreamFromGenerator', () => {
  it('should convert async generator to ReadableStream', async () => {
    const generator = createTestGenerator([1, 2, 3]);
    const stream = createReadableStreamFromGenerator(generator);

    expect(stream).toBeInstanceOf(ReadableStream);

    const reader = stream.getReader();
    const results: number[] = [];

    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      results.push(value);
    }

    expect(results).toEqual([1, 2, 3]);
  });

  it('should handle empty generator', async () => {
    const generator = createTestGenerator<number>([]);
    const stream = createReadableStreamFromGenerator(generator);
    const reader = stream.getReader();

    const { done } = await reader.read();
    expect(done).toBe(true);
  });

  it('should handle string generators', async () => {
    const generator = createTestGenerator(['a', 'b', 'c']);
    const stream = createReadableStreamFromGenerator(generator);
    const reader = stream.getReader();

    const results: string[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      results.push(value);
    }

    expect(results).toEqual(['a', 'b', 'c']);
  });

  it('should handle complex object types', async () => {
    interface TestData {
      id: number;
      name: string;
    }

    const data: TestData[] = [
      { id: 1, name: 'test1' },
      { id: 2, name: 'test2' },
    ];

    const generator = createTestGenerator(data);
    const stream = createReadableStreamFromGenerator(generator);
    const reader = stream.getReader();

    const results: TestData[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      results.push(value);
    }

    expect(results).toEqual(data);
  });

  it('should handle cancel operation', async () => {
    let returnCalled = false;

    function* generatorWithReturn(): Generator<number> {
      try {
        yield 1;
        yield 2;
        yield 3;
      } finally {
        returnCalled = true;
      }
    }

    const stream = createReadableStreamFromGenerator(generatorWithReturn());
    const reader = stream.getReader();

    await reader.read();
    await reader.cancel();

    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(returnCalled).toBe(true);
  });

  it('should handle large datasets', async () => {
    const count = 1000;
    function* largeGenerator(): Generator<number> {
      for (let i = 0; i < count; i++) {
        yield i;
      }
    }

    const stream = createReadableStreamFromGenerator(largeGenerator());
    const reader = stream.getReader();

    const results: number[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      results.push(value);
    }

    expect(results).toHaveLength(count);
    expect(results[0]).toBe(0);
    expect(results[count - 1]).toBe(count - 1);
  });

  it('should handle delayed generators', async () => {
    async function* delayedGenerator(): AsyncGenerator<string> {
      await new Promise((resolve) => setTimeout(resolve, 10));
      yield 'delayed1';
      await new Promise((resolve) => setTimeout(resolve, 10));
      yield 'delayed2';
    }

    const stream = createReadableStreamFromGenerator(delayedGenerator());
    const reader = stream.getReader();

    const results: string[] = [];
    // eslint-disable-next-line no-constant-condition
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      results.push(value);
    }

    expect(results).toEqual(['delayed1', 'delayed2']);
  });

  it('should properly close the stream when generator completes', async () => {
    const generator = createTestGenerator([1, 2]);
    const stream = createReadableStreamFromGenerator(generator);
    const reader = stream.getReader();

    await reader.read();
    await reader.read();
    const { done } = await reader.read();

    expect(done).toBe(true);
  });
});
