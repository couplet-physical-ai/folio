import type { MediaFile, Paragraph, RelationshipMap, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import type { PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import type { TableParserFn } from "./textBoxParser.js";
import { type XmlElement } from "./xmlParser.js";
export declare const enrichParagraphTextBoxes: (paragraph: Paragraph, paraXml: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, parseTable: TableParserFn, previews: PreviewLedger, context?: ParseContext) => void;
