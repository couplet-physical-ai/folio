/**
 * Framework-neutral mapping from ProseMirror positions to the DOM emitted by
 * the layout painter. Framework adapters use this for decorations, anchored
 * chrome, and plugin surfaces without duplicating range geometry.
 */
export type RenderedDomPoint = {
    x: number;
    y: number;
    height: number;
};
export type RenderedDomRect = {
    x: number;
    y: number;
    width: number;
    height: number;
};
export type RenderedDomContext = {
    getCoordinatesForPosition(pmPos: number): RenderedDomPoint | null;
    findElementsForRange(from: number, to: number): Element[];
    getRectsForRange(from: number, to: number): RenderedDomRect[];
    getContainerOffset(): {
        x: number;
        y: number;
    };
};
export declare class RenderedDomContextImpl implements RenderedDomContext {
    #private;
    constructor(pagesContainer: HTMLElement, zoom?: number);
    getCoordinatesForPosition(pmPos: number): RenderedDomPoint | null;
    findElementsForRange(from: number, to: number): Element[];
    getRectsForRange(from: number, to: number): RenderedDomRect[];
    getContainerOffset(): {
        x: number;
        y: number;
    };
}
export declare const createRenderedDomContext: (pagesContainer: HTMLElement, zoom?: number) => RenderedDomContext;
