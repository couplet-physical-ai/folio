import type { RemoteSelection } from "../types/remote-selection.js";
import type { RenderedDomContext, RenderedDomPoint, RenderedDomRect } from "./RenderedDomContext.js";
export type SyncRemoteSelectionOverlayOptions = {
    pagesContainer: HTMLElement;
    selections: readonly RemoteSelection[];
    zoom: number;
    zIndex?: number;
    renderedDomContext?: RenderedDomContext;
};
export type RemoteSelectionOverlayGeometry = {
    caret: RenderedDomPoint | null;
    rects: RenderedDomRect[];
    selection: RemoteSelection;
};
export declare const resolveRemoteSelectionOverlayGeometry: (renderedDomContext: RenderedDomContext, selections: readonly RemoteSelection[]) => RemoteSelectionOverlayGeometry[];
/** Paint collaborative cursors and selections over the rendered page DOM. */
export declare class RemoteSelectionOverlay {
    clear(pagesContainer: HTMLElement): void;
    sync({ pagesContainer, selections, zoom, zIndex, renderedDomContext, }: SyncRemoteSelectionOverlayOptions): void;
}
