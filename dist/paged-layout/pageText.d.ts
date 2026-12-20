import type { Node as PMNode } from "prosemirror-model";
import type { Layout } from "../layout-engine/index.js";
import type { MarkupViewProjection } from "../prosemirror/markupViewProjection.js";
type PageTextOptions = {
    layout: Layout | null;
    doc: PMNode;
    page: number;
    projection?: MarkupViewProjection;
};
/**
 * The plain text of a single rendered page (1-based), read by joining each of
 * the page's layout fragments' `[pmStart, pmEnd)` document text with a
 * newline. A review projection maps those authored ranges to the displayed
 * document, excluding text the view hides. Fragments with no `pmStart`/`pmEnd`
 * (e.g. a page-shell placeholder)
 * are skipped. Returns `null` when the layout hasn't been computed yet or the
 * page number is out of range.
 */
export declare const getPageTextFromLayout: ({ layout, doc, page, projection, }: PageTextOptions) => string | null;
export {};
