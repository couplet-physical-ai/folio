/**
 * Text Box Parser - Parse floating text box containers
 *
 * Text boxes in DOCX are implemented as shapes (wps:wsp) with text body content (wps:txbx).
 * The text body contains w:txbxContent which holds paragraphs and tables like the main document.
 *
 * OOXML Structure:
 * w:drawing
 *   └── wp:inline or wp:anchor
 *       └── a:graphic
 *           └── a:graphicData
 *               └── wps:wsp (shape)
 *                   ├── wps:cNvSpPr (non-visual properties)
 *                   ├── wps:spPr (shape properties)
 *                   │   ├── a:xfrm (transform: position, size)
 *                   │   ├── a:prstGeom (preset geometry - typically "rect" for text boxes)
 *                   │   ├── a:solidFill / a:noFill (fill)
 *                   │   └── a:ln (outline)
 *                   ├── wps:txbx (text box container)
 *                   │   └── w:txbxContent (text content)
 *                   │       ├── w:p (paragraphs)
 *                   │       └── w:tbl (tables)
 *                   └── wps:bodyPr (body properties - margins, text direction, etc.)
 *
 * EMU (English Metric Units): 914400 EMU = 1 inch
 */
import type { ImagePosition, ImageSize, ImageWrap, MediaFile, Paragraph, RelationshipMap, Table, TextBox, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import type { PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { XmlElement } from "./xmlParser.js";
/**
 * Extract raw paragraph elements from w:txbxContent
 * Actual parsing happens via document parser to avoid circular dependencies
 */
export declare function extractTextBoxContentElements(txbxContent: XmlElement | null): {
    paragraphElements: XmlElement[];
    tableElements: XmlElement[];
};
/**
 * Type for the paragraph parser function to avoid circular imports
 */
export type ParagraphParserFn = (node: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options: {
    previews: PreviewLedger;
}) => Paragraph;
/**
 * Type for the table parser function to avoid circular imports
 */
export type TableParserFn = (node: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options: {
    previews: PreviewLedger;
}) => Table | undefined;
/**
 * Check if a drawing element contains a text box
 * Text boxes are shapes with wps:txbx content
 */
export declare function isTextBoxDrawing(drawingEl: XmlElement): boolean;
/**
 * Check if a wps:wsp element is a text box
 */
export declare function isShapeTextBox(wsp: XmlElement): boolean;
/**
 * Parse a text box from a w:drawing element
 *
 * This creates a TextBox object with placeholder content.
 * The actual content parsing requires paragraph/table parsers which
 * creates a circular dependency. The document parser should call
 * parseTextBoxContent() separately with the required parsers.
 *
 * @param drawingEl - The w:drawing XML element
 * @param context - Where an outline dash outside `ST_PresetLineDashVal` is reported
 * @returns TextBox object with placeholder content, or null if not a text box
 */
export declare function parseTextBox(drawingEl: XmlElement, context?: ParseContext): TextBox | null;
/**
 * Parse text box content XML element
 * @param wsp - The wps:wsp element containing the text box
 * @returns The w:txbxContent element or null
 */
export declare function getTextBoxContentElement(wsp: XmlElement): XmlElement | null;
/**
 * Parse text box from a wps:wsp element directly
 * Useful when you already have the shape element
 */
export declare function parseTextBoxFromShape(wsp: XmlElement, size: ImageSize, position?: ImagePosition, wrap?: ImageWrap): TextBox | null;
/**
 * Get text box width in pixels
 */
export declare function getTextBoxWidthPx(textBox: TextBox): number;
/**
 * Get text box height in pixels
 */
export declare function getTextBoxHeightPx(textBox: TextBox): number;
/**
 * Get text box dimensions in pixels
 */
export declare function getTextBoxDimensionsPx(textBox: TextBox): {
    width: number;
    height: number;
};
/**
 * Get text box margins in pixels
 */
export declare function getTextBoxMarginsPx(textBox: TextBox): {
    top: number;
    bottom: number;
    left: number;
    right: number;
};
/**
 * Check if text box is floating (anchored)
 */
export declare function isFloatingTextBox(textBox: TextBox): boolean;
/**
 * Check if text box has fill
 */
export declare function hasTextBoxFill(textBox: TextBox): boolean;
/**
 * Check if text box has outline
 */
export declare function hasTextBoxOutline(textBox: TextBox): boolean;
/**
 * Check if text box has content
 */
export declare function hasTextBoxContent(textBox: TextBox): boolean;
/**
 * Resolve fill color to CSS color string
 */
export declare function resolveTextBoxFillColor(textBox: TextBox): string | undefined;
/**
 * Resolve outline color to CSS color string
 */
export declare function resolveTextBoxOutlineColor(textBox: TextBox): string | undefined;
/**
 * Get outline width in pixels
 */
export declare function getTextBoxOutlineWidthPx(textBox: TextBox): number;
/** A text-box `w:drawing`, with the `mc:AlternateContent` branch it sits in, if any. */
export type TextBoxDrawing = {
    drawing: XmlElement;
    alternateContent?: {
        element: XmlElement;
        branch: XmlElement;
    };
};
export type TextBoxRunScan = {
    textBoxDrawings: TextBoxDrawing[];
    vmlTextBoxes: XmlElement[];
    hasNonTextBoxContent: boolean;
};
/**
 * What a run's markup holds for the text-box pass, by kind.
 *
 * Two readers need this answer and they must not drift: the enrichment pass
 * claims these elements, and `parseParagraphContents` has to keep the run they
 * sit in even though the run parses to nothing until the pass fills it. It
 * lives here, with `isTextBoxDrawing` and `parseTextBox`, so there is one.
 */
export type ScanRunForTextBoxDrawingsOptions = {
    xmlRun: XmlElement;
    /**
     * `isVmlPictParsedByRunParser`, passed rather than imported: the run parser
     * reaches this module through the image parsers, so reading it from here
     * would close a cycle.
     */
    claimedByRunParser: (pictElement: XmlElement) => boolean;
};
export declare const scanRunForTextBoxDrawings: ({ xmlRun, claimedByRunParser, }: ScanRunForTextBoxDrawingsOptions) => TextBoxRunScan;
