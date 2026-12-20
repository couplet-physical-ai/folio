import type { PreservedAttribute, TableRow } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const EMPTY_ROW_PROPERTIES_ATTRIBUTE = "emptyRowProperties";
export declare const retainsEmptyRowProperties: (element: XmlElement) => boolean;
export declare const serializeEmptyRowProperties: (row: TableRow) => string[];
export declare const isEmptyRowPropertiesAttribute: ({ namespace, name, }: Pick<PreservedAttribute, "namespace" | "name">) => boolean;
