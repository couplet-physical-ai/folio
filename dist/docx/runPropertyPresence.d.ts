import type { PreservedAttribute, Run, TextFormatting } from "../types/document.js";
import { type XmlElement } from "./xmlParser.js";
export declare const EMPTY_RUN_PROPERTIES_ATTRIBUTE = "emptyRunProperties";
export declare const retainsEmptyRunProperties: (element: XmlElement) => boolean;
export declare const omitsPreviousRunProperties: (element: XmlElement) => boolean;
export declare const serializePreviousRunProperties: (properties: TextFormatting | undefined) => string;
export declare const serializeEmptyRunProperties: (run: Run) => string[];
export declare const isEmptyRunPropertiesAttribute: ({ namespace, name, }: Pick<PreservedAttribute, "namespace" | "name">) => boolean;
