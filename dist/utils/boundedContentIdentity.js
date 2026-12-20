// src/utils/boundedContentIdentity.ts
import { panic } from "better-result";
var nextIdentity = 0;

class BoundedContentIdentityCache {
  #limits;
  #identities = new Map;
  #bytes = 0;
  constructor(limits) {
    if (!Number.isSafeInteger(limits.maxBytes) || limits.maxBytes <= 0 || !Number.isSafeInteger(limits.maxEntries) || limits.maxEntries <= 0) {
      panic("Content identity cache limits must be positive safe integers.");
    }
    this.#limits = { ...limits };
  }
  intern(content) {
    const existing = this.#identities.get(content);
    if (existing !== undefined) {
      this.#identities.delete(content);
      this.#identities.set(content, existing);
      return existing;
    }
    if (nextIdentity === Number.MAX_SAFE_INTEGER) {
      panic("Content identity space exhausted.");
    }
    nextIdentity += 1;
    const identity = `c${nextIdentity.toString(36)}`;
    const bytes = (content.length + identity.length) * 2;
    if (bytes > this.#limits.maxBytes)
      return identity;
    while (this.#identities.size >= this.#limits.maxEntries || this.#bytes + bytes > this.#limits.maxBytes) {
      const oldest = this.#identities.entries().next().value;
      if (oldest === undefined) {
        panic("Content identity cache accounting must match retained entries.");
      }
      const [oldContent, oldIdentity] = oldest;
      this.#identities.delete(oldContent);
      this.#bytes -= (oldContent.length + oldIdentity.length) * 2;
    }
    this.#identities.set(content, identity);
    this.#bytes += bytes;
    return identity;
  }
}
var identities = new BoundedContentIdentityCache({
  maxBytes: 1024 * 1024,
  maxEntries: 128
});
var boundedContentIdentity = (content) => identities.intern(content);
export {
  BoundedContentIdentityCache,
  boundedContentIdentity
};
