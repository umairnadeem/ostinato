/**
 * Example 3: LLM to TTS with Concurrent Branching
 *
 * Stream LLM tokens to TTS in the background using non-blocking branches.
 * The key: use IIFEs so handlers don't block on TTS streams.
 */

import { Ostinato } from '../src';

async function* llmStream() {
  const tokens = ['Hello', ' ', 'world', '.', ' ', 'This', ' ', 'is', ' ', 'concurrent', '.'];
  for (const token of tokens) {
    await new Promise((r) => setTimeout(r, 50));
    yield token;
  }
}

async function* ttsStream(text: string) {
  for (let i = 0; i < 3; i++) {
    await new Promise((r) => setTimeout(r, 30));
    yield new Uint8Array([i]); // Mock audio chunk
  }
}

async function example() {
  const ostinato = new Ostinato<string, string, { buf: string }>();

  ostinato.addHandler(
    (token, pool, acc) => {
      pool.emit(token, 1); // Emit text immediately to another thread

      const buf = acc.buf + token;
      if (token === '.') {
        // Non-blocking: TTS runs in background, handler returns immediately
        const branch = pool.branch();
        void (async () => {
          for await (const audio of ttsStream(buf)) {
            branch.emit(`[Audio:${audio[0]}]`);
          }
          branch.close();
        })();
        return { buf: '' };
      }
      return { buf };
    },
    { buf: '' }
  );

  ostinato.feed(llmStream());

  for await (const out of ostinato.consume()) {
    // consume both the text script and the dialog audio chunks concurrently without blocking the main thread
    process.stdout.write(out);
  }
}

example().catch(console.error);
