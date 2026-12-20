import type { Node as PMNode } from "prosemirror-model";
/**
 * A proofing mark, permission bound or custom XML range bound kept between
 * runs: a position, like a bookmark, and no text a comment's range covers.
 * The engine's rule (`isPreservedAnnotationMarker`), so a comment over only
 * such marks and deleted words retires in the editor as it does there.
 */
export declare const isAnnotationMarkerNode: (node: PMNode) => boolean;
