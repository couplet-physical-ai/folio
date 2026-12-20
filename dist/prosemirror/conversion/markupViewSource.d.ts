import type { Node as PMNode } from "prosemirror-model";
import type { EditorState } from "prosemirror-state";
import type { OpStory } from "@stll/docx-core/ops";
import type { Document } from "../../types/document.js";
import type { ToProseDocOptions } from "./toProseDoc.js";
type MarkupViewSource = {
    document: Document;
    story?: OpStory;
    options?: ToProseDocOptions;
};
/** The model used to convert a story, keyed by the exact PM snapshot. */
export declare const markupViewSources: WeakMap<PMNode, MarkupViewSource>;
/** Two states can share a PM node while publishing different model snapshots. */
export declare const markupViewStateSources: WeakMap<EditorState, MarkupViewSource>;
/** Carry the published model through a transaction that preserves the story. */
export declare const retainMarkupViewSource: (before: EditorState, after: EditorState) => void;
export {};
