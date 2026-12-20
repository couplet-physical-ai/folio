import type { ImageRun, PageMargins } from "../layout-engine/types.js";
export type PageGeometry = {
    pageWidth: number;
    pageHeight: number;
    marginLeft: number;
    marginTop: number;
    marginRight: number;
    marginBottom: number;
    authoredMargins?: PageMargins;
    contentWidth: number;
    contentHeight: number;
};
/** Coordinates relative to the page content area's top-left corner. */
export type AnchoredImagePosition = {
    x: number;
    y: number;
    side: "left" | "right";
};
/** Resolve an anchored image into page-content-relative coordinates. */
export declare function resolveAnchoredImagePosition(imgRun: ImageRun, fragmentY: number, geometry: PageGeometry): AnchoredImagePosition;
