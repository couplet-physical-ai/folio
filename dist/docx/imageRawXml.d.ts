import type { DrawingContent, DrawingRawXmlMode, Image } from "../types/document.js";
/** An unclassified drawing is an ordinary editable projection; a classified one is not. */
export declare const allowsDirectDrawingEdit: (mode: DrawingRawXmlMode | undefined) => boolean;
/** Narrow an unvalidated value (a ProseMirror attr) to a raw-XML mode. */
export declare const isDrawingRawXmlMode: (value: unknown) => value is DrawingRawXmlMode;
/**
 * Stands in for a preview's fingerprint once the editor has changed the image
 * it renders. `canonicalJson` always produces an object literal, so this can
 * never collide with a real fingerprint and the drawing can never replay.
 */
export declare const EDITED_PREVIEW_FINGERPRINT = "editedPreview";
/** Fingerprints modeled image fields which make raw DrawingML stale when edited. */
export declare const imageRawXmlFingerprint: (image: Image) => string;
/**
 * Whether the serializer writes the captured raw XML back.
 *
 * For an unclassified drawing the capture is a cache of the model, so it
 * replays only while the two agree. For a classified one the capture *is* the
 * drawing: a preserve-only drawing has a placeholder image, and a preview-only
 * group has a raster render of shapes the model cannot hold. Regenerating
 * either writes something the source never contained — for the group, at best
 * the one child picture the rasterizer saw first under that child's
 * relationship, in place of the whole group. So a classified capture is always
 * written back; a stale fingerprint means the edit that made it stale is lost,
 * which {@link classifyDrawingSafety} reports as `opaque`, and never that
 * folio may build a replacement.
 */
export declare const canReplayEditableImageRawXml: (drawing: DrawingContent) => boolean;
/**
 * What a drawing costs the document when Folio writes it back.
 *
 * `native` and `replayable` both survive a save intact, so neither restricts
 * editing; only `opaque` loses content.
 */
export declare const DRAWING_SAFETY_CLASSES: {
    /** No raw XML: Folio owns the whole drawing and regenerates it from the model. */
    readonly NATIVE: "native";
    /** Raw XML the serializer replays verbatim, so every unmodeled attribute survives. */
    readonly REPLAYABLE: "replayable";
    /** Raw XML the serializer can neither replay nor regenerate without losing the media. */
    readonly OPAQUE: "opaque";
};
export type DrawingSafetyClass = (typeof DRAWING_SAFETY_CLASSES)[keyof typeof DRAWING_SAFETY_CLASSES];
/**
 * Classify a drawing by what the run serializer will do with it.
 *
 * Shares {@link canReplayEditableImageRawXml} with the serializer so a
 * compatibility probe and a save can never disagree about the same drawing.
 */
export declare const classifyDrawingSafety: (drawing: DrawingContent) => DrawingSafetyClass;
