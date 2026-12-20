import type { Paragraph } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const EMPTY_MARK_PROPERTIES_ATTRIBUTE = "emptyMarkProperties";
/** A paragraph-owned rPr carrier cannot distinguish absent and explicitly empty formatting. */
export declare const serializeEmptyMarkProperties: (paragraph: Paragraph) => string | undefined;
export declare const restoreEmptyMarkProperties: (paragraph: Paragraph, element: XmlElement) => void;
