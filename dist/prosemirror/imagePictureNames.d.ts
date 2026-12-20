import type { NonVisualDrawingNames } from "../types/document.js";
export declare const PICTURE_NAME_DOM_ATTRIBUTES: {
    readonly name: "data-picture-name";
    readonly alt: "data-picture-alt";
    readonly title: "data-picture-title";
};
/** Keep picture metadata separate from the containing drawing's accessibility strings. */
export declare const pictureNamesFromDom: (element: HTMLElement) => NonVisualDrawingNames;
export declare const pictureNamesDomAttrs: (names: NonVisualDrawingNames | undefined) => Record<string, string>;
