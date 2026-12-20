/**
 * Places block-level and anchored images onto pages.
 */
import { createPaginator } from "./paginator.js";
import type { ImageBlock, ImageMeasure } from "./types.js";
/**
 * Layout an image block onto pages.
 */
export declare function layoutImage(block: ImageBlock, measure: ImageMeasure, paginator: ReturnType<typeof createPaginator>): void;
