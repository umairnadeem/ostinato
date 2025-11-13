/**
 * Example 5: Real-World OpenAI + Cartesia/ElevenLabs
 *
 * Stream OpenAI tokens to client while sending audio to TTS WebSocket.
 * Demonstrates packet encoding for production use.
 */

import { Ostinato } from '../src';

async function* openaiStream() {
  for (const char of 'Hello. World.') {
    await new Promise((r) => setTimeout(r, 20));
    yield char;
  }
}

async function* ttsWebSocket(text: string) {
  // Simulate WebSocket TTS (Cartesia/ElevenLabs)
  for (let i = 0; i < 2; i++) {
    await new Promise((r) => setTimeout(r, 40));
    yield Buffer.from(`audio-chunk-${i}`);
  }
}

function encode(type: 'text' | 'audio', data: string | Buffer): Buffer {
  const payload = typeof data === 'string' ? Buffer.from(data) : data;
  const header = Buffer.from([type === 'text' ? 0x01 : 0x02]);
  return Buffer.concat([header, payload]);
}

async function example() {
  const ostinato = new Ostinato<string, Buffer, { buf: string }>();

  ostinato.addHandler(
    (char, pool, acc) => {
      // Thread 0: Send text immediately
      pool.emit(encode('text', char), 0);

      const buf = acc.buf + char;
      if (char === '.') {
        // Thread 1: TTS audio (non-blocking)
        const branch = pool.branch(1);
        void (async () => {
          for await (const audio of ttsWebSocket(buf)) {
            branch.emit(encode('audio', audio));
          }
          branch.close();
        })();
        return { buf: '' };
      }
      return { buf };
    },
    { buf: '' }
  );

  ostinato.feed(openaiStream());

  // Packets ready to send to client via WebSocket
  for await (const packet of ostinato.consume()) {
    const type = packet[0] === 0x01 ? 'text' : 'audio';
    const data = packet.subarray(1);
    console.log(`[${type}] ${data.toString()}`);
  }
}

example().catch(console.error);
