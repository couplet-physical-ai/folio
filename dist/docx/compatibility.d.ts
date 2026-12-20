/**
 * Whether a parsed package can be edited without losing content on save.
 *
 * Every part walked here is re-serialized from the model at some point: the
 * repack always rebuilds `word/document.xml`, headers and footers replay their
 * captured bytes only while their content fingerprint is unchanged, and note
 * parts are preserved except for edited paragraphs spliced back by `w:paraId`.
 * So an opaque drawing anywhere in this walk is a real risk, while a drawing the
 * serializer replays verbatim is not, whichever part holds it.
 */
import { type Document, type DocxConformanceClass } from "../types/document.js";
import { type DrawingSafetyClass } from "./imageRawXml.js";
export type DocxCompatibilityReason = "opaqueDrawing" | "unsupportedAltChunk";
export type FolioDocxCompatibilityHost = "browser" | "server" | "unknown";
export type FolioDocxCompatibilityProfile = DocxConformanceClass;
export type DocxCompatibilityContext = {
    host: FolioDocxCompatibilityHost;
    profile: FolioDocxCompatibilityProfile;
};
export type InspectDocxCompatibilityOptions = Partial<DocxCompatibilityContext>;
export type DocxCompatibilityPart = {
    type: "document";
} | {
    type: "header" | "footer";
    relationshipId: string;
} | {
    type: "footnote" | "endnote";
    id: number;
};
export type DocxCompatibilityLocation = {
    part: DocxCompatibilityPart;
    path: string;
    blockId?: string;
};
export type DocxCompatibilityIssue = {
    code: DocxCompatibilityReason;
    location: DocxCompatibilityLocation;
};
/** A drawing and the fate the run serializer holds for it. */
export type DocxDrawingClassification = {
    class: DrawingSafetyClass;
    location: DocxCompatibilityLocation;
};
/**
 * Schema 2 replaced the per-drawing boolean judgement with
 * {@link DocxDrawingClassification} and stopped reporting a replayable drawing
 * as an issue; `issues` now holds opaque drawings only.
 */
export type DocxCompatibility = {
    schemaVersion: 2;
    context: DocxCompatibilityContext;
    canSafelyEdit: boolean;
    /** Every drawing the walk reached, classified. */
    drawings: DocxDrawingClassification[];
    /** The blocking subset: drawings a save can neither replay nor regenerate. */
    issues: DocxCompatibilityIssue[];
    reasons: DocxCompatibilityReason[];
    unsupportedContentCount: number;
};
export declare const inspectDocxCompatibility: (doc: Document, options?: InspectDocxCompatibilityOptions) => DocxCompatibility;
