/**
 * Shared OOXML block-content parser.
 *
 * The document body, headers, footers, and SDT content all expose the same
 * block-level model: paragraphs, tables, and nested structured document tags.
 * Keeping the parser shared prevents body-only fixes, especially for drawings
 * like text boxes that can appear in headers and footers too.
 */
import type { BlockContent, MediaFile, RelationshipMap, Theme } from "../types/document.js";
import type { DeepReadonly } from "../types/documentModel.js";
import { type OwnedElsewhere } from "./containerChildren.js";
import type { NumberingMap } from "./numberingParser.js";
import type { ParseContext } from "./parseContext.js";
import { type PreviewLedger } from "./previewBudget.js";
import type { StyleMap } from "./styleParser.js";
import { type XmlElement } from "./xmlParser.js";
type ParseBlockContentOptions = {
    inHeaderFooter?: boolean;
    rootXmlns?: Record<string, string>;
    context?: ParseContext | undefined;
    previews?: PreviewLedger;
};
/** The options every block below the entry point reads, with its ledger settled. */
type BlockContentScope = ParseBlockContentOptions & {
    previews: PreviewLedger;
};
type ParseBlockContentState = {
    listCounters: Map<number, number[]>;
    abstractCounters: Map<number, number[]>;
    startedLevels: Set<number>;
    fieldSeparators: boolean[];
    futureFieldEnds: (paragraph: XmlElement) => number;
    options: BlockContentScope;
};
export declare const parseBlockContent: (parent: XmlElement, styles: StyleMap | null, theme: DeepReadonly<Theme> | null, numbering: NumberingMap | null, rels: RelationshipMap | null, media: Map<string, MediaFile> | null, options?: ParseBlockContentOptions) => BlockContent[];
/** The parts and maps a block sequence is read against. */
type BlockContentResources = {
    styles: StyleMap | null;
    theme: DeepReadonly<Theme> | null;
    numbering: NumberingMap | null;
    rels: RelationshipMap | null;
    media: Map<string, MediaFile> | null;
};
/** One block container's children as they are read. */
type BlockContentWalk = {
    resources: BlockContentResources;
    state: ParseBlockContentState;
    modelled: BlockContent[];
};
export declare const BLOCK_CONTENT_HANDLERS: {
    readonly altChunk: "capture";
    readonly commentRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly commentRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly customXmlDelRangeEnd: "capture";
    readonly customXmlDelRangeStart: "capture";
    readonly customXmlInsRangeEnd: "capture";
    readonly customXmlInsRangeStart: "capture";
    readonly customXmlMoveFromRangeEnd: "capture";
    readonly customXmlMoveFromRangeStart: "capture";
    readonly customXmlMoveToRangeEnd: "capture";
    readonly customXmlMoveToRangeStart: "capture";
    readonly del: "capture";
    readonly ins: "capture";
    readonly moveFrom: "capture";
    readonly moveTo: "capture";
    readonly permEnd: "capture";
    readonly permStart: "capture";
    readonly proofErr: "capture";
    readonly sectPr: OwnedElsewhere<"block-content", "sectPr">;
    readonly tcPr: OwnedElsewhere<"block-content", "tcPr">;
    readonly moveFromRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveFromRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveToRangeStart: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly moveToRangeEnd: (child: XmlElement, walk: {
        modelled: BlockContent[];
    }) => void;
    readonly p: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, state, modelled, }: BlockContentWalk) => void;
    readonly tbl: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, state, modelled, }: BlockContentWalk) => "capture" | undefined;
    readonly sdt: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, state, modelled, }: BlockContentWalk) => void;
    readonly customXml: (child: XmlElement, { resources: { styles, theme, numbering, rels, media }, state, modelled, }: BlockContentWalk) => void;
    readonly bookmarkStart: (child: XmlElement, { modelled }: BlockContentWalk) => void;
    readonly bookmarkEnd: (child: XmlElement, { modelled }: BlockContentWalk) => void;
};
export {};
