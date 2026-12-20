import { type UnnamedParagraphIds } from "./ensureParaIds.js";
import type { XmlElement } from "./xmlParser.js";
/** Story parts by name, as the package names them. */
export type PackageUnnamedParagraphIds = ReadonlyMap<string, UnnamedParagraphIds>;
/**
 * The ids the package's unnamed story paragraphs take, from its parts as the
 * package holds them. A package the assignment refuses opens on neither
 * canonical surface, so there is nothing to agree with: none.
 */
export declare const unnamedPackageParagraphIds: (allXml: ReadonlyMap<string, string>, documentRels: string | null) => PackageUnnamedParagraphIds;
/** One story part's ids, by the part's name in any spelling of its case. */
export declare const unnamedPartParagraphIds: (ids: PackageUnnamedParagraphIds, partPath: string) => UnnamedParagraphIds | undefined;
/**
 * Mark each unnamed paragraph of a story part's tree with its id. The tree's
 * paragraphs are numbered as the assignment numbered them; a tree that counts
 * them otherwise is not the part the assignment read, and is left unmarked.
 */
export declare const markUnnamedParagraphIds: (root: XmlElement, part: UnnamedParagraphIds | undefined) => void;
