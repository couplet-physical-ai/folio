/**
 * The text boxes of a DrawingML group (`wpg:wgp`) or drawing canvas
 * (`wpc:wpc`), read as frames folio can lay out, and written back into the
 * group's authored XML.
 *
 * A canvas states no transform: its children are placed in the drawing's own
 * EMUs, and a group on it (`wpg:wgp`) nests as `wpg:grpSp` does in a group.
 *
 * A group states a child coordinate space (`a:chOff` / `a:chExt`) that its
 * own frame (`a:off` / `a:ext`) maps onto, and every child's `a:xfrm` is in
 * that space; a nested `wpg:grpSp` repeats the mapping one level down
 * (ECMA-376 §20.1.7.5). Composing the mappings gives each `wps:wsp` a frame
 * in EMUs relative to the group's own top-left corner. Only the frame is
 * mapped: the text inside keeps its authored size and the body insets stay in
 * EMUs.
 */
import type { LiftedGroupTextBoxes } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * The first group or canvas captured drawing XML carries. Only an outermost
 * `a:graphicData` decides: a shape's text can hold drawings of its own. One
 * alternate-content branch can hold several drawings, so every one is asked.
 */
export declare const findDrawingGroup: (root: XmlElement) => XmlElement | undefined;
/** Whether an element inside a group or canvas is a group itself. */
export declare const isNestedGroup: (element: XmlElement) => boolean;
export type GroupTextBoxFrame = {
    /** Element indices from the group or canvas down to the `wps:wsp`. */
    path: number[];
    wsp: XmlElement;
    /** EMUs from the group's top-left corner. */
    x: number;
    y: number;
    width: number;
    height: number;
    /** Degrees clockwise. */
    rotation: number;
    flipH: boolean;
    flipV: boolean;
};
type Transform2D = {
    x: number;
    y: number;
    width: number;
    height: number;
    childX: number;
    childY: number;
    childWidth: number;
    childHeight: number;
    rotation: number;
    flipH: boolean;
    flipV: boolean;
};
/** A `CT_GroupTransform2D` or `CT_Transform2D`; absent children read as zero. */
export declare const readTransform: (xfrm: XmlElement | null) => Transform2D;
/**
 * Every `wps:wsp` with a text box in the group, nested groups included, with
 * its frame in EMUs from the group's top-left corner.
 *
 * A nested group that is rotated or flipped turns its children's frames into
 * something other than a rectangle in the drawing's axes, so its text boxes
 * are left out and stay with the preview.
 */
export declare const collectGroupTextBoxes: (group: XmlElement, width: number, height: number) => GroupTextBoxFrame[];
/**
 * Identity of the text the group text box `wsp` holds. A text box lifted out
 * of a group goes back only into a group holding this text at its path.
 */
export declare const groupTextBoxText: (wsp: XmlElement) => string;
/** Identity of a text box's content, compared on save to tell an edit. */
export declare const groupTextContentFingerprint: (content: unknown) => string;
export type GroupTextBoxEdit = {
    path: readonly number[];
    /** Serialized `w:txbxContent` children. */
    contentXml: string;
};
/** A copy of the text boxes a group drawing lifted, sharing nothing with them. */
export declare const copyLiftedTextBoxes: ([first, ...rest]: LiftedGroupTextBoxes) => LiftedGroupTextBoxes;
/**
 * The captured group XML with each edited text box's content replaced, or
 * undefined when an edit names no text box in it.
 *
 * The replacement is written as a placeholder element and substituted after
 * the tree is serialized, so the new content is never reparsed and the rest
 * of the capture is written exactly as it was read.
 */
export declare const replaceGroupTextBoxContent: (rawXml: string, edits: readonly GroupTextBoxEdit[]) => string | undefined;
export {};
