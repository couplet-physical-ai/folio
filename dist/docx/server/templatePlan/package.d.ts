/** A DOCX package opened for reading: its parts, and the parts its main document names. */
import { Result } from "better-result";
import type { RelationshipMap } from "../../../types/document.js";
import { TemplatePlanError } from "./types.js";
export declare const sha256Hex: (bytes: Uint8Array | string) => string;
export declare const relationshipsPathFor: (partPath: string) => string;
export type DocumentPartKind = "styles" | "numbering" | "footnotes" | "endnotes" | "settings" | "comments";
/** Parts in which a package describes itself. */
export type DocumentPropertiesKind = "coreProperties" | "extendedProperties";
export type LoadedPackage = {
    bytes: Uint8Array;
    sha256: string;
    paths: ReadonlySet<string>;
    readText: (path: string) => Promise<string | null>;
    readBytes: (path: string) => Promise<Uint8Array | null>;
    documentPath: string;
    documentXml: string;
    documentRelationshipsPath: string;
    documentRelationships: RelationshipMap;
    /** The path of the part the main document names for `kind`, when it names one. */
    partPath: (kind: DocumentPartKind) => string | null;
    /** The path the main document names for `kind` when the package holds no such entry. */
    missingPartPath: (kind: DocumentPartKind) => string | null;
    /** The path of the properties part the package names for `kind`, when it holds one. */
    propertiesPath: (kind: DocumentPropertiesKind) => string | null;
    /** The package path a relationship of the main document points at. */
    resolveDocumentTarget: (target: string) => string;
};
/** Open `bytes` within folio's archive and XML limits. */
export declare const loadPackage: (bytes: Uint8Array) => Promise<Result<LoadedPackage, TemplatePlanError>>;
/** Read an XML part, refusing one the archive could not hand out. */
export declare const readPartText: (pkg: LoadedPackage, path: string | null) => Promise<Result<string | null, TemplatePlanError>>;
/**
 * Run one public entry of the module. Whatever a hostile or malformed
 * package makes a shared helper throw comes back as a typed refusal, so no
 * caller has to guard the call.
 */
export declare const guarded: <Value>(run: () => Promise<Result<Value, TemplatePlanError>>) => Promise<Result<Value, TemplatePlanError>>;
