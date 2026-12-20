import { Mark, type Node as PMNode } from "prosemirror-model";
import type { Transaction } from "prosemirror-state";
export type RunFormattingInlineAtomDisposition = "break-run" | "field-run" | "not-a-run" | "note-marker-run" | "page-break-carrier" | "preserved-xml-run" | "structured-field" | "symbol-run" | "tab-run" | "text-run";
/**
 * How every inline atom maps to a serialized run-formatting carrier.
 *
 * This is intentionally separate from tracked wrapper ownership: drawings and
 * bookmarks can sit inside an insertion/deletion wrapper, but their editor
 * marks do not serialize as run properties. The runtime fixed-point test binds
 * this map to the complete schema atom set.
 */
export declare const RUN_FORMATTING_INLINE_ATOM_DISPOSITIONS: Readonly<{
    readonly bookmarkBoundary: "not-a-run";
    readonly commentRangeBoundary: "not-a-run";
    readonly commentReference: "not-a-run";
    readonly field: "field-run";
    readonly hardBreak: "break-run";
    readonly image: "not-a-run";
    readonly math: "not-a-run";
    readonly moveRangeBoundary: "not-a-run";
    readonly noteMarker: "note-marker-run";
    readonly pageBreakRun: "page-break-carrier";
    readonly preservedXml: "preserved-xml-run";
    readonly rangeAnchor: "not-a-run";
    readonly renderedPageBreak: "not-a-run";
    readonly shape: "not-a-run";
    readonly structuredField: "structured-field";
    readonly symbol: "symbol-run";
    readonly tab: "tab-run";
    readonly text: "text-run";
    readonly textBoxAnchor: "not-a-run";
}>;
export declare const runFormattingInlineControlCharacter: (node: PMNode) => string | null;
/**
 * Text an inline atom contributes to a flattened, reader-facing projection.
 *
 * A control-character carrier contributes its character; a field contributes its
 * authored result, so a cross-reference reads as the text Word shows instead of
 * vanishing. A field with no result contributes nothing: the placeholder
 * `getFieldVisibleText` paints for the editor is a rendering decision, not
 * document text, and one of its branches is the current date.
 */
export declare const runFormattingInlineAtomCleanText: (node: PMNode) => string | null;
/**
 * Document text an inline atom contributes, as opposed to a control character:
 * today a field's authored result.
 */
export declare const runFormattingInlineAtomResultText: (node: PMNode) => string | null;
export declare const runFormattingInlineControlNodeName: (character: string) => string | null;
export declare const runFormattingInlineAtomDisposition: (node: PMNode) => RunFormattingInlineAtomDisposition | null;
export type RunFormattingCarrierRepresentation = {
    node: PMNode;
    position: number;
    role: "owner" | "serialized-result";
};
export type RunFormattingCarrier = {
    disposition: Exclude<RunFormattingInlineAtomDisposition, "not-a-run">;
    node: PMNode;
    position: number;
    representations: readonly RunFormattingCarrierRepresentation[];
};
export type SelectedRunFormattingCarrierRepresentation = RunFormattingCarrierRepresentation & {
    carrierDisposition: RunFormattingCarrier["disposition"];
    from: number;
    to: number;
};
type ApplyMarksToRunFormattingRepresentationOptions = {
    tr: Transaction;
    representation: RunFormattingCarrierRepresentation & {
        from: number;
        to: number;
    };
    marks: readonly Mark[];
};
/** Apply a mark set without changing a carrier's text or serialized ownership. */
export declare const applyMarksToRunFormattingRepresentation: ({ tr, representation, marks, }: ApplyMarksToRunFormattingRepresentationOptions) => void;
/**
 * Expand one logical carrier into every editor node that materializes its run
 * properties. A structured field is owned by its outer atom, while its result
 * runs are derived representations needed by the package serializer.
 */
export declare const expandRunFormattingCarrier: (node: PMNode, position: number) => RunFormattingCarrier | null;
type SelectRunFormattingCarrierRepresentationsOptions = {
    doc: PMNode;
    from: number;
    to: number;
};
/**
 * Resolve a document range to the exact editor nodes that serialize run
 * properties. The result is shared by every formatting mutation so preflight,
 * direct edits, and tracked edits cannot disagree about ownership.
 */
export declare const selectRunFormattingCarrierRepresentations: ({ doc, from, to, }: SelectRunFormattingCarrierRepresentationsOptions) => SelectedRunFormattingCarrierRepresentation[];
/** Deterministic visible text for one logical formatting revision carrier. */
export declare const runFormattingCarrierReviewText: (carrier: RunFormattingCarrier) => string;
export {};
