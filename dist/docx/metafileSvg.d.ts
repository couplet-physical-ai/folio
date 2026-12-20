/**
 * Render a deliberately small, browser-safe EMF subset to generated SVG.
 *
 * This covers logos built from filled and solid-stroked paths, clip paths,
 * rectangle clip regions and uncompressed bitmaps. Records that cannot change
 * that output are skipped. Every other record fails closed:
 * a partial metafile is more misleading than the existing placeholder.
 * Original EMF bytes remain the source of truth for DOCX round-trip.
 */
/** Convert the supported EMF subset to inert generated SVG. */
export declare function renderEmfSvg(data: ArrayBuffer | Uint8Array): string | null;
