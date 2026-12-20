/**
 * Display list to content stream.
 *
 * Everything here is emitted in display-list coordinates: CSS px, origin at
 * the page's top-left, y down. The page's base CTM (see `pageSpace.ts`)
 * converts once, at the stream's first operator, which is why no primitive
 * below does any arithmetic on the page height.
 */
import { Result, type TaggedErrorClass } from "better-result";
import type { DisplayImageSource, DisplayPage, DisplayVectorPicture } from "../display-list/types.js";
import { type ContentPart } from "./contentStream.js";
import type { PreparedFont, ShapedRunRequest } from "./fonts.js";
declare const PaintErrorBase: TaggedErrorClass<"PaintError">;
export declare class PaintError extends PaintErrorBase<{
    message: string;
}> {
}
export type PaintPageOptions = {
    readonly page: DisplayPage;
    readonly fonts: ReadonlyMap<number, PreparedFont>;
    /** Indices of the images written into the file. */
    readonly images: ReadonlySet<number>;
    /** The vector pictures among the images, by image index. */
    readonly pictures: ReadonlyMap<number, DisplayVectorPicture>;
};
export declare const paintPage: ({ page, fonts, images, pictures, }: PaintPageOptions) => readonly ContentPart[];
/** A vector picture's own content, in its own y-down space. */
export declare const paintPicture: ({ picture, fonts, images, }: Pick<PaintPageOptions, "fonts" | "images"> & {
    readonly picture: DisplayVectorPicture;
}) => readonly ContentPart[];
/** What the file must carry, gathered before anything is written. */
export type DisplayUsage = {
    readonly codePointsByFont: ReadonlyMap<number, ReadonlySet<number>>;
    /**
     * Runs whose glyphs shaping has to choose, by font index. Collected here
     * because the subset has to carry those glyphs before the first page is
     * written, and they are not reachable from any code point.
     */
    readonly shapedRunsByFont: ReadonlyMap<number, readonly ShapedRunRequest[]>;
    /** The pages each used image is drawn on, in page order. */
    readonly imagePages: ReadonlyMap<number, ReadonlySet<number>>;
};
/**
 * Walks the pages once before anything is written, because subsetting needs
 * every glyph the document uses before the first one is emitted.
 */
export declare const collectUsage: (pages: readonly DisplayPage[], fontCount: number, images: readonly DisplayImageSource[]) => Result<DisplayUsage, PaintError>;
export {};
