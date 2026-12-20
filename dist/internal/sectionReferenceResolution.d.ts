import type { Node as PMNode } from "prosemirror-model";
import type { Document, SectionProperties } from "../types/document.js";
import type { RemovedSectionReference } from "./sectionEndpointResolution.js";
export type SectionReferenceInventory = {
    references: readonly RemovedSectionReference[];
    revisionRelationships: ReadonlySet<string>;
};
export declare const captureSectionReferenceInventory: (document: PMNode, finalProperties: SectionProperties | undefined) => SectionReferenceInventory;
export declare const resolvedSectionReferenceLosses: ({ before, after, }: {
    before: SectionReferenceInventory;
    after: SectionReferenceInventory;
}) => RemovedSectionReference[];
export declare const withSectionReferenceResolution: <T>({ document, removedReferences, repack, }: {
    document: Document;
    removedReferences: readonly RemovedSectionReference[];
    repack: () => Promise<T>;
}) => Promise<T>;
export declare const consumeSectionReferenceResolution: (document: Document) => readonly RemovedSectionReference[];
