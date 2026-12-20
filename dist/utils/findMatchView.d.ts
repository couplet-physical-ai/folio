import type { Node as PMNode } from "prosemirror-model";
import type { OpStory } from "@stll/docx-core/ops";
import type { Layout } from "../layout-engine/types.js";
import type { FindMatchRange } from "../prosemirror/findReplaceSelection.js";
import type { Document } from "../types/document.js";
import type { FindMatch } from "./findReplace.js";
/** The same page variant selection used by the painter, including unmounted pages. */
export declare const getRenderedSearchStories: (layout: Layout | null) => OpStory[];
type ResolvedMatch = FindMatchRange & {
    index: number;
    story: OpStory;
};
type FindMatchViewOptions = {
    container: HTMLElement;
    document: Document;
    bodyDoc?: PMNode | undefined;
    matches: readonly FindMatch[];
    commentRoot?: HTMLElement | undefined;
    layout?: Layout | null | undefined;
};
/** Resolve each story once; box positions are local to their parent story. */
export declare const resolveDocumentFindRanges: ({ document, bodyDoc, matches, }: Omit<FindMatchViewOptions, "container" | "commentRoot" | "layout">) => ResolvedMatch[];
/** Paint search geometry over the existing page DOM, without changing editor state. */
export declare const createFindMatchView: (options: FindMatchViewOptions) => {
    paint: (index: number) => void;
    reveal: (index: number) => boolean;
    navigate: (index: number, activateComment?: (commentId: number) => void) => void;
    destroy: () => void;
};
export {};
