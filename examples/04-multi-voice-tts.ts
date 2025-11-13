/**
 * Example 4: Multi-Character Dialog with Concurrent TTS
 *
 * Multiple characters speaking concurrently, each with their own voice.
 * Shows how branches are consumed in creation order for proper dialog flow.
 */

import { Ostinato } from '../src';

async function* llmStream() {
  yield { text: 'Hello there.', speaker: 'alice' };
  yield { text: 'Hi Alice!', speaker: 'bob' };
  yield { text: 'How are you?', speaker: 'alice' };
}

async function* tts(text: string, voice: string) {
  for (let i = 0; i < 2; i++) {
    await new Promise((r) => setTimeout(r, 30));
    yield `[${voice}:chunk${i}]`;
  }
}

async function example() {
  const ostinato = new Ostinato<{ text: string; speaker: string }, string, Record<string, never>>();

  ostinato.addHandler((token, pool) => {
    // Thread 1: Text
    pool.emit(`${token.speaker}: ${token.text}\n`, 1);

    // Thread 0: Ordered audio branches are populated in the background
    const branch = pool.branch();
    void (async () => {
      for await (const audio of tts(token.text, token.speaker)) {
        branch.emit(audio);
      }
      branch.close();
    })();

    return {};
  });

  ostinato.feed(llmStream());

  for await (const out of ostinato.consume()) {
    // consume both the text script and the dialog audio chunks in order concurrently without blocking the main thread
    process.stdout.write(out);
  }
}

example().catch(console.error);
