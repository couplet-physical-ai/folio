/**
 * Places text boxes onto pages: inline and anchored placement, page-pinned
 * wrap bands, and host-paragraph line offsets.
 */
import { createPaginator } from "./paginator.js";
import type { TextBoxBlock, TextBoxMeasure } from "./types.js";
type LayoutTextBoxOptions = {
    paginator: ReturnType<typeof createPaginator>;
    sectionMarginTop: number;
    sectionPageHeight: number;
    sectionMarginBottom: number;
};
/**
 * Layout a text box block onto pages.
 */
export declare function layoutTextBox(block: TextBoxBlock, measure: TextBoxMeasure, { paginator, sectionMarginTop, sectionPageHeight, sectionMarginBottom, }: LayoutTextBoxOptions): void;
export {};
