import type { Node as PMNode } from "prosemirror-model";
export type TrackedRunInlineAtomDisposition = "carry" | "field-carrier" | "outside-wrapper" | "page-break-carrier" | "text-carrier" | "transparent";
/**
 * How every inline atom in the editor schema participates in an OOXML
 * run-level tracked-change wrapper.
 *
 * The schema is assembled at runtime, so the fixed-point test binds this map
 * to its complete inline-atom set. The lookup also panics on a missing entry:
 * a new atom cannot silently lose revision ownership before that test runs.
 */
export declare const TRACKED_RUN_INLINE_ATOM_DISPOSITIONS: Readonly<{
    readonly bookmarkBoundary: "carry";
    readonly commentReference: "carry";
    readonly commentRangeBoundary: "carry";
    readonly field: "field-carrier";
    readonly hardBreak: "carry";
    readonly image: "carry";
    readonly math: "carry";
    readonly moveRangeBoundary: "carry";
    readonly noteMarker: "carry";
    readonly pageBreakRun: "page-break-carrier";
    readonly preservedXml: "carry";
    readonly rangeAnchor: "carry";
    readonly renderedPageBreak: "carry";
    readonly shape: "carry";
    readonly structuredField: "carry";
    readonly symbol: "carry";
    readonly tab: "carry";
    readonly text: "text-carrier";
    readonly textBoxAnchor: "carry";
}>;
export declare const trackedRunInlineAtomDisposition: (node: PMNode) => TrackedRunInlineAtomDisposition | null;
/** Whether an editor node can own an insertion/deletion mark as one run carrier. */
export declare const canCarryTrackedRunMark: (node: PMNode) => boolean;
