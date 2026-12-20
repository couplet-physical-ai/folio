import type { RenderedDomContext } from "./RenderedDomContext.js";
export type RenderedSidebarItem = {
    id: string;
    anchorPos: number;
    anchorKey?: string;
    priority?: number;
    fixedY?: number;
    estimatedHeight?: number;
};
export type ResolvedSidebarItemPosition<T extends RenderedSidebarItem = RenderedSidebarItem> = {
    item: T;
    y: number;
};
export type ResolveSidebarItemPositionsOptions<T extends RenderedSidebarItem> = {
    items: T[];
    anchorPositions: Map<string, number>;
    renderedDomContext: RenderedDomContext | null;
    zoom: number;
    cardHeights: Map<string, number>;
    lastKnown: Map<string, number>;
};
export declare const resolveSidebarItemPositions: <T extends RenderedSidebarItem>({ items, anchorPositions, renderedDomContext, zoom, cardHeights, lastKnown, }: ResolveSidebarItemPositionsOptions<T>) => ResolvedSidebarItemPosition<T>[];
