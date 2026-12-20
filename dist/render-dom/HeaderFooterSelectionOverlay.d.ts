import { type HfSlotKind } from "../layout-bridge/dom/findHfPmSpans.js";
export type HeaderFooterSelection = {
    from: number;
    kind: HfSlotKind;
    pageNumber?: number;
    rId: string;
    to: number;
};
export type HeaderFooterSelectionRect = {
    height: number;
    width: number;
    x: number;
    y: number;
};
export type HeaderFooterSelectionGeometry = {
    caret: Omit<HeaderFooterSelectionRect, "width"> | null;
    ranges: HeaderFooterSelectionRect[];
};
/** Resolve a persistent header/footer PM selection against its painted DOM. */
export declare const resolveHeaderFooterSelectionGeometry: (pagesContainer: HTMLElement, selection: HeaderFooterSelection, zoom: number) => HeaderFooterSelectionGeometry;
export declare class HeaderFooterSelectionOverlay {
    clear(pagesContainer: HTMLElement): void;
    sync(pagesContainer: HTMLElement, selection: HeaderFooterSelection | null, zoom: number): void;
}
