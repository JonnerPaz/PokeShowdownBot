import { describe, expect, it } from "vitest";

import { SlidingWindowStore } from "../../src/presentation/services/slidingWindowStore.js";

describe("SlidingWindowStore", () => {
  it("counts only events inside the sliding window and prunes expired keys", () => {
    const store = new SlidingWindowStore<number>({
      windowMs: 1_000,
      pruneInterval: 5,
    });

    expect(store.record(1, 100)).toBe(1);
    expect(store.record(1, 500)).toBe(2);
    expect(store.count(1, 900)).toBe(2);

    // At t=1200, the t=100 event has expired while t=500 remains active.
    expect(store.count(1, 1_200)).toBe(1);
    expect(store.record(1, 1_200)).toBe(2);

    // Explicit prune at t=3000 removes the empty bucket completely.
    store.prune(3_000);
    expect(store.size).toBe(0);
  });

  it("evicts the oldest key when maxKeys is reached", () => {
    const store = new SlidingWindowStore<string>({
      windowMs: 60_000,
      maxKeys: 2,
      pruneInterval: 100,
    });

    store.record("a", 10);
    store.record("b", 20);
    // Touch "a" so "b" becomes the stalest key.
    store.record("a", 30);
    store.record("c", 40);

    expect(store.size).toBe(2);
    expect(store.count("a", 50)).toBe(2);
    expect(store.count("b", 50)).toBe(0);
    expect(store.count("c", 50)).toBe(1);
  });
});
