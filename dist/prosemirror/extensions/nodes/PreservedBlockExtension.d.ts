/**
 * A zero-width block for markup folio keeps opaquely between two blocks.
 *
 * The block-level twin of the `preservedXml` inline atom. A `w:permStart`
 * between two paragraphs, an `m:oMathPara`, a `w:altChunk`, a comment or move
 * range that opens between blocks: the editor has no model for any of it and
 * does not need one, because it only has to not lose it. So the node renders
 * nothing, takes no selection and holds no text.
 *
 * **Position is structure, not an attribute.** The node sits between the same
 * two blocks it sat between in the source, and ProseMirror's own mapping keeps
 * it there: inserting, splitting or deleting a neighbour moves the markup the
 * way a reader would expect, and nothing has to keep an index honest. The
 * alternative — an index into the container recorded on the node — drifts the
 * first time anything around it changes, and a drifting index is how markup
 * ends up in the wrong place rather than merely lost.
 *
 * Deleting a *neighbour* therefore leaves the markup attached to whatever now
 * follows it; only a selection that covers the node itself removes it, which
 * is the same rule the editor applies to every other block.
 *
 * The integrity plugin removes a node that can never write markup back: bad
 * attributes, or an empty payload left by a paste through the DOM. Keeping one
 * would leave a zero-width block in the document that serializes to nothing.
 */
import type { NodeExtension } from "../types.js";
/** The node name, for callers asking what a container holds. */
export declare const PRESERVED_BLOCK_NODE_NAME = "preservedBlock";
export declare const PreservedBlockExtension: (options?: Partial<Record<string, unknown>> | undefined) => NodeExtension;
