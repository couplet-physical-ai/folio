import type { Node as PMNode } from "prosemirror-model";
import { type SetSectionEndpointOp } from "@stll/docx-core/ops";
import type { Document, SectionProperties } from "../types/document.js";
export type SectionBoundaryPropertyChange = {
    position: number;
    current: SectionProperties;
    target: SectionProperties;
};
export type SectionBoundaryPropertiesComparison = {
    status: "matched";
    changes: readonly SectionBoundaryPropertyChange[];
} | {
    status: "unalignable";
    detail: string;
};
/**
 * Compare section properties attached to retained top-level paragraph endpoints.
 * A section endpoint cannot be added to or removed from a retained paragraph
 * with `sectPrChange`: its previous payload is still a section endpoint.
 */
export declare const compareSectionBoundaryProperties: ({ current, target, mapTargetProperties, }: {
    current: PMNode;
    target: PMNode;
    mapTargetProperties?: (properties: SectionProperties) => SectionProperties | null;
}) => SectionBoundaryPropertiesComparison;
type MappedSectionBoundaryProperties = {
    kind: "inserted";
    target: SectionProperties;
} | {
    kind: "retained";
    previous: SectionProperties;
    target: SectionProperties;
};
type MapTargetProperties = (args: {
    kind: "inserted" | "retained";
    current: SectionProperties | undefined;
    target: SectionProperties;
}) => MappedSectionBoundaryProperties | null;
type StageSectionBoundaryOperationsResult = {
    status: "matched";
    operations: readonly SetSectionEndpointOp[];
    nextRevisionId: number;
} | {
    status: "unalignable";
    detail: string;
} | {
    status: "budget-exceeded";
};
/**
 * Plan section deltas on the accepted projection of `document` and find each
 * boundary in the authored document by paragraph id. Emit one operation per
 * endpoint, assigning revision ids from the last endpoint back.
 */
export declare const stageSectionBoundaryOperations: ({ document, accepted, target, originalRevisionIdSeed, revisionStamp, author, maxRanges, mapTargetProperties, }: {
    document: Document;
    accepted: () => PMNode;
    target: PMNode;
    originalRevisionIdSeed: number;
    revisionStamp: {
        idSeed: number;
        date: string;
    };
    author: string;
    maxRanges: number;
    mapTargetProperties: MapTargetProperties;
}) => StageSectionBoundaryOperationsResult;
export {};
