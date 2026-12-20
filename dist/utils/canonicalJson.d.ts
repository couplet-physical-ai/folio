/**
 * JSON with object keys in a fixed order, for comparing two values that were
 * built by different code paths.
 *
 * `JSON.stringify` writes keys in insertion order, so two objects holding the
 * same properties compare unequal whenever one was assembled in a different
 * sequence — which is what happens whenever a parsed record is compared with a
 * rebuilt one. `undefined` members are omitted, so an absent property and one
 * explicitly set to `undefined` read alike.
 */
export declare const canonicalJson: (value: unknown) => string;
