/**
 * Render a deliberately small, browser-safe WMF subset to generated SVG.
 *
 * Minified bundle cost (measured with `bun build --minify`): 11,455 bytes.
 * Records that cannot change the supported output are skipped; every other
 * record fails closed. Original WMF bytes remain authoritative.
 */
/** Convert the supported WMF subset to inert generated SVG. */
export declare function renderWmfSvg(data: ArrayBuffer | Uint8Array): string | null;
