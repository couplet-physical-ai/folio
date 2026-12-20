/**
 * Draw an uncompressed device-independent bitmap (DIB) from an EMF or WMF
 * record as an SVG image.
 *
 * The pixels are wrapped in a BMP file, which browsers decode. Only the plain
 * copy of a whole bitmap is supported; a crop, a raster operation that combines
 * pixels, a mirrored destination or a compressed DIB fails closed.
 */
import { type MetafilePoint } from "./metafileSvgShared.js";
/** Bitmap bytes drawn for one metafile, before base64 encoding. */
export declare const MAX_METAFILE_BITMAP_BYTES: number;
type MetafileRectangle = {
    x: number;
    y: number;
    width: number;
    height: number;
};
type RenderMetafileBitmapOptions = {
    /** Bitmap header and colour table. */
    info: Uint8Array;
    /** Pixel rows; trailing record padding is allowed. */
    pixels: Uint8Array;
    colorUsage: number;
    rasterOperation: number;
    source: MetafileRectangle;
    /** Mapped corners of the destination. */
    topLeft: MetafilePoint;
    bottomRight: MetafilePoint;
    maxBytes: number;
};
type RenderedMetafileBitmap = {
    element: string;
    byteLength: number;
};
/** Byte length of the bitmap header plus colour table, or `undefined`. */
export declare const metafileBitmapInfoBytes: (record: Uint8Array) => number | undefined;
export declare const renderMetafileBitmap: ({ info, pixels, colorUsage, rasterOperation, source, topLeft, bottomRight, maxBytes, }: RenderMetafileBitmapOptions) => RenderedMetafileBitmap | null;
export {};
