# Ostinato Examples

Simplified examples showing Ostinato's core pattern: **non-blocking concurrent branches**.

## The Magic: Non-Blocking IIFEs

The key pattern that makes Ostinato powerful is using IIFEs to emit to branches in the background:

```typescript
// ❌ WRONG: Blocks handler until TTS completes
const branch = pool.branch();
for await (const audio of ttsStream(text)) {
  branch.emit(audio);
}
branch.close();

// ✅ CORRECT: Handler returns immediately, TTS runs concurrently
const branch = pool.branch();
void (async () => {
  for await (const audio of ttsStream(text)) {
    branch.emit(audio);
  }
  branch.close();
})();
```

This allows multiple TTS streams to run concurrently while maintaining proper output ordering.

## Running Examples

```bash
npm install && npm run build
npx tsx examples/03-llm-to-tts.ts
```

## Examples Overview

### 1. Basic Streaming (`01-basic-streaming.ts`)
Transform tokens and track state with accumulators.

### 2. Fan-Out (`02-fan-out.ts`)
Multiple handlers process the same stream concurrently.

### 3. LLM to TTS (`03-llm-to-tts.ts`)
**Key Example:** Shows non-blocking branch pattern for TTS.
- Handler returns immediately
- TTS runs in background via IIFE
- Branches consumed in creation order

### 4. Multi-Character Dialog (`04-multi-voice-tts.ts`)
Multiple characters speaking with different voices concurrently.
- Each speaker gets their own thread
- Demonstrates proper dialog flow with concurrent TTS

### 5. Real-World OpenAI + TTS (`05-real-world-openai-tts.ts`)
Production pattern with packet encoding for WebSocket clients.
- Thread 0: Text packets
- Thread 1: Audio packets
- Ready to send to clients

## Key Patterns

### 1. Non-Blocking Branches (The Core Pattern)
```typescript
ostinato.addHandler((token, pool, acc) => {
  const branch = pool.branch();
  void (async () => {
    for await (const audio of tts(token)) {
      branch.emit(audio);
    }
    branch.close();
  })();
  return acc; // Returns immediately!
});
```

### 2. Multi-Threading
```typescript
pool.emit(text, 0);    // Thread 0
pool.emit(audio, 1);   // Thread 1
```

### 3. State Tracking
```typescript
ostinato.addHandler(
  (token, pool, acc) => ({ ...acc, count: acc.count + 1 }),
  { count: 0 }
);
```

## Use Cases

- **LLM + TTS**: Stream OpenAI tokens to Cartesia/ElevenLabs concurrently
- **Multi-Character Dialog**: Different voices for each speaker
- **WebSocket Broadcasting**: Text + audio packets to clients
- **Stream Analytics**: Process and analyze streaming data

## Best Practices

1. **Always use IIFEs for async operations in handlers**
2. **Close branches** when done to prevent memory leaks
3. **Use separate threads** for different data types (text, audio, metadata)
4. **Buffer at sentence boundaries** for natural TTS phrasing
