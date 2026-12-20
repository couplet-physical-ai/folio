/**
 * `Layout` + `BlockLookup` → `DisplayList`.
 *
 * The single source of truth for painting. Two backends consume the result and
 * neither may look behind it, so anything missing here is painted nowhere.
 *
 * Purity is a hard requirement, not a preference: no clock, no randomness, no
 * `globalThis.document`. The font and image tables intern in first-use page
 * order, and author colours are assigned per build, so two builds of one layout
 * are deeply equal. The one impure edge is the measure provider, which the
 * composition root installs and which is deterministic for a given font set;
 * that is the same seam line breaking already ran through, which is the point.
 */
import type { EmbeddedFont } from "../../fonts/embeddedFonts.js";
import type { Layout } from "../../layout-engine/types.js";
import type { BlockLookup } from "../../layout-painter/index.js";
import type { DisplayColor, DisplayImageRef, DisplayList, DisplayMetadata, DisplayPage } from "../types.js";
import { type BuildContext } from "./buildContext.js";
import type { DisplayCommentInput } from "./commentAnnotations.js";
import { type PageFurnitureInputs } from "./furniture.js";
import { type TiffReader } from "./imagePrimitives.js";
import type { VectorPictureReader } from "./vectorPicture.js";
/**
 * Every feature a source document can have that a `Layout` does not record and
 * that nothing on a page betrays, with the reason it paints nothing when the
 * caller supplies neither the construct nor a flag denying it. The list is the
 * single source of truth: {@link DocumentFeatures} is derived from it, so a
 * feature added here cannot be left without a flag or without a reason.
 *
 * Footnote bodies and header/footer stories are deliberately absent: a page
 * that carries them says so itself (`footnoteIds`, `headerFooterRefs`), so
 * their gaps are reported per page from the layout rather than from a
 * document-wide flag the caller would have to remember to set.
 */
declare const DOCUMENT_FEATURE_GAPS: readonly [
    readonly [
        "pageBorders",
        "w:pgBorders reach the painter through render options, not through Layout, and none were supplied to the builder"
    ],
    readonly [
        "watermark",
        "watermarks reach the painter through render options, not through Layout, and none was supplied to the builder"
    ]
];
/**
 * Which of those features the source document actually has. The builder cannot
 * detect them, so the caller that parsed the document states it.
 */
export type DocumentFeatures = {
    readonly [Feature in (typeof DOCUMENT_FEATURE_GAPS)[number][0]]: boolean;
};
export type BuildDisplayListOptions = PageFurnitureInputs & {
    /** Rotate printable cell text only where the consumer needs no caret regions. */
    readonly cellTextMode?: BuildContext["cellTextMode"];
    /** Editors need the full text for hit testing. PDF search sees even clipped glyphs. */
    readonly splitRowText?: "complete" | "visible";
    /** Editors need the full footnote for hit testing. PDF search sees even clipped glyphs. */
    readonly splitFootnoteText?: "complete" | "visible";
    readonly layout: Layout;
    readonly blockLookup: BlockLookup;
    readonly metadata?: DisplayMetadata;
    /** Page background. Defaults to opaque white: the PDF has no theme. */
    readonly pageBackground?: DisplayColor;
    /**
     * States, for each construct in {@link DOCUMENT_FEATURE_GAPS}, whether the
     * document has one at all. Omitted means unknown, and an unknown document is
     * reported as having both: a silent gap is worse than one the reader can
     * dismiss. A construct supplied through {@link PageFurnitureInputs} is
     * painted and never reported, whatever this says.
     */
    readonly documentFeatures?: DocumentFeatures;
    /**
     * The package's own font faces (`fonts/embeddedFonts.ts`). Absent: a face the
     * measurer resolved to an embedded family travels as a name, and a backend
     * that cannot find that name on the host paints the document in a substitute.
     */
    readonly embeddedFonts?: readonly EmbeddedFont[];
    /**
     * Reads SVG pictures into drawing instructions. Supplied for a backend that
     * has no SVG renderer; a browser draws them from their bytes.
     */
    readonly readVectorPicture?: VectorPictureReader;
    /**
     * Converts supported TIFF bytes into PNG bytes for a backend without a
     * browser TIFF decoder. Absent: TIFFs remain reported as unsupported.
     */
    readonly readTiffImage?: TiffReader;
    /** Comment bodies keyed by the `commentIds` already carried on layout runs. */
    readonly comments?: readonly DisplayCommentInput[];
};
/**
 * A document's display list, one page at a time.
 *
 * The tables a page refers to (faces, images), the bookmark targets a link can
 * resolve against, and the outline are properties of the whole document, so
 * they are computed once; a page's primitives are not, and an editor paints a
 * window of pages rather than all of them. Building every page to paint three
 * of them is the difference between work proportional to the screen and work
 * proportional to the document, which on a long one is the difference a reader
 * feels on every keystroke.
 *
 * A page is built at most once. `snapshot` returns what has been built so far,
 * so a caller that wants the whole list asks for every page first — which is
 * what {@link buildDisplayList} does.
 */
export type DisplayListBuilder = {
    readonly pageCount: number;
    /** The page at that index, built on first request and kept. */
    readonly pageAt: (pageIndex: number) => DisplayPage | undefined;
    /**
     * The list as far as it has been built. The tables grow as pages are built,
     * so a backend reads them after the page it is about to paint, never before.
     */
    readonly snapshot: () => DisplayList;
    /**
     * The image table entry a picture source was painted from, as this builder
     * interned it: a converted picture's entry holds the converted bytes.
     * `undefined` for a source no page built so far painted.
     */
    readonly imageOf: (src: string) => DisplayImageRef | undefined;
};
export declare const createDisplayListBuilder: ({ cellTextMode, splitRowText, splitFootnoteText, layout, blockLookup, metadata, pageBackground, documentFeatures, embeddedFonts, readVectorPicture, readTiffImage, comments, ...furniture }: BuildDisplayListOptions) => DisplayListBuilder;
/**
 * The whole document's display list. Every page is built, so the tables, the
 * outline and the gap report are complete; an editor that paints a window of
 * pages uses {@link createDisplayListBuilder} instead.
 */
export declare const buildDisplayList: (options: BuildDisplayListOptions) => DisplayList;
/** A builder with every page built, for a caller that reads its tables too. */
export declare const buildEveryPage: (options: BuildDisplayListOptions) => DisplayListBuilder;
export {};
