/**
 * Images: the source table, and the primitives an image draws.
 *
 * The display list carries raw bytes plus the format they are already in, so a
 * backend never owns a codec. This module therefore decodes only far enough to
 * fill `pixelWidth`/`pixelHeight` and identify PNG, JPEG, BMP or SVG.
 * It transcodes nothing: WMF, EMF, TIFF and GIF are reported through
 * `unsupported` and paint nothing, because a silently missing picture is worse
 * than a named one.
 */
import type { ImageBlock, ImageFragment } from "../../layout-engine/types.js";
import type { DisplayImageRef, DisplayImageSource, DisplayPrimitive, DisplayRect, DisplaySvgSource, DisplayUnsupportedItem } from "../types.js";
import type { BuildContext } from "./buildContext.js";
export type TiffReaderResult = {
    readonly format: "png";
    readonly bytes: Uint8Array;
    readonly pixelWidth: number;
    readonly pixelHeight: number;
} | {
    readonly reason: string;
};
/**
 * Converts supported TIFF bytes into PNG bytes for a backend without a browser
 * TIFF decoder. Returns a reason string when the TIFF is outside the supported
 * subset or malformed.
 */
export type TiffReader = (bytes: Uint8Array) => TiffReaderResult;
/** Turns an interned SVG into drawing instructions, for a backend that asks. */
export type SvgReader = (svg: string) => NonNullable<DisplaySvgSource["vector"]>;
/**
 * Sources interned in first-use order, so two builds of one layout produce the
 * same `DisplayImageRef` for the same picture.
 */
export declare class ImageTable {
    private readonly sources;
    private readonly refBySrc;
    private readonly failureBySrc;
    private readonly formatFailureSrcs;
    private readonly readSvg;
    private readonly readTiff;
    constructor(readSvg?: SvgReader, readTiff?: TiffReader);
    /** `undefined` means "do not paint"; the reason is available via {@link failureFor}. */
    intern(src: string): DisplayImageRef | undefined;
    failureFor(src: string): string | undefined;
    isFormatFailure(src: string): boolean;
    /** The entry `src` was interned as; `undefined` if it was not, or could not be. */
    internedAs(src: string): DisplayImageRef | undefined;
    snapshot(): readonly DisplayImageSource[];
}
type ImageVisualSource = Pick<ImageBlock, "src" | "preview" | "opacity" | "brightness" | "contrast" | "cropTop" | "cropRight" | "cropBottom" | "cropLeft" | "borderWidth" | "borderColor" | "borderStyle" | "transform">;
export type PaintImageOptions = {
    readonly source: ImageVisualSource;
    readonly rect: DisplayRect;
    readonly context: BuildContext;
    /** Names the construct in an `unsupported` entry, e.g. `"anchored image"`. */
    readonly label: string;
    /** The placed picture a report about it names. */
    readonly item: DisplayUnsupportedItem;
};
/**
 * The primitives one picture draws: the bitmap or the drawn preview (rotated
 * and/or washed as the source asks) followed by its border. Empty when the
 * bytes are unusable, with the reason already reported.
 */
export declare const paintImage: ({ source, rect, context, label, item, }: PaintImageOptions) => readonly DisplayPrimitive[];
/** An anchored or block image fragment placed by the layout engine. */
export declare const paintImageFragment: (fragment: ImageFragment, block: ImageBlock, context: BuildContext) => readonly DisplayPrimitive[];
export {};
