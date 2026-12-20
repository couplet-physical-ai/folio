/**
 * A display list as one HTML document, with no browser and no DOM.
 *
 * The DOM backend paints into whatever `Document` it is handed. This module
 * hands it a document with only what the backend reaches for and serializes
 * the result, so a server, a CLI or a harness can produce the page a browser
 * would show from the same painter the editor uses. Binary data (images,
 * embedded faces) is inlined as `data:` URLs, because a `blob:` URL minted in
 * this process resolves to nothing once the markup leaves it.
 */
import type { DisplayColor, DisplayList } from "../types.js";
export declare const escapeHtmlText: (value: string) => string;
export type RenderDisplayListToHtmlOptions = {
    /** `@font-face` rules for the families the list names, placed in the head. */
    readonly fontFaceCss?: string;
    /** The document title. */
    readonly title?: string;
    /** Space between pages. Defaults to 0: pages stack flush. */
    readonly pageGapPx?: number;
    /** CSS color behind the pages. Defaults to white. */
    readonly canvasColor?: string;
    /** Page background, painted before any primitive. */
    readonly pageBackground?: DisplayColor;
};
/** The pages' markup, one slot per display page, in page order. */
export declare const renderDisplayListPagesToHtml: (list: DisplayList, options?: Pick<RenderDisplayListToHtmlOptions, "pageBackground">) => string[];
/** A complete HTML document showing every page of the list. */
export declare const renderDisplayListToHtml: (list: DisplayList, options?: RenderDisplayListToHtmlOptions) => string;
