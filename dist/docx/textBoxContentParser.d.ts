import type { MediaFile, RelationshipMap, TableCellBlock, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { NumberingMap } from "./numberingParser.js";
import type { PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { ParagraphParserFn, TableParserFn } from "./textBoxParser.js";
import { type XmlElement } from "./xmlParser.js";
/**
 * Parse text box content with provided parser functions
 * This avoids circular dependencies by accepting parser functions as parameters
 */
export declare function parseTextBoxContent(txbxContent: XmlElement | null, parseParagraph: ParagraphParserFn, parseTable: TableParserFn | null, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, previews: PreviewLedger): TableCellBlock[];
