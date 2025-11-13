/**
 * Example 2: Fan-Out with Multiple Handlers
 *
 * Multiple handlers process the same stream concurrently.
 */

import { Ostinato } from '../src';

async function* tokens() {
  for (const t of ['The', ' ', 'quick', ' ', 'fox', '.']) {
    await new Promise((r) => setTimeout(r, 30));
    yield t;
  }
}

async function example() {
  const ostinato = new Ostinato<string, string, { text?: string; words?: number }>();

  // Handler 1: Build full text
  ostinato.addHandler((token, _pool, acc) => ({ ...acc, text: acc.text + token }), {
    text: '',
    words: 0,
  });

  // Handler 2: Count words
  ostinato.addHandler(
    (token, _pool, acc) => ({
      ...acc,
      words: (acc.words || 0) + (token.trim() && /\w/.test(token) ? 1 : 0),
    }),
    { text: '', words: 0 }
  );

  // Handler 3: Route to threads by type
  ostinato.addHandler((token, pool) => {
    pool.emit(token, token.trim() ? 0 : 1);
    return {};
  });

  ostinato.after((acc, pool) => {
    pool.emit(`\n[Text: "${acc.text}", Words: ${acc.words}]`);
    return acc;
  });

  ostinato.feed(tokens());

  for await (const out of ostinato.consume()) {
    process.stdout.write(out);
  }
}

example().catch(console.error);
