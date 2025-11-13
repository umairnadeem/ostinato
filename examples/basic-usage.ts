/**
 * Basic Usage Example
 *
 * Quick start showing core concepts.
 */

import { Ostinato } from '../src';

async function* data() {
  for (const s of ['Hello', ' ', 'Ostinato', '!']) {
    yield s;
  }
}

async function main() {
  const ostinato = new Ostinato<string, string, { count: number }>();

  ostinato.addHandler(
    (item, pool, acc) => {
      pool.emit(item.toUpperCase());
      return { count: acc.count + 1 };
    },
    { count: 0 }
  );

  ostinato.after((acc, pool) => {
    pool.emit(`\n[Processed ${acc.count} items]`);
    return acc;
  });

  ostinato.feed(data());

  for await (const out of ostinato.consume()) {
    process.stdout.write(out);
  }
}

main().catch(console.error);
