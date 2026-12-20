import { type RawDocxContent } from "./unzip.js";
import { type XmlElement } from "./xmlParser.js";
type NumericIdNormalizationOptions = {
    onParsedDocument?: (document: XmlElement) => void;
};
/**
 * Repair out-of-range imported integers before any model or opaque XML is captured.
 * Reserve the complete package first, then remap each old value once per space.
 * Source splices preserve unrelated XML bytes; a valid package takes the fast path.
 */
export declare const normalizeImportedNumericIds: (parts: ReadonlyMap<string, string>, options?: NumericIdNormalizationOptions) => ReadonlyMap<string, string>;
/** Parser boundary: all captures and selective-save bytes see the same identities. */
export declare const normalizeRawDocxNumericIds: (raw: RawDocxContent) => Promise<XmlElement | undefined>;
export {};
