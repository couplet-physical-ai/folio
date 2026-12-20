/**
 * State threaded through one `buildDisplayList` call.
 *
 * Everything mutable the builder needs lives here so the builder itself stays a
 * pure function of its arguments: the font table, the image table, the
 * unsupported log and the author-colour assignment are all born and die inside
 * a single call. `utils/authorColors.ts`'s `getAuthorColorIdx` deliberately is
 * not used: it keeps a module-level map, so the colour an author gets depends
 * on which documents the process opened earlier, and two builds of the same
 * layout would not compare equal.
 */
import type { LineFieldText, PageFieldContext } from "../../fields/paintedFieldText.js";
import type { VisibleBand } from "../../layout-engine/measure/tableVisibleBand.js";
import type { HorizontalClipViewport } from "../../utils/paragraphInlineLayout.js";
import type { DisplayColor, DisplayLink, DisplayLinkTarget, DisplayRect, DisplayStoryRef } from "../types.js";
import type { FontTable } from "./fontTable.js";
import type { ImageTable } from "./imagePrimitives.js";
import type { UnsupportedCollector } from "./unsupported.js";
/** Word's per-author redline palette, assigned in first-seen order per build. */
export declare class AuthorColorTable {
    private readonly indexByAuthor;
    colorFor(author: string | undefined): DisplayColor;
}
/** Colour a tracked change paints in: the author's hue, or the proposal hue. */
export declare const trackedChangeColor: (authorColors: AuthorColorTable, changeAuthor: string | undefined, isSuggestion: boolean | undefined) => DisplayColor;
/**
 * Which OOXML story the primitives being built belong to, named precisely
 * enough to address it: a document has many headers and many notes, and a
 * position only means something against one of them.
 */
export type DisplayStory = DisplayStoryRef;
export type CellTextMode = "interactive" | "print";
export type BuildContext = PageFieldContext & {
    readonly cellTextMode?: CellTextMode;
    readonly splitRowText?: "complete" | "visible";
    readonly splitFootnoteText?: "complete" | "visible";
    /** Page coordinates shared by the note and nested stories until a transform changes axes. */
    readonly footnoteTextBand?: VisibleBand | undefined;
    readonly fonts: FontTable;
    readonly images: ImageTable;
    readonly unsupported: UnsupportedCollector;
    readonly authorColors: AuthorColorTable;
    /** Link sink for the page being built. */
    readonly links: DisplayLink[];
    /** Exact painted rectangles for each comment range on this page. */
    readonly commentRects: Map<number, DisplayRect[]>;
    /**
     * Bookmark name → where it lands, collected in a first pass over the layout.
     * A `#name` hyperlink can only become a `page` target once every page is
     * known, which is why this is resolved before any page is painted.
     */
    readonly bookmarkTargets: ReadonlyMap<string, DisplayLinkTarget>;
    readonly story: DisplayStory;
    readonly pageIndex: number;
    /** The line being painted's field runs, as it was measured. */
    readonly lineFields?: LineFieldText;
    /** Horizontal crop bounds for inline images in this painted story. */
    readonly inlinePictureViewport?: HorizontalClipViewport;
};
