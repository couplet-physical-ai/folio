/**
 * The four transparent inline wrappers, read from the element that spells one.
 *
 * `w:bdo`, `w:dir`, `w:smartTag` and the run-level `w:customXml` are declared
 * by `EG_PContent`, so every container that holds inline content holds them:
 * a paragraph, a revision, an inline content control, a link and a simple
 * field. What the wrapper adds — a layout control, or a name, a URI and a
 * properties bag — is decided by the element alone, so it is read here once.
 *
 * What the wrapper *holds* is the container's own question, because the
 * declared children of a `w:bdo` are the declared children of whatever the
 * `w:bdo` sits in. So the caller walks the content with its own handler map
 * and hands the result in; this module never recurses.
 */
import type { InlineWrapper, ParagraphContent } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/** The elements that spell a transparent inline wrapper. */
export declare const INLINE_WRAPPER_ELEMENTS: readonly ["bdo", "dir", "smartTag", "customXml"];
/** One of them, as the child dispatcher names it. */
export type InlineWrapperElement = (typeof INLINE_WRAPPER_ELEMENTS)[number];
/** The wrapper `element` spells, around content the caller has already read. */
export declare const inlineWrapperOf: (element: InlineWrapperElement, node: XmlElement, content: ParagraphContent[]) => InlineWrapper;
