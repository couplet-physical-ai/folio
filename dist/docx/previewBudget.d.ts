/**
 * Every synthetic preview a parse attaches to the model, and the budget each
 * one answers to.
 *
 * A preview is not document content. It is a drawing folio makes up so a shape
 * it cannot project still occupies the page, and the package round-trips from
 * its preserved XML whether the preview exists or not. So a preview is the one
 * thing in the model that may be dropped, and a package that would retain more
 * of it than it is worth has it dropped rather than being refused.
 *
 * Producer and budget have to agree on which images are previews. They used to
 * agree by coincidence: the VML producer wrote its filename as a literal and
 * the budget recognized it as a constant in another file, so renaming one
 * would have stopped the other charging for it without anything failing. Then
 * they agreed on the strings in the table below, and the budget found previews
 * by walking the whole model for images that carried them: every object of
 * every parse visited, for the handful of previews a package holds.
 *
 * The agreement is now a ledger the parse owns. The table is private to this
 * module, so the ledger's factory is the only code that can stamp a preview's
 * strings on an image, and the factory registers every image it builds. The
 * budget charges the ledger and nothing else: a preview it has not seen is a
 * preview nothing could have built.
 *
 * An entry says what backs the preview, because that decides what there is to
 * agree on. A source-backed preview is image data in `src`, built by the
 * ledger and charged by the character. A descriptor-backed preview is no
 * picture at all, so it carries none of those strings: a table that offered
 * them would be offering a cap over nothing and a prefix nothing can start
 * with.
 */
import type { Image } from "../types/document.js";
type PreviewKindName = "vmlShape" | "wpGroup" | "smartArt";
/**
 * A drawn preview as an `<img>` source. It is derived from a descriptor the
 * ledger already charged and held only while a painter uses it, so it is not a
 * second retained preview.
 */
export declare const svgPreviewDataUrl: (svg: string) => string;
declare const PREVIEW_KINDS: {
    /** A VML shape folio renders rather than projects (`v:shape`, `v:rect`, ...). */
    readonly vmlShape: {
        readonly backing: "source";
        readonly mimeType: "image/svg+xml";
        readonly filename: "vml-shape-preview.svg";
        readonly srcPrefix: "data:image/svg+xml;charset=utf-8,";
        readonly maxPackageCharacters: number;
    };
    /**
     * A WordprocessingGroup (`wpg:wgp`) folio renders rather than projects.
     *
     * The group's shapes, their text and any picture they carry are drawn into
     * one SVG, so a package with many groups retains as much generated text as a
     * package of VML shapes does, from a producer bounded per drawing the same
     * way. It was once missing from this table, which was not a preview with a
     * generous cap but a preview with none: the budget never recognized it, so
     * no package was ever charged for one.
     */
    readonly wpGroup: {
        readonly backing: "source";
        readonly mimeType: "image/svg+xml";
        readonly filename: "wordprocessing-group.svg";
        readonly srcPrefix: "data:image/svg+xml;charset=utf-8,";
        readonly maxPackageCharacters: number;
    };
    /**
     * A SmartArt diagram: its extent filled with one flat rectangle per shape.
     *
     * It used to be a raster in `src`, because the display list decoded only
     * base64 PNG and JPEG and a vector preview would have been missing from
     * every backend but the DOM. That cost 7.3 MB of data URL per diagram
     * whatever the package weighed, up to 51.3 MB in one corpus package, because
     * it followed the extent the author chose rather than anything the drawing
     * contained. It is a `PreviewDescriptor` now, which both backends draw, and
     * the bound on it is the shape cap the parse applies to the description.
     */
    readonly smartArt: {
        readonly backing: "descriptor";
    };
};
/** The kinds a package charges: those whose preview is image data it retains. */
type SourceBackedKindName = {
    [Name in PreviewKindName]: (typeof PREVIEW_KINDS)[Name]["backing"] extends "source" ? Name : never;
}[PreviewKindName];
/**
 * Per-kind allowances for one package, defaulting to the table's caps.
 *
 * Only a source-backed kind has an allowance: there is no number that would
 * change what the budget does to a descriptor.
 */
export type PreviewBudgetOverrides = Partial<Record<SourceBackedKindName, number>>;
/**
 * Everything a preview image states except what the ledger stamps on it: its
 * geometry, wrap, position and names. A preview has no relationship behind
 * it, so its frame cannot name one.
 */
type PreviewFrame = Omit<Image, "type" | "rId" | "src" | "mimeType" | "filename">;
/** The one way a producer builds a preview image. */
export type PreviewLedger = {
    /**
     * Build a `kind` preview that draws `svg` over `frame`, registered against
     * the package's allowance for that kind.
     */
    readonly svgImage: (kind: SourceBackedKindName, svg: string, frame: PreviewFrame) => Image;
    /**
     * Withdraw every preview inside content the parse built and then discarded,
     * so it spends no allowance. Walks only `discarded`.
     */
    readonly release: (discarded: unknown) => void;
};
/** One parse's ledger, and the budget that charges it. */
export type PackagePreviewBudget = {
    readonly ledger: PreviewLedger;
    /**
     * Charge every registered preview against its kind's allowance and drop the
     * `src` of those past it. Dropping leaves the image in place with its size
     * and wrap, so the page still reserves the space the drawing occupies, and
     * never touches the preserved XML the package saves from.
     *
     * Previews are charged in the order the parse built them, which is the
     * order it read the parts: the body (a text box's content right after the
     * paragraph that anchors it), then headers and footers in relationship
     * order, footnotes, endnotes, and comments last. Past an allowance, the
     * previews built first keep their `src`.
     */
    readonly enforce: (overrides?: PreviewBudgetOverrides) => void;
};
/**
 * One parse's previews and their budget.
 *
 * A parse that builds content and then discards it (a note repeating an id, a
 * separator note, a duplicate comment, a watermark's host paragraph) releases
 * that content, or its previews would spend allowance no retained preview can
 * use. A missed release errs towards dropping a preview, never towards
 * retaining more than the cap; the budget's tests pin that a package's ledger
 * holds exactly the previews its model carries.
 */
export declare const createPackagePreviewBudget: () => PackagePreviewBudget;
/**
 * A ledger for a read that builds no package: one part parsed on its own,
 * whose previews no package budget charges.
 */
export declare const standalonePreviewLedger: () => PreviewLedger;
export {};
