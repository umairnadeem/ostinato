/**
 * Example 1: Basic Stream Processing
 *
 * Transform tokens and track count using accumulator.
 */

import { Ostinato } from '../src';

async function* tokens() {
  for (const t of ['Hello', ' ', 'world', '!']) {
    await new Promise((r) => setTimeout(r, 50));
    yield t;
  }
}

async function example() {
  const ostinato = new Ostinato<string, string, { count: number }>();

  ostinato
    .addHandler(
      (token, pool, acc) => {
        pool.emit(token.toUpperCase());
        return { count: acc.count + 1 };
      },
      { count: 0 }
    )
    .after((acc, pool) => {
      pool.emit(`\n[Total: ${acc.count}]`);
      return acc;
    });

  ostinato.feed(tokens());

  for await (const out of ostinato.consume()) {
    process.stdout.write(out);
  }
}

example().catch(console.error);
