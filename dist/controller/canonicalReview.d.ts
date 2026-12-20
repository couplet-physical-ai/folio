import type { EditorState } from "prosemirror-state";
import { type OpStory } from "@stll/docx-core/ops";
import type { FolioEditor } from "./folioEditor.js";
export type ReviewRange = {
    from: number;
    to: number;
};
export type CanonicalReviewEditor = Pick<FolioEditor, "getCanonicalStoryProjection" | "getDocument">;
type CanonicalReviewLockOptions = {
    editor: CanonicalReviewEditor | null | undefined;
    state: EditorState;
    story: OpStory;
    target: ({
        type: "range";
    } & ReviewRange) | {
        type: "revisions";
        ids: readonly number[];
    };
};
type HeldReviewRevisionIds = Record<"accept" | "reject", ReadonlySet<number>>;
/** Predict the session's lock decision for the groups its review will settle. */
export declare const canonicalReviewHeldRevisionIds: ({ editor, state, story, target, }: CanonicalReviewLockOptions) => HeldReviewRevisionIds;
type ResolveCanonicalReviewRangeOptions = {
    editor: Pick<FolioEditor, "getCanonicalDocument" | "getState" | "resolveCanonicalRevisions"> | null | undefined;
    from: number;
    to: number;
    resolution: "accept" | "reject";
};
/** Null when the editor holds no canonical session, which leaves the review as it is. */
export declare const resolveCanonicalReviewRange: ({ editor, from, to, resolution, }: ResolveCanonicalReviewRangeOptions) => boolean | null;
export {};
