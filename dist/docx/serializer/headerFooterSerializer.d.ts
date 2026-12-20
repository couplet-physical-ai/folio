/**
 * Header/Footer Serializer - Serialize headers/footers to OOXML XML
 *
 * Converts HeaderFooter objects back to valid header*.xml / footer*.xml format.
 * Reuses paragraph and table serializers for content.
 *
 * OOXML Reference:
 * - Header root: w:hdr
 * - Footer root: w:ftr
 * - Content: w:p, w:tbl (same as document body)
 */
import type { HeaderFooter } from "../../types/document.js";
import type { SaveDiagnosticOptions } from "../saveDiagnostics.js";
import { type SourcePart } from "./partNamespaces.js";
/**
 * Serialize a HeaderFooter object to valid OOXML XML
 *
 * @param hf - HeaderFooter object to serialize
 * @param source - The part being replaced, so a prefix only the source
 *   document bound keeps its URI
 * @returns Complete XML string for header*.xml or footer*.xml
 */
type HeaderFooterSerializeOptions = SourcePart & SaveDiagnosticOptions & {
    originalBuffer?: ArrayBuffer | undefined;
};
export declare function serializeHeaderFooter(hf: HeaderFooter, source?: HeaderFooterSerializeOptions): string;
export {};
