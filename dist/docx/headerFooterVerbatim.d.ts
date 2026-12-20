import type { BlockContent, Document, HeaderFooter, Style, StyleDefinitions } from "../types/document.js";
type HeaderFooterSourceBaseline = {
    type: "missing";
} | {
    type: "mismatch";
} | {
    type: "captured";
    content: readonly BlockContent[];
};
export declare const captureHeaderFooterPackageBaselines: (document: Document) => void;
/**
 * Transfer body, header and footer capture handles across a trusted
 * document graph clone. `structuredClone` drops symbol-keyed properties, so a
 * clone would otherwise read an edited part as uncaptured ("missing") rather
 * than as a mismatch against its source.
 */
export declare const copyHeaderFooterBaselineHandles: (target: Document, source: Document) => void;
/** Transfer the parsed package registry only across a trusted document graph clone. */
export declare const copyHeaderFooterPackageBaselines: (target: Document, source: Document) => void;
export declare const getHeaderFooterSourceBaseline: (hf: HeaderFooter, originalBuffer?: ArrayBuffer) => HeaderFooterSourceBaseline;
export declare const canReplayHeaderFooterBlocks: (hf: HeaderFooter, baselineContent: readonly BlockContent[]) => boolean;
export declare const getHeaderFooterVerbatimXml: (hf: HeaderFooter) => string | undefined;
export declare const canReplayHeaderFooterVerbatim: (hf: HeaderFooter) => boolean;
export declare const assignHeaderFooterVerbatimXml: (hf: HeaderFooter, xml: string) => void;
export declare const refreshHeaderFooterVerbatimFingerprint: (hf: HeaderFooter) => void;
export declare const clearHeaderFooterVerbatimXml: (hf: HeaderFooter) => void;
/**
 * How a parse keeps the body a save compares against: a `"copy"` of it, or,
 * for a document no one writes in place, the parsed body `"itself"`. Either
 * is fingerprinted on the first save, and a body changed in place after that
 * reads as a mismatch, which saves the package in full.
 */
export type DocumentSourceBody = "copy" | "itself";
/** Capture parsed resources on the same trusted handle, including an absent main part. */
export declare const captureDocumentSourceBaseline: (document: Document, xml: string | undefined, sourceBody?: DocumentSourceBody) => void;
/** The numbering instance and abstract definition ids the source package had. */
export type SourceNumberingIds = {
    readonly nums: ReadonlySet<number>;
    readonly abstractNums: ReadonlySet<number>;
};
/** The numbering ids the parsed source had, or `undefined` without a capture. */
export declare const getDocumentSourceNumberingIds: (document: Document) => SourceNumberingIds | undefined;
/** Read the identity-stable, deeply frozen stylesheet without cloning or body comparison. */
export declare const getDocumentSourceStyles: (document: Document, liveStyles?: Document["package"]["styles"]) => {
    readonly type: "missing";
    readonly baseline?: never;
} | {
    readonly type: "mismatch";
    readonly baseline?: never;
} | {
    readonly type: "captured";
    readonly styles: Readonly<StyleDefinitions> | undefined;
    readonly additions: Style[];
};
export declare const getDocumentSourceBaseline: (document: Document) => {
    type: "missing";
} | {
    type: "mismatch";
} | {
    type: "captured";
    body: Document["package"]["document"];
    xml: string;
    fingerprint: string;
    resourceStyles: Document["package"]["styles"];
    resourceRelationships: Document["package"]["relationships"];
    resourceMedia: ReadonlyMap<string, {
        data: ArrayBuffer;
        mimeType: string;
    }>;
};
export {};
