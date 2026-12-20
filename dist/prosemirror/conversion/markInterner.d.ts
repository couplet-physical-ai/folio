import type { Schema } from "prosemirror-model";
import type { MarkFactory } from "../extensions/marks/markUtils.js";
/**
 * Build marks that share one instance per distinct (type, attrs) value.
 *
 * A document repeats a small set of run formattings across thousands of runs,
 * so one conversion builds each distinct mark once. Marks are immutable, and
 * ProseMirror compares them by value, so sharing an instance changes nothing a
 * caller can observe except the saved allocation. Create one interner per
 * conversion; it holds every mark it built until it is dropped.
 *
 * The native JSON serialization is only a lookup key: it collapses values the
 * mark would keep apart (`-0`, `NaN`, nested `undefined`), so a hit is shared
 * only after an exact comparison, and a mismatch builds an unshared mark. A
 * mark holding `NaN` is never shared: ProseMirror does not find two of them
 * equal, and a shared instance would.
 */
export declare const createMarkInterner: (schema: Schema) => MarkFactory;
