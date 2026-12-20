import type { DrawingContent, RunContent } from "../types/content.js";
/**
 * A drawing needs a new package image part only when it is model-driven.
 *
 * Raw OOXML drawings can carry previews for browser rendering. Only an explicit
 * synthetic relationship opts a detached raw picture into media registration.
 */
export declare const isNewDataUrlDrawing: (content: RunContent) => content is DrawingContent;
