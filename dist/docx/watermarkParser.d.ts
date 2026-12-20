/**
 * Watermark detection inside a `<w:hdr>` element.
 *
 * Word emits watermarks behind page content via:
 *
 * - VML WordArt: `<w:pict><v:shape type="#_x0000_t136"><v:textpath
 *   string="…"/></v:shape></w:pict>` for text watermarks. The de-facto
 *   interchange shape — used by Word, LibreOffice, and most legacy
 *   templating tools.
 * - VML picture: `<v:shape><v:imagedata r:id="…"/></v:shape>` for
 *   picture watermarks.
 * - DrawingML behind-content shape: `<w:drawing><wp:anchor behindDoc="1">
 *   …` in modern producers. Not part of the upstream
 *   eigenpal/docx-editor#679 port; folio detects it so DOCX files from
 *   recent Office builds and from generators like Aspose round-trip
 *   without dropping the watermark.
 *
 * The walker is structural — it traverses the parsed XML tree rather
 * than the modeled `BlockContent`, because folio's body parser does
 * not surface VML shapes or DrawingML graphic data at the run level.
 */
import type { Watermark } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * Result of walking a header for its watermark. Carries the modeled
 * `Watermark`, the verbatim XML of the paragraph that hosts the
 * watermark shape (replayed on serialize so an untouched DOCX
 * round-trips byte-exact), and a reference to that hosting paragraph
 * so the regular body parser can skip it.
 */
export type ParsedWatermark = {
    watermark: Watermark;
    rawParagraphXml: string;
    hostingParagraph: XmlElement;
    /**
     * Index where the watermark paragraph sat among block-level siblings
     * (`w:p` / `w:tbl` / `w:sdt`) in the source header. The serializer uses
     * this index to replace the retained host paragraph with watermark XML.
     */
    blockIndex: number;
};
/**
 * Whether a VML `<v:shape>` is a watermark rather than ordinary inline
 * imagery. Text watermarks use the WordArt shapetype; picture watermarks
 * carry a `WordPictureWatermark…` id. The VML image parser uses this to
 * leave watermark shapes to this module, so a header watermark is not also
 * rendered as an inline picture.
 */
export declare function isWatermarkShape(shape: XmlElement): boolean;
/**
 * Walk a parsed `<w:hdr>` element and return the watermark it carries,
 * or `undefined` when none is present. Scans every candidate shape /
 * anchor in the header so a non-watermark shape (e.g. a logo image)
 * earlier in document order does not shadow the real watermark.
 *
 * Returns the modeled `Watermark`, the verbatim XML of the hosting
 * paragraph (so the serializer can replay it byte-exact), and a
 * reference to that paragraph so the regular body parser can skip it.
 */
export declare function parseWatermark(header: XmlElement): ParsedWatermark | undefined;
