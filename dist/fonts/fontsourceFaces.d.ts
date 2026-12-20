import { cssString } from "../utils/cssString.js";
import { type BundledFamily, FONTSOURCE_PACKAGES } from "./bundledFonts.js";
import type { HeadlessFontRequest, HeadlessFontSource } from "./headlessMeasure.js";
/**
 * Where the face files come from: `null` when the family or file is absent.
 * Each family is a directory laid out like its `@fontsource` package;
 * `@stll/folio-fonts/node` reads the copies that package ships.
 */
export type FontsourceFiles = {
    /** Bytes of `<relativePath>` in the family directory `<packageName>`. */
    readonly read: (packageName: string, relativePath: string) => Uint8Array | null;
};
/** Each bundled family and the `@fontsource` package that ships it. */
export { FONTSOURCE_PACKAGES };
type ResolvedBundledFamily = {
    readonly bundledFamily: BundledFamily;
    readonly classification: "exact" | "mapped" | "fallback";
};
export { cssString };
export type FontsourceFontFaceCssOptions = {
    /**
     * Families to declare beyond the names the faces answer to directly. Pass a
     * display list's own `fonts` families: a face reached through the fallback
     * chain has no rule of its own, and the page names it by its authored name.
     * Only these families carry the fallback faces' rules.
     */
    readonly families?: readonly string[];
};
export type FontsourcePreflightResult = ResolvedBundledFamily | {
    readonly classification: "missing";
    readonly bundledFamily: null;
};
export type FontsourceFaces = {
    /** Binaries for the headless measurer and the PDF writer. */
    readonly source: HeadlessFontSource;
    /**
     * Resolve a requested face variant and report the actual bundled family and
     * match classification, sharing the resolution and face cache with `source.load`.
     */
    readonly preflight: (request: HeadlessFontRequest) => FontsourcePreflightResult;
    /**
     * `@font-face` rules with the `.woff` bytes inlined as `data:` URLs, one
     * rule per served subset of each face and, for the requested families, one
     * per fallback, so a browser paints each code point from the binary that
     * was measured.
     */
    readonly fontFaceCss: (options?: FontsourceFontFaceCssOptions) => string;
};
/** The `@fontsource` faces, read through `files` and cached per face. */
export declare const createFontsourceFaces: (files: FontsourceFiles) => FontsourceFaces;
