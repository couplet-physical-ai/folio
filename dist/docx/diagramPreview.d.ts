import type { Image, MediaFile, RelationshipMap } from "../types/document.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * How many `dsp:sp` a preview describes at most.
 *
 * The bound is on the description rather than on any picture built from it:
 * the shapes are what a backend draws, and a drawing with ten thousand of them
 * is a drawing folio summarises rather than reproduces.
 */
export declare const MAX_PREVIEW_SHAPES = 128;
/** Maximum polygon and polyline points held by one preview descriptor. */
export declare const MAX_PREVIEW_POINTS = 512;
/**
 * Describe a diagram drawing, without drawing it.
 *
 * Deliberately simple and bounded; it is never an editable diagram projection.
 */
export declare const parseDiagramPreview: (drawing: XmlElement, rels: RelationshipMap | undefined, media: Map<string, MediaFile> | undefined) => Image | null;
