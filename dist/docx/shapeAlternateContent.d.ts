import type { Shape, ShapeAlternateContent, ShapeContent } from "../types/content.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * Capture the `mc:AlternateContent` a shape was read from, when the shape's
 * drawing is the sole child of the branch it came from.
 */
export declare const captureShapeAlternateContent: ({ shape, alternateContent, branch, drawing, }: {
    shape: Shape;
    alternateContent: XmlElement;
    branch: XmlElement;
    drawing: XmlElement;
}) => ShapeAlternateContent | undefined;
/** Re-fingerprint a capture for a shape rebuilt from an unedited projection. */
export declare const refingerprintShapeAlternateContent: (shape: Shape, verbatimXml: string) => ShapeAlternateContent;
/**
 * The captured `mc:AlternateContent` to write in place of the shape's drawing,
 * or undefined when the shape must be regenerated.
 *
 * Replay requires the modeled shape to match the capture. Structural edits
 * regenerate a bare drawing rather than replaying stale geometry.
 */
export declare const replayableShapeAlternateContent: (content: ShapeContent) => string | undefined;
/** Synchronize only a text-only edit, after the caller needs regenerated drawing markup. */
export declare const synchronizedTextShapeAlternateContent: (content: ShapeContent, regeneratedDrawingXml: string) => string | undefined;
