/**
 * Discover block-level content controls inside a `Document` model.
 *
 * Walks the document body recursively; an SDT inside another SDT or inside
 * a table cell is still found. Read-only — never mutates the input.
 *
 * Filters compose: pass any subset of `{ tag, alias, id, sdtType }` and
 * every supplied field must match. Omit a field to ignore it.
 */
import type { BlockSdt, Document, SdtProperties } from "../types/document.js";
export type ContentControlFilter = {
    tag?: string;
    alias?: string;
    /** OOXML numeric `w:id`. */
    id?: number;
    sdtType?: SdtProperties["sdtType"];
    /**
     * ProseMirror absolute position of the blockSdt's open token. The
     * widgets plugin uses this to disambiguate SDTs that share a tag: each
     * clicked control resolves to exactly one position, so the mutation
     * lands on the intended instance even when multiple share the same
     * tag/alias. Only meaningful for PM-layer addressing (see
     * `prosemirror/commands/contentControls`). The headless walker matches
     * on it too, but `findContentControls` over the headless model does
     * not produce PM positions — so this filter is effectively a no-op
     * when called on a headless Document.
     */
    pmPos?: number;
};
/**
 * Source location of a matched content control. Main-body matches stay
 * the silent default; matches inside a footnote or endnote carry the
 * note's numeric id so callers can route the right mutate API at it.
 */
export type ContentControlLocation = {
    kind: "body";
} | {
    kind: "footnote";
    noteId: number;
} | {
    kind: "endnote";
    noteId: number;
};
export type ContentControlMatch = {
    control: BlockSdt;
    /** Outer→inner stack of enclosing controls (empty when at the body root). */
    ancestry: BlockSdt[];
    /** Indices to walk back into the doc, outer→inner. */
    path: number[];
    /**
     * Where in the document this match was found. Defaults to the main
     * body; populated for matches in `doc.package.footnotes` /
     * `doc.package.endnotes`.
     */
    location: ContentControlLocation;
};
export declare function findContentControls(doc: Document, filter?: ContentControlFilter): ContentControlMatch[];
export declare function findContentControl(doc: Document, filter: ContentControlFilter): ContentControlMatch | null;
/**
 * Concatenated plain text of every paragraph descendant inside a control,
 * separated by newlines. Useful for template/agent read paths.
 */
export declare function getContentControlText(control: BlockSdt): string;
