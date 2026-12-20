/**
 * Removing a paragraph mark: the one join both a resolved revision and a
 * retracted one perform.
 *
 * A paragraph's mark ends it, and in OOXML its properties live on that mark.
 * With the mark gone, the paragraph runs on into the next one and ends with
 * the NEXT paragraph's mark, so the paragraph left is the next one: its
 * identity, its paragraph properties (style, numbering, the mark's own run
 * properties), its mark's revision and its section endpoint all survive, and
 * the removed mark takes its paragraph's properties and section endpoint with
 * it. This holds whether the first paragraph still has words or not.
 *
 * The first paragraph's runs keep their direct formatting; what its style
 * lent them is re-read in the next paragraph's style.
 */
import type { Node as PMNode } from "prosemirror-model";
import { type RunStyleResolver } from "./runStyleFormatting.js";
/** The two paragraphs a join runs together, and what stands between them. */
type JoinSides = {
    /** The paragraph whose mark goes. */
    paragraph: PMNode;
    /** The paragraph after it, whose mark stays. */
    next: PMNode;
    /** Inline size placed between the two paragraphs' content (bookmarks). */
    between: number;
    styleResolver: RunStyleResolver | null;
};
/** The attributes a join decides, for a check that the schema adds none undecided. */
export declare const JOINED_PARAGRAPH_ATTR_NAMES: readonly string[];
type JoinedParagraphAttrsOptions = Omit<JoinSides, "between"> & {
    between?: number;
};
/**
 * The attrs of the paragraph a join leaves, each by its rule in
 * `JOINED_PARAGRAPH_ATTRS`. `between` is the inline size the join places
 * between the two paragraphs' content.
 */
export declare const joinedParagraphAttrs: ({ paragraph, next, between, styleResolver, }: JoinedParagraphAttrsOptions) => PMNode["attrs"];
export {};
