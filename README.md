# ostinato

**Fan out async streams across multiple threads and branches. Consume everything back in predictable order. Zero blocking.**

```typescript
import { Ostinato } from 'ostinato';

const ostinato = new Ostinato();

ostinato.addHandler((token, pool, acc) => {
  pool.emit(token, 0); // Thread 0: instant

  if (token === '.') {
    // Branch runs in background (non-blocking!)
    const branch = pool.branch(1);
    void (async () => {
      for await (const chunk of slowAsyncOperation(acc.buffer)) {
        branch.emit(chunk); // Thread 1: whenever ready
      }
      branch.close();
    })();
    return { buffer: '' };
  }
  return { buffer: acc.buffer + token };
}, { buffer: '' });

ostinato.feed(inputStream());

// Consume everything in order: thread 0, then thread 1, then thread 0...
for await (const output of ostinato.consume()) {
  send(output); // ⚡️ instant → ⏳ async → ⚡️ instant → ⏳ async
}
```

## Why?

**The Problem:**
```
Input Stream → [Async Operation A] → Output
            → [Async Operation B] → Output  ❌ Race conditions
            → [Async Operation C] → Output  ❌ Out of order
```

**With Ostinato:**
```
Input Stream → 📊 Thread 0 → Output A ✓
            → 📊 Thread 1 → Output B ✓ Ordered
            → 📊 Thread 2 → Output C ✓ Concurrent
```

You want to:
- ⚡️ Process streams without blocking
- 🌊 Fan out to multiple async operations
- 🎯 Keep output in predictable order
- 🔀 Handle concurrent operations reliably

Common scenarios:
- **AI/LLM**: Stream tokens → multiple TTS providers → text + audio output
- **Data Processing**: Stream records → transform + validate + enrich → unified output
- **API Aggregation**: Single request → multiple API calls → merged response
- **WebSocket**: Client message → process + log + broadcast → responses

## Install

```bash
npm install ostinato
```

## The Pattern

The key is **non-blocking branches** 🎯. Wrap async operations in IIFEs so handlers return immediately:

```typescript
ostinato.addHandler((item, pool, acc) => {
  // ✅ Creates branch, returns immediately
  const branch = pool.branch();
  void (async () => {
    // 🔄 Runs in background, doesn't block
    for await (const result of asyncOperation(item)) {
      branch.emit(result);
    }
    branch.close();
  })();

  return acc; // Handler exits, async work continues
});
```

Now multiple async operations run concurrently while output stays ordered.

## Examples

### 🎨 Basic Transform
```typescript
const ostinato = new Ostinato();

ostinato.addHandler((token, pool, acc) => {
  pool.emit(token.toUpperCase());
  return { count: acc.count + 1 };
}, { count: 0 });

ostinato.feed(inputStream());

for await (const out of ostinato.consume()) {
  console.log(out); // HELLO WORLD
}
```

### 🗣️ AI: Multi-Character Dialog
```typescript
const ostinato = new Ostinato();

ostinato.addHandler((token, pool) => {
  pool.emit(`${token.speaker}: ${token.text}\n`, 0);

  // Each character gets their own voice (Cartesia/ElevenLabs)
  const threadId = token.speaker === 'alice' ? 1 : 2;
  const branch = pool.branch(threadId);

  void (async () => {
    for await (const audio of tts(token.text, token.speaker)) {
      branch.emit(audio);
    }
    branch.close();
  })();

  return {};
});
```

### 📊 Data: Stream Processing Pipeline
```typescript
const ostinato = new Ostinato();

ostinato.addHandler((record, pool) => {
  pool.emit(record, 0); // Thread 0: raw data

  // Thread 1: enriched data
  const branch = pool.branch(1);
  void (async () => {
    const enriched = await enrich(record);
    const validated = await validate(enriched);
    branch.emit(validated);
    branch.close();
  })();

  return {};
});

// Consume: raw record → enriched record → raw record → ...
```

### 🌐 API: Multi-Source Aggregation
```typescript
const ostinato = new Ostinato();

ostinato.addHandler((query, pool) => {
  // Fan out to multiple APIs concurrently
  [api1, api2, api3].forEach((api, i) => {
    const branch = pool.branch(i);
    void (async () => {
      const result = await api.search(query);
      branch.emit({ source: api.name, data: result });
      branch.close();
    })();
  });

  return {};
});

// Get results as they arrive, in thread order
```

