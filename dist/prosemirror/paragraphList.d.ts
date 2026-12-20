import { type ResolvedParagraphNumbering } from "@stll/docx-core/model";
import { type NumberingMap } from "../docx/numberingParser.js";
import type { ListRendering } from "../types/document.js";
import { type ParagraphNumberingSources } from "./numberingAttr.js";
type ParagraphListReference = Extract<ResolvedParagraphNumbering, {
    kind: "reference";
}>;
/**
 * `projection`: only the paragraph's cached list projection made it a list
 * (a package-free model), so its reference names no authored numbering
 * instance and readers must not report one.
 */
type ListReferenceSource = "authored" | "projection";
export type ParagraphList = {
    kind: "none";
} | {
    kind: "markerless";
    reference: ParagraphListReference;
    source: ListReferenceSource;
    rendering?: ListRendering;
    reason: "noNumbering" | "levelOutOfRange" | "noInstance" | "noAbstract" | "unresolvedStyleLink" | "levelNotDefined" | "markerHiddenOrBlank";
} | {
    kind: "marker";
    reference: ParagraphListReference;
    source: ListReferenceSource;
    rendering: ListRendering;
};
/**
 * Resolves paragraph list membership, level, and marker visibility once for
 * every reader. Authored numbering attrs select the reference; package
 * definitions alone decide whether that reference paints a marker.
 */
export declare const resolveParagraphList: (sources: ParagraphNumberingSources & {
    /** `null` means the current style was resolved and supplies no numbering. */
    inheritedReference?: ParagraphListReference | null;
}, numbering: NumberingMap | null, standaloneRendering?: ListRendering) => ParagraphList;
export {};
