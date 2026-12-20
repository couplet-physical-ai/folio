import type { Node as PMNode } from "prosemirror-model";
import { type ParagraphMarkChange, type ParagraphMarkChangeKind, type PropertyRevisionKind } from "@stll/docx-core/model";
export declare function isPPrMarkAttr(value: unknown): value is ParagraphMarkChange;
/**
 * Whether the mark says the paragraph break was ADDED. A relocation's
 * destination break was added exactly as an insertion's was, and its source
 * break went exactly as a deletion's did; the kinds differ so a reader is told
 * the two ends belong together, not because they resolve differently.
 */
export declare const paragraphMarkWasAdded: (kind: ParagraphMarkChangeKind) => boolean;
export declare const PROPERTY_REVISION_SITES: {
    readonly runPropertyChange: {
        readonly kind: "runPropertyChange";
        readonly resolution: "inline-mark";
    };
    readonly paragraphPropertyChange: {
        readonly kind: "paragraphPropertyChange";
        readonly resolution: "paragraph-pass";
        readonly nodeTypes: readonly ["paragraph"];
        readonly path: readonly ["_propertyChanges"];
        readonly carrier: "paragraphPropertiesChanged";
        readonly range: "paragraph-boundary";
    };
    readonly paragraphMarkPropertyChange: {
        readonly kind: "paragraphMarkPropertyChange";
        readonly resolution: "paragraph-pass";
        readonly nodeTypes: readonly ["paragraph"];
        readonly path: readonly ["_markPropertyChange"];
        readonly carrier: "paragraphPropertiesChanged";
        readonly range: "paragraph-boundary";
    };
    readonly sectionPropertyChange: {
        readonly kind: "sectionPropertyChange";
        readonly resolution: "paragraph-pass";
        readonly nodeTypes: readonly ["paragraph"];
        readonly path: readonly ["_sectionProperties", "propertyChanges"];
        readonly carrier: "sectionPropertiesChanged";
        readonly range: "paragraph-boundary";
    };
    readonly tablePropertyChange: {
        readonly kind: "tablePropertyChange";
        readonly resolution: "node-attrs";
        readonly nodeTypes: readonly ["table"];
        readonly attr: "tblPrChange";
        readonly carrier: "tablePropertiesChanged";
        readonly range: "whole-node";
    };
    readonly tablePropertyExceptionChange: {
        readonly kind: "tablePropertyExceptionChange";
        readonly resolution: "node-attrs";
        readonly nodeTypes: readonly ["tableRow"];
        readonly attr: "tblPrExChange";
        readonly carrier: "tablePropertyExceptionsChanged";
        readonly range: "whole-node";
    };
    readonly tableRowPropertyChange: {
        readonly kind: "tableRowPropertyChange";
        readonly resolution: "node-attrs";
        readonly nodeTypes: readonly ["tableRow"];
        readonly attr: "trPrChange";
        readonly carrier: "rowPropertiesChanged";
        readonly range: "whole-node";
    };
    readonly tableCellPropertyChange: {
        readonly kind: "tableCellPropertyChange";
        readonly resolution: "node-attrs";
        readonly nodeTypes: readonly ["tableCell", "tableHeader"];
        readonly attr: "tcPrChange";
        readonly carrier: "cellPropertiesChanged";
        readonly range: "whole-node";
    };
};
type SiteOf<TKind extends PropertyRevisionKind> = (typeof PROPERTY_REVISION_SITES)[TKind];
/** One property revision carried on a node's attrs rather than on a mark. */
export type NodePropertyRevisionSite = Extract<SiteOf<PropertyRevisionKind>, {
    carrier: string;
}>;
/** The sites the shared node-attr pass resolves, and therefore must patch. */
export type NodeAttrsPropertyRevisionSite = Extract<NodePropertyRevisionSite, {
    resolution: "node-attrs";
}>;
/** The kinds that pass resolves. */
export type NodeAttrsPropertyRevisionKind = NodeAttrsPropertyRevisionSite["kind"];
/** The reviewer-facing name of a property revision carried on a node. */
export type PropertyRevisionCarrier = NodePropertyRevisionSite["carrier"];
export type FolioNodeRevisionKind = "insertion" | "deletion" | "paragraphMarkInserted" | "paragraphMarkDeleted" | PropertyRevisionCarrier;
/** The property revisions a PM node of this type can carry, in element order. */
export declare const nodePropertyRevisionSites: (nodeTypeName: string) => NodePropertyRevisionSite[];
export type FolioNodeRevisionCarrier = {
    id: number;
    type: FolioNodeRevisionKind;
    author: string;
    date: string | null;
    text: string;
    from: number;
    to: number;
};
type RevisionMetadata = Pick<FolioNodeRevisionCarrier, "id" | "author" | "date">;
/** The `w:id`, author and date a stored revision's `info` carries, or null. */
export declare const propertyRevisionMetadata: (value: unknown) => RevisionMetadata | null;
/**
 * A stored property-revision record as ProseMirror attrs carry it. The
 * previous property set is whatever the site's own element stores, which the
 * reject patch filed under that kind narrows.
 */
export type StoredPropertyRevision = {
    info?: unknown;
    previousFormatting?: unknown;
};
/** The records a site names, walked from a node's attrs: its array, or its one record. */
export declare const propertyRevisionRecords: (node: PMNode, site: NodePropertyRevisionSite) => StoredPropertyRevision[];
/**
 * Read revision records stored on ProseMirror node attributes and return the
 * exact range the shared accept/reject command requires for each carrier.
 */
export declare const getFolioNodeRevisionCarriers: (node: PMNode, nodePos: number) => FolioNodeRevisionCarrier[];
export {};
