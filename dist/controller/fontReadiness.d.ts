/**
 * Font readiness for layout.
 *
 * Framework-neutral so both adapters share one implementation: collecting the
 * font faces and the characters a document needs (from its model + ProseMirror
 * content), gating the first layout on those faces having loaded, naming the
 * font set a layout was measured in, and re-running layout when a face that
 * can change a measured width loads afterwards. Browser globals
 * (`document.fonts`, `window`) are only touched at call time, so importing this
 * module in a non-browser host is safe (mirrors the `browserClock` precedent in
 * `layoutScheduler.ts`).
 */
import type { EditorState } from "prosemirror-state";
import type { Document } from "../types/document.js";
import { type ReadonlyDocument } from "../types/documentModel.js";
/** The parts of a `FontFace` layout readiness reads. */
export type LayoutFontSetFace = Pick<FontFace, "family" | "status">;
type LayoutFontSetListener = (event: {
    fontfaces: readonly LayoutFontSetFace[];
}) => void;
/**
 * The parts of a `FontFaceSet` layout readiness uses; `document.fonts` in a
 * browser, a scripted stand-in in tests.
 */
export type LayoutFontSet = Iterable<LayoutFontSetFace> & {
    load: (font: string, text?: string) => Promise<unknown>;
    readonly ready: Promise<unknown>;
    addEventListener: (type: "loadingdone", listener: LayoutFontSetListener) => void;
    removeEventListener: (type: "loadingdone", listener: LayoutFontSetListener) => void;
};
export declare function getDocumentFontSet(): FontFaceSet | null;
/**
 * Names the faces available to measurement: which faces of the families
 * measured stacks name have loaded. Equal signatures mean every measured glyph
 * resolves to the same face, so a measurement taken under one is valid under
 * the other; a host UI face loading leaves it unchanged.
 *
 * Counted over loaded faces only (a face never unloads, and a failed one adds
 * no glyphs) with a per-face identity sum, so a removal replaced by an addition
 * still changes it: a new face's id exceeds every earlier one. The family set
 * only grows, and a family joins it when first measured, so read it after
 * measuring to name what a layout measured in. Without a font set (a server or
 * headless host) there is nothing to load and the signature is constant.
 */
export declare function readFontSetSignature(fontSet?: LayoutFontSet | null): string;
export type WatchLayoutFontLoadsOptions = {
    /**
     * The font-set signature the committed layout was measured in, or `null`
     * before one is committed (the first layout measures whatever has loaded).
     */
    measuredFontSet: () => string | null;
    relayout: () => void;
    fontSet?: LayoutFontSet | null;
};
/**
 * Re-run layout whenever a face that can change a measured width finishes
 * loading after the committed layout measured without it.
 *
 * Tied to what loaded, never to a time window: fontsource splits each face
 * into `unicode-range` subsets the browser fetches when painted text first
 * needs them, so a subset can land at any moment after the first layout. A
 * load the committed layout already saw (its event can arrive after the layout
 * ran) leaves the signature unchanged and relays nothing, as does a face of a
 * family no measured stack names (a host UI font). Returns the unsubscribe
 * function.
 */
export declare function watchLayoutFontLoads({ measuredFontSet, relayout, fontSet, }: WatchLayoutFontLoadsOptions): () => void;
declare const LAYOUT_FONT_DESCRIPTORS: readonly [{
    readonly style: "normal";
    readonly weight: 400;
}, {
    readonly style: "italic";
    readonly weight: 400;
}, {
    readonly style: "normal";
    readonly weight: 700;
}, {
    readonly style: "italic";
    readonly weight: 700;
}];
export type LayoutFontFace = {
    family: string;
    style: (typeof LAYOUT_FONT_DESCRIPTORS)[number]["style"];
    weight: (typeof LAYOUT_FONT_DESCRIPTORS)[number]["weight"];
};
/**
 * Resolve once every face the first layout will measure has loaded (`true`),
 * or after a timeout (`false`), so the first layout does not measure fallbacks.
 *
 * Each face is loaded for the document's own characters. A bundled face is a
 * set of `unicode-range` subsets, and `FontFaceSet.load` fetches only the
 * subsets covering the text it is given; without text it takes a single space
 * and loads only the Latin subset, so Czech, Polish, Greek and Cyrillic were
 * measured in a fallback.
 */
export declare function waitForInitialLayoutFonts(model: ReadonlyDocument | null, pmDoc: EditorState["doc"], fontSet?: LayoutFontSet | null): Promise<boolean>;
/**
 * Every distinct character the layout will measure, as one string: the body
 * text (tracked deletions included, since All Markup paints them), list
 * markers, headers, footers and notes. Always carries a space, which every
 * line measures.
 */
export declare function collectLayoutText(documentModel: Document | null, pmDoc: EditorState["doc"]): string;
export declare function collectInitialLayoutFontFamilies(documentModel: Document | null, pmDoc: EditorState["doc"]): Set<string>;
export declare function collectInitialLayoutFontFaces(documentModel: Document | null, pmDoc: EditorState["doc"]): LayoutFontFace[];
export {};
