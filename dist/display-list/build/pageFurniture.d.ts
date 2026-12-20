/**
 * Page furniture: everything on a page that is not a body fragment.
 *
 * `PAGE_PAINT_LAYERS` owns the order. `renderPage.ts` is the authority on the
 * geometry, and it takes most of this from `RenderPageOptions` rather than from
 * the `Layout`:
 * page borders, watermarks, footnote bodies and header/footer stories all reach
 * the DOM painter as render options the layout never carried. The builder is
 * handed the same inputs, so a construct the caller supplies is painted and a
 * construct the layout shows evidence of but the caller withheld is reported.
 * The furniture that is derivable from the `Layout` alone — the page
 * background, the column separators and the footnote separator rule — is always
 * painted.
 */
import type { FootnoteContent, Page } from "../../layout-engine/types.js";
import type { DisplayColor, DisplayPrimitive } from "../types.js";
import type { BuildContext } from "./buildContext.js";
import type { PageComposer } from "./regions.js";
export declare const paintPageBackground: (page: Page, fill: DisplayColor) => DisplayPrimitive;
/**
 * Vertical rules between newspaper columns. The painter assumes equal columns
 * with a uniform gap (it ignores `columns.widths` / `columns.gaps`), and so
 * does this: diverging here would put the export's rules somewhere the editor
 * never drew them.
 */
export declare const paintColumnSeparators: (page: Page) => readonly DisplayPrimitive[];
/**
 * The separator rules of a note area laid out in the body flow (endnotes): the
 * paginator records where each `w:separator` / `w:continuationSeparator` mark
 * landed, so like the column rules they are derivable from the `Layout` alone.
 */
export declare const paintFlowedNoteSeparators: (page: Page) => readonly DisplayPrimitive[];
export type FootnoteAreaPaintOptions = {
    readonly composer: PageComposer;
    readonly page: Page;
    readonly context: BuildContext;
    /**
     * The bodies, by `w:footnote` id. Absent, or missing an id the page carries,
     * means the caller did not supply that body: the band still opens with its
     * rule and reserves its height, and the missing bodies are named.
     */
    readonly contentById?: ReadonlyMap<number, FootnoteContent>;
};
/**
 * The footnote band at the foot of the body column: the separator rule, then
 * one body per note the paginator put on this page.
 *
 * The band's top comes from the reservation the paginator made, clamped up to
 * what the bodies actually need, so a stack that under-reserved by a pixel ends
 * at the page bottom instead of spilling past it.
 */
export declare const paintFootnoteArea: ({ composer, page, context, contentById, }: FootnoteAreaPaintOptions) => void;
