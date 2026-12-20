/**
 * The one place an inline-wrapper layer is built, and the codec that carries a
 * stack through the DOM.
 *
 * Two layers describing the same wrapper have to be the same value, because
 * `fromProseDoc` groups inline leaves into runs by `JSON.stringify` over their
 * mark attrs: one wrapper spelled with its keys in two orders would split one
 * run into two. Object key order is insertion order in JavaScript, so the
 * factory fixes it and every construction site goes through the factory —
 * including the one that reads a stack back out of the DOM, where `JSON.parse`
 * preserves whatever order the markup happened to carry.
 */
import type { InlineWrapper } from "../types/document.js";
import type { InlineWrapperLayer } from "./schema/marks.js";
/** The DOM attribute that carries a serialised stack through copy and paste. */
export declare const INLINE_WRAPPER_STACK_ATTRIBUTE = "data-inline-wrapper";
/** A layer with its keys in canonical order, absent fields left absent. */
export declare const inlineWrapperLayer: (layer: InlineWrapperLayer) => InlineWrapperLayer;
/**
 * The model member a layer describes, holding `content`.
 *
 * The inverse of the `WrapperLayer` projection: `toProseDoc` takes the model
 * member apart into a layer and its content, and the save leg puts one back
 * together. Both directions live here so a wrapper kind is spelled once.
 */
export declare const inlineWrapperMember: (layer: InlineWrapperLayer, content: InlineWrapper["content"]) => InlineWrapper;
/** `layers` in canonical form, or `null` when there is no wrapper to record. */
export declare const inlineWrapperStack: (layers: readonly InlineWrapperLayer[]) => readonly InlineWrapperLayer[] | null;
export declare const serializeInlineWrapperStack: (stack: readonly InlineWrapperLayer[]) => string;
/**
 * The key two stacks share exactly when they are the same nest of wrappers.
 *
 * The save leg groups adjacent inline leaves by it, so it has to be the
 * factory's canonical spelling rather than whatever order an attrs object
 * happens to carry: two leaves inside one `w:bdo` that keyed differently would
 * be written as two `w:bdo` elements. The empty stack keys as the empty string,
 * which is what "inside no wrapper" compares as.
 */
export declare const inlineWrapperStackKey: (stack: readonly InlineWrapperLayer[]) => string;
/**
 * A stack read back from the DOM, or `null` when the markup carries none.
 *
 * Paste from outside the editor is the ordinary case: the attribute is absent,
 * so the pasted leaf carries no wrapper. Markup that states the attribute but
 * not a stack this build validates is read the same way — the text is what
 * matters, and inventing a wrapper around it would change the document.
 */
export declare const parseInlineWrapperStack: (serialized: string | null | undefined) => readonly InlineWrapperLayer[] | null;
