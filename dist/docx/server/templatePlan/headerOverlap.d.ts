/**
 * Whether a picture the source's header content brings lies over one of the
 * template's own in the same header: a logo of the document drawn on the
 * firm's logo.
 *
 * The pictures are placed as a word processor places them on the page, to
 * the extent the header's markup says: an inline picture at its line, at the
 * left margin, centred or at the right margin as its paragraph is aligned;
 * a floating one by its horizontal and vertical position (an offset or an
 * alignment from the page, a margin or its paragraph). The lines of a header
 * stack from the header's distance from the top, a line of text one line
 * high, a line with a picture as high as the picture. That is close enough
 * to tell a picture drawn over another from one beside it; it is no layout.
 */
import { type XmlElement } from "../../xmlParser.js";
/** A page's size and margins, in EMU. */
export type PageGeometry = {
    width: number;
    height: number;
    top: number;
    bottom: number;
    left: number;
    right: number;
    /** The header's distance from the top of the page. */
    header: number;
};
/** The page of a section, or null where it does not state its size. */
export declare const pageGeometryOf: (sectPr: XmlElement | null) => PageGeometry | null;
/**
 * Whether a header that shows the template's blocks and then the source's
 * draws a picture of the source's over one of the template's.
 */
export declare const picturesOverlap: (templateBlocks: readonly XmlElement[], sourceBlocks: readonly XmlElement[], page: PageGeometry) => boolean;
