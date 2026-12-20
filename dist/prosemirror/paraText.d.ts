/**
 * Pure ProseMirror text-extraction helpers shared by the React and Vue
 * adapters.
 *
 * "Vanilla view" text extraction skips text inside `insertion` marks
 * (tracked-change additions that aren't accepted yet) so the agent's view
 * of the document matches what `addComment` / `proposeChange` can anchor
 * to. Tracked deletions stay included — they're still in the doc until
 * accepted.
 *
 * Paragraph range lookup by `w14:paraId` lives in
 * `./utils/findParagraphByParaId` (`findParagraphByParaId`); this file
 * carries only the text-slicing helpers.
 */
import type { Node as PMNode } from "prosemirror-model";
/** Text of a single PM node (typically a paragraph), vanilla view. */
export declare function getVanillaNodeText(node: PMNode): string;
/** Text between two doc positions, vanilla view. */
export declare function getVanillaTextBetween(doc: PMNode, from: number, to: number): string;
/**
 * Find `searchText` within a PM paragraph range and return its position.
 *
 * Returns null if:
 *   - searchText is empty
 *   - searchText is not found
 *   - searchText appears more than once (ambiguous; caller disambiguates)
 *
 * The fullText is built from PM text nodes only and matches the vanilla
 * view the agent reads via `read_document`: tracked insertions are
 * excluded (not in the doc yet), tracked deletions are included (still
 * in the doc until accepted), and comment markers are stripped.
 */
export declare function findTextInPmParagraph(doc: PMNode, paragraphFrom: number, paragraphTo: number, searchText: string): {
    from: number;
    to: number;
} | null;
