/**
 * DOM helpers for transient paragraph flashes on the painted layout surface.
 */
import type { ParagraphHighlightOptions } from "./paragraphFlashTypes.js";
export type { ParagraphHighlightOptions, ScrollToParaIdOptions, } from "./paragraphFlashTypes.js";
/** Default color used by paragraph flashes. */
export declare const DEFAULT_PARAGRAPH_FLASH_COLOR = "rgba(255, 235, 59, 0.55)";
/** Default duration for paragraph flashes. */
export declare const DEFAULT_PARAGRAPH_FLASH_DURATION_MS = 1200;
/** CSS class applied to paragraph fragments during a transient flash. */
export declare const PARAGRAPH_FLASH_CLASS_NAME = "folio-paragraph-flash";
/** Find all painted paragraph fragments with a stable `data-para-id`. */
export declare const findParagraphFragmentsByParaId: (root: ParentNode, paraId: string) => HTMLElement[];
/** Apply a transient flash to a collection of paragraph elements. */
export declare const flashParagraphElements: (elements: Iterable<HTMLElement>, options?: ParagraphHighlightOptions) => number;
/** Find paragraph fragments by `paraId` and flash them. */
export declare const flashParagraphFragmentsByParaId: (root: ParentNode, paraId: string, options?: ParagraphHighlightOptions) => boolean;
