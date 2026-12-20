/**
 * The authored DrawingML transform a drawing node carries.
 *
 * A drawing's `a:xfrm` states a rotation and two flips, and each of them is
 * either absent or a value the author wrote. The editor used to carry all
 * three inside one CSS string (`rotate(90deg) scaleX(-1)`), which can express
 * neither an authored `rot="0"` nor an authored `flipH="0"`: both spell the
 * identity, and the identity is what an absent transform already means. Saving
 * the document then wrote the attribute away.
 *
 * So the node carries the three values as attrs, absent as `null`, and the CSS
 * string stays a projection of them for rendering. {@link authoredTransformAttrs}
 * produces both at once so the two cannot drift apart.
 */
import type { ImageTransform } from "../types/document.js";
/** The transform attrs a drawing node (`image`, `shape`, `textBox`) carries. */
type AuthoredTransformAttrs = {
    docxFlipH: boolean | null;
    docxFlipV: boolean | null;
    docxRotation: number | null;
    /** The rendered CSS, derived from the three above. */
    transform: string | undefined;
};
/** What a drawing node's attrs say, as they arrive from a persisted document. */
type ReadableTransformAttrs = {
    docxFlipH?: boolean | null;
    docxFlipV?: boolean | null;
    docxRotation?: number | null;
    transform?: string;
};
/** Project a model transform onto a drawing node's attrs. */
export declare const authoredTransformAttrs: (transform: ImageTransform | undefined) => AuthoredTransformAttrs;
/**
 * Read a drawing node's authored transform back.
 *
 * The attrs are the record; the CSS string answers only for a node that states
 * none of them, which is how a node persisted before they existed arrives.
 */
export declare const readAuthoredTransform: (attrs: ReadableTransformAttrs) => ImageTransform | undefined;
export {};
