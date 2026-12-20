/**
 * Character Style Mark Extension (w:rStyle)
 *
 * Carries a run's character style reference through ProseMirror so semantic
 * styles (e.g. a house "DefinedTerm" style) survive the load → edit → save
 * round-trip. The style's resolved formatting is flattened into the regular
 * marks at load for rendering; this mark preserves only the reference. Style
 * formatting resolves through the document's shared style engine so it does
 * not become stale when a run moves between paragraph contexts.
 *
 * The mark renders as an unstyled span with a `data-character-style`
 * attribute. parseDOM restores the styleId (so copy/paste inside the editor
 * keeps the reference).
 */
import type { MarkExtension } from "../types.js";
export declare const CharacterStyleExtension: (options?: Partial<Record<string, unknown>> | undefined) => MarkExtension;
