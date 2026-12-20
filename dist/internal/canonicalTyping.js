// src/internal/canonicalTyping.ts
var published = new WeakMap;
var recordCanonicalTyping = (batch, transaction, input) => {
  published.set(batch, input);
  published.set(transaction, input);
};
var canonicalTypingOf = (owner) => published.get(owner);
export {
  canonicalTypingOf,
  recordCanonicalTyping
};