### 🚀 Production: WebSocket Server
```typescript
wss.on('connection', (ws) => {
  const ostinato = new Ostinato();

  ostinato.addHandler((char, pool, acc) => {
    pool.emit(encode('text', char), 0);

    if (char === '.') {
      const branch = pool.branch(1);
      void (async () => {
        for await (const audio of ttsWS.stream(acc.buf)) {
          branch.emit(encode('audio', audio));
        }
        branch.close();
      })();
      return { buf: '' };
    }
    return { buf: acc.buf + char };
  }, { buf: '' });

  ostinato.feed(openaiStream());

  (async () => {
    for await (const packet of ostinato.consume()) {
      ws.send(packet);
    }
  })();
});
```

### 📁 More Examples

Check out [`/examples`](./examples) for complete working examples:
- [01-basic-streaming.ts](./examples/01-basic-streaming.ts) - Transform and track state
- [02-fan-out.ts](./examples/02-fan-out.ts) - Multiple concurrent handlers
- [03-llm-to-tts.ts](./examples/03-llm-to-tts.ts) - Core non-blocking pattern
- [04-multi-voice-tts.ts](./examples/04-multi-voice-tts.ts) - Multi-character dialog
- [05-real-world-openai-tts.ts](./examples/05-real-world-openai-tts.ts) - Production WebSocket setup

## How It Works

### 🧵 Threads
Separate streams for different data types. Consumed in round-robin order.
```typescript
pool.emit(text, 0);    // Thread 0: immediate data
pool.emit(audio, 1);   // Thread 1: async results
pool.emit(meta, 2);    // Thread 2: metadata
```

### 🌳 Branches
Nested async operations within threads. Consumed depth-first.
```typescript
const branch = pool.branch();  // Create child stream
branch.emit(data);             // Emit to branch
branch.close();                // Mark complete
```

**Visual:**
```
Thread 0: [A] → [B] → [C]
             ↓
         Branch: [B1] → [B2]
```
Output: `A → B → B1 → B2 → C`

### 💾 Accumulators
State that persists across handler calls.
```typescript
ostinato.addHandler((token, pool, acc) => {
  return { ...acc, buffer: acc.buffer + token };
}, { buffer: '' });
```

### 🎣 Lifecycle Hooks
Run after stream completes.
```typescript
ostinato.after((acc, pool) => {
  pool.emit(`✅ Processed ${acc.count} items`);
  return acc;
});
```

## API

### 🎭 `new Ostinato<Input, Output, Accumulator>()`
Create a new orchestrator.

### ⚡️ `.addHandler(fn, initialAcc?)`
Add a handler function. Called for each input item.

### 🍽️ `.feed(asyncGenerator)`
Provide the input stream.

### 🎬 `.consume()`
Get the output stream. Returns `AsyncGenerator<Output>`.

### 🎣 `.after(fn)`
Add a hook to run after stream completes.

---

## Architecture

```
                    🎯 Ostinato
                        │
        Input Stream ───┤
                        │
            ┌───────────┼───────────┐
            │           │           │
         Handler 1   Handler 2   Handler 3
            │           │           │
    ┌───────┴──────┐    │    ┌──────┴────────┐
    │              │    │    │               │
Thread 0      Thread 1  │  Thread 2      Thread 3
    │              │    │    │               │
    ├─Branch A     │    │    └─Branch C      │
    └─Branch B     │    │       └─Branch D   │
                   │    │                    │
                   └────┴────────────────────┘
                            │
                    Output Stream ✨
          (ordered, concurrent, predictable)
```

## Use Cases

### 🤖 AI & LLM
- Stream OpenAI tokens to multiple TTS providers
- Multi-voice dialog generation
- Real-time translation pipelines
- Concurrent model inference

### 📊 Data Processing
- ETL pipelines with parallel transformations
- Stream enrichment from multiple sources
- Real-time analytics aggregation
- Event processing with side effects

### 🌐 API & Network
- Multi-API request aggregation
- WebSocket fan-out/fan-in
- Rate-limited concurrent requests
- Response streaming with transformations

### 🔄 General Stream Processing
- Any scenario requiring ordered concurrent async operations
- Fan-out patterns with guaranteed ordering
- Complex async workflows
- Backpressure handling

---

## Dev

```bash
npm install
npm run build
npm test
```

## License

MIT

---

<div align="center">
  <sub>Built for the AI/LLM era. Made with ⚡️ by developers, for developers.</sub>
</div>
