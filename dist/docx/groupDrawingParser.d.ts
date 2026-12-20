import type { Image, MediaFile, RelationshipMap } from "../types/document.js";
import type { GroupTextBoxFrame } from "./drawingGroupChildren.js";
import type { PreviewLedger } from "./previewBudget.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * The text boxes a group preview does not draw, which the paragraph parser
 * lifts out as text boxes of their own. Undefined for any other image.
 */
export declare const groupPreviewTextBoxes: (image: Image) => readonly GroupTextBoxFrame[] | undefined;
/**
 * Whether a `w:drawing` carries a group or a drawing canvas. A group this
 * module declines to rasterize has no editable projection either — the shape
 * model holds one shape, not a group — so the caller must preserve it raw.
 */
export declare const isGroupDrawing: (drawing: XmlElement) => boolean;
/** Parse a drawing's group or canvas into a safe SVG-backed image preview. */
export declare const parseGroupDrawing: (drawing: XmlElement, previews: PreviewLedger, rels?: RelationshipMap, media?: Map<string, MediaFile>) => Image | null;
