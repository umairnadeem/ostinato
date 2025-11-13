/**
 * Utility functions for Ostinato stream operations
 */

/**
 * Creates a ReadableStream from a generator or async generator.
 *
 * @template T - The type of items yielded by the generator
 * @param iterator - The generator or async generator to convert
 * @returns A ReadableStream that pulls values from the generator
 */
export function createReadableStreamFromGenerator<T>(
  iterator: Generator<T> | AsyncGenerator<T>
): ReadableStream<T> {
  return new ReadableStream<T>({
    async pull(controller) {
      const result = await iterator.next();
      if (result.done) {
        controller.close();
      } else {
        controller.enqueue(result.value);
      }
    },
    async cancel() {
      if (iterator.return) {
        await iterator.return(null);
      }
    },
  });
}
