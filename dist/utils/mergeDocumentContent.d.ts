/**
 * Merge Document Content Utility
 *
 * Composes two documents by appending one document's body content onto
 * another's, renumbering any list numbering the source carries so it can
 * never collide with numbering the target already defines.
 */
import type { Document } from "../types/document.js";
/**
 * Append `source`'s body content onto `target`'s. Both documents keep their
 * own identity — this returns a new `Document`; neither argument is mutated.
 *
 * `target` wins on everything except content and numbering: its style set,
 * theme, font table, settings, and section/page geometry are unchanged, so
 * merging markdown (or any other document) into a styled preset keeps that
 * preset's look. Only `source`'s numbering — the `w:abstractNum`/`w:num`
 * definitions its content's `numPr` references — travels with it, and every
 * `abstractNumId`/`numId` it carries moves to a fresh bounded id, preferring
 * ids above the loaded range. This is unconditional (not just on a
 * detected collision): it is simpler to reason about, and makes repeated
 * merges into the same target safe too (merging two sources that each mint
 * `numId` 1 does not collide with each other either).
 *
 * A typical caller composes `fromMarkdown` with a styled preset:
 *
 * ```ts
 * const target = createEmptyDocument({ preset: createStellaStyleDocumentPreset() });
 * const merged = mergeDocumentContent(target, fromMarkdown(markdown));
 * const bytes = await createDocx(merged);
 * ```
 */
export declare function mergeDocumentContent(target: Document, source: Document): Document;
