/**
 * A text box and the paragraph it is drawn in.
 *
 * In DOCX a text box is run content: a `w:drawing` in a run of its paragraph.
 * The editor lifts it out into a `textBox` block after that paragraph and
 * leaves a zero-width `textBoxAnchor` where the run was; the save puts the box
 * back at its anchor, wherever the block has ended up. So the anchor, not the
 * block's position, says which paragraph owns the box, and two rules follow:
 *
 * - The box follows its anchor. A paragraph deleted, or its anchor deleted,
 *   takes the box with it: a drawing is content of the paragraph it is in.
 *   Left behind, the block was saved into whatever paragraph came before it.
 * - The box sits right after its paragraph. The reader lists the box's
 *   paragraphs where the block is, and a reopened package puts the block
 *   right after the paragraph holding its anchor, so a block written between
 *   the two is read in a different order once saved.
 *
 * Only a box placed `inlineWithPrevious` has an anchor: a `standalone` one
 * stands in for a paragraph that held nothing else.
 */
import { Fragment, type Node as PMNode, type ResolvedPos } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
import type { Transform } from "prosemirror-transform";
/** The id a text box anchor names, or `undefined` for anything else. */
export declare const textBoxAnchorIdOf: (node: PMNode) => string | undefined;
/** The anchor ids of the text boxes drawn in `node`. */
export declare const textBoxAnchorIdsIn: (node: PMNode) => Set<string>;
/** The anchor id of a text box block drawn in a paragraph, or `undefined`. */
export declare const anchoredTextBoxId: (node: PMNode) => string | undefined;
/**
 * `position`, or, where it falls between the picture of a group drawing and
 * the anchors of its text boxes, the place after the last of them.
 */
export declare const outsideGroupDrawing: (doc: PMNode, position: number) => number;
/**
 * The range an edit of `from` to `to` takes: an edge falling between a group
 * drawing's picture and the anchors of its text boxes moves past the anchors.
 * A range starting there does not hold the picture and leaves the drawing
 * whole; one ending there holds it and takes the anchors along.
 */
export declare const rangeAcrossGroupDrawings: (doc: PMNode, { from, to }: {
    from: number;
    to: number;
}) => {
    from: number;
    to: number;
};
/**
 * The range a deletion toward the start takes over `from` to `to`, as a
 * Backspace does: a start falling among a group drawing's text box anchors
 * moves back to its picture, which shows them, and an end falling there
 * moves past them.
 */
export declare const backwardRangeAcrossGroupDrawings: (doc: PMNode, { from, to }: {
    from: number;
    to: number;
}) => {
    from: number;
    to: number;
};
/**
 * The anchor ids in `content` that follow the picture of a group drawing the
 * parser lifted text boxes out of, past nothing but other anchors. A picture
 * pasted without its group's markup lifts none.
 */
export declare const groupDrawingAnchorIdsIn: (content: Fragment) => Set<string>;
/**
 * Whether the editor holds `node` beside a container's blocks while the file
 * holds no block there: a range boundary, or a text box drawn in the
 * paragraph before it. A walk from one block to its neighbour passes these.
 */
export declare const standsBesideBlocks: (node: PMNode) => boolean;
/**
 * Where the paragraph at `position` ends together with the text boxes drawn
 * in it that follow it: the place for a block inserted after the paragraph.
 */
export declare const endOfParagraphWithItsTextBoxes: (doc: PMNode, position: number) => number;
/**
 * The block right before `$at` in its container: before text boxes, the
 * paragraph they are drawn in, right after which they sit.
 */
export declare const blockWithItsTextBoxesBefore: ($at: ResolvedPos) => {
    node: PMNode;
    position: number;
} | null;
/** Anchor ids `before` holds and `after` does not. */
export declare const droppedTextBoxAnchorIds: (before: PMNode, after: PMNode) => Set<string>;
/**
 * Delete the text box blocks whose anchors are in `anchorIds`. Returns whether
 * any went.
 */
export declare const deleteTextBoxesAnchoredAt: (tr: Transaction, anchorIds: ReadonlySet<string>) => boolean;
/**
 * Put every text box drawn in the paragraph at `position` right after it,
 * keeping the boxes' order. For a paragraph just split: the boxes follow the
 * second half, and those anchored in the first half move up to it.
 */
export declare const gatherTextBoxesAfterParagraph: (tr: Transaction, position: number) => void;
/** The anchor ids of the text boxes drawn between `from` and `to`. */
export declare const textBoxAnchorIdsBetween: (doc: PMNode, from: number, to: number) => Set<string>;
/**
 * Before the paragraph at `position` joins the one after it: move the text
 * boxes drawn in it, which stand between the two, past that paragraph, where
 * they follow the joined one. Returns whether any moved.
 */
export declare const moveTextBoxesPastNextParagraph: (tr: Transform, position: number) => boolean;
