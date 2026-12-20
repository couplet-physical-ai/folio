/**
 * A package without the markup folio adds beside tracked changes: the
 * attributes and elements in its own namespaces, their declarations, and
 * their prefixes in the `mc` attributes that list them. Everything else stays
 * as it was written, with any header or footer part only that markup named.
 *
 * folio reads that markup to undo a decision exactly as it was made, so keep
 * the package that holds it as the working copy. The result opens as a
 * package another editor wrote: its tracked changes resolve by the general
 * rules alone.
 *
 * Returns the input when it holds no such markup. Rejects with an
 * {@link XmlResourceLimitError} when a part that may hold it nests too deep
 * to read.
 */
export declare const removeReviewHistory: (buffer: ArrayBuffer) => Promise<ArrayBuffer>;
